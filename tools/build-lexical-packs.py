#!/usr/bin/env python3
"""Build versioned lexical packs from the verified upstream snapshot files."""

import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "apps/web/public"
CATALOG = ROOT / "packages/lexical/catalog.ts"
WORDNET_RELEASE = "2025-edition"
WORDNET_REPO = "https://github.com/globalwordnet/english-wordnet"
CMU_REVISION = "74790861f652b15e4ac49015a90074ad62a27690"
CMU_REPO = "https://github.com/cmusphinx/cmudict"
WOLD_REPO = "https://github.com/lexibank/wold"
WOLD_VERSION = "v4.2"
WOLD_DOI = "https://doi.org/10.5281/zenodo.21415389"
METAPHOR_SOURCE = ROOT / "packages/lexical/data/metaphors.json"
METAPHOR_URL = "https://github.com/subtlesayak/Nonameclature/blob/main/packages/lexical/data/metaphors.json"
LANGUAGES = {
    "English": ("en", "English"),
    "Dutch": ("nl", "Dutch"),
    "Romanian": ("ro", "Romanian"),
    "Swahili": ("sw", "Swahili"),
    "Indonesian": ("id", "Indonesian"),
    "Japanese": ("ja", "Japanese"),
    "MandarinChinese": ("zh", "Mandarin Chinese"),
}

SHA256 = {
    "english-wordnet-2025-json.zip": "7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51",
    "oewn-LICENSE.md": "672cc8b5663e8dc74c4b07a9dcf477193853575b119908fd3dc0aeeb60a9dbbb",
    "oewn-WNDB_License.txt": "df30ec18fbabcdaf031b79ea026d3e6b959010cffe6dd7be9ac137822175b904",
    "cmudict.dict": "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22",
    "cmudict-LICENSE": "bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a",
    "wold-v4.2.zip": "d0349d227c58bd86dbdc11d773553f4d9013bd657a948799230de2650422d704",
}

RELATIONS = {
    "similar": "related", "also": "related", "attribute": "related",
    "hypernym": "broader", "hyponym": "narrower",
    "mero_part": "part", "holo_part": "part", "domain_topic": "topic",
}
HEADWORD = re.compile(r"[a-z][a-z'-]{1,28}(?: [a-z][a-z'-]{1,23})?\Z")
PHONE = re.compile(r"[A-Z]{1,3}[012]?\Z")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load_inputs(source):
    inputs = {}
    for filename, expected in SHA256.items():
        data = (source / filename).read_bytes()
        if digest(data) != expected:
            raise ValueError(f"Checksum mismatch for {filename}")
        inputs[filename] = data
    return inputs


def header(id_, version, kind, language="en"):
    return dict(format=1, id=id_, version=version, language=language, kind=kind)


def make_wordnet(input_dir):
    senses = {}
    terms = {}
    with ZipFile(input_dir / "english-wordnet-2025-json.zip") as archive:
        for filename in sorted(archive.namelist()):
            if filename.startswith(("noun.", "verb.", "adj.", "adv.")):
                for id_, sense in json.loads(archive.read(filename)).items():
                    members = list(dict.fromkeys(word.lower() for word in sense["members"] if HEADWORD.fullmatch(word.lower())))
                    if not members or not sense.get("definition"):
                        continue
                    links = [(RELATIONS[key], target) for key in RELATIONS for target in sense.get(key, [])[:8]]
                    gloss = " ".join(sense["definition"][0].split())[:180]
                    senses[id_] = [sense["partOfSpeech"], gloss, members[:12], links]
            elif filename.startswith("entries-"):
                for term, entry in json.loads(archive.read(filename)).items():
                    word = term.lower()
                    if not HEADWORD.fullmatch(word):
                        continue
                    refs = terms.setdefault(word, [])
                    for part in entry.values():
                        for sense in part.get("sense", []):
                            if sense["synset"] not in refs:
                                refs.append(sense["synset"])

    index = {term: [ref for ref in refs if ref in senses][:8] for term, refs in terms.items()}
    index = {term: refs for term, refs in index.items() if refs}
    referenced = {ref for refs in index.values() for ref in refs}
    related = {target for ref in referenced for _, target in senses[ref][3] if target in senses}
    used = referenced | related
    retained = {
        ref: [part, gloss, members, [(relation, target) for relation, target in links if target in used]]
        for ref, (part, gloss, members, links) in senses.items() if ref in used
    }
    return {**header("oewn", "2025.1", "semantics"), "terms": index, "senses": retained}


def make_cmudict(data):
    entries = defaultdict(list)
    for line in data.decode("utf-8").splitlines():
        fields = line.split("#", 1)[0].split()
        if len(fields) < 2:
            continue
        word, *phones = fields
        key = re.sub(r"\([0-9]+\)$", "", word)
        if not re.fullmatch(r"[a-z][a-z'-]{0,31}", key) or not all(PHONE.fullmatch(phone) for phone in phones):
            continue
        transcription = " ".join(phones)
        if transcription not in entries[key]:
            entries[key].append(transcription)
    return {**header("cmudict", "7479086.1", "pronunciation"), "pronunciations": dict(entries)}


def clean(text):
    return unicodedata.normalize("NFC", " ".join(text.split()))


def naming_form(text):
    return text and len(text) <= 50 and len(text.split()) <= 2 and all(
        unicodedata.category(letter)[0] in "LM" or letter in " -'’" for letter in text
    )


def make_wold(data):
    with ZipFile(io.BytesIO(data)) as archive:
        def read_table(path):
            with io.TextIOWrapper(archive.open("wold-4.2/" + path), encoding="utf-8") as file:
                return list(csv.DictReader(file))

        parameters = {row["ID"]: row for row in read_table("cldf/parameters.csv")}
        donors = defaultdict(set)
        for row in read_table("cldf/borrowings.csv"):
            donor = clean(row["Source_word"])
            language = clean(row["Source_languoid"])
            if (row["Source_certain"] == "yes" and row["Source_relation"] == "immediate"
                and language and language not in {"Unidentified", "Unknown"} and naming_form(donor)):
                donors[row["Target_Form_ID"]].add((language, donor))

        forms = []
        scripts = set()
        for row in read_table("cldf/forms.csv"):
            if row["Language_ID"] not in LANGUAGES or not row["Local_ID"].isdigit():
                continue
            code, _ = LANGUAGES[row["Language_ID"]]
            form = clean(row["Form"]).lower()
            native = clean(row["original_script"].split(",", 1)[0])
            # WOLD Mandarin uses numeric tone notation. Keep the source reading separately.
            display = re.sub(r"[1-5]", "", form) if code == "zh" else form
            if not naming_form(display) or len(display) < 2:
                continue
            parameter = parameters[row["Parameter_ID"]]
            gloss = clean(parameter["Name"])
            label = re.sub(r"^(the |a |an )", "", gloss.lower())
            if not naming_form(label):
                continue
            # Keep exact concept labels. Split senses with the same English spelling remain separate upstream.
            entry = dict(form=display, language=code, gloss=gloss, labels=[label], record=row["Local_ID"])
            if naming_form(native) and native != display:
                entry["native"] = native
                scripts.add(code)
            if display != form:
                entry["reading"] = form
            if row["Borrowed_score"] == "1.0" and len(donors[row["ID"]]) == 1:
                donor_language, donor_form = next(iter(donors[row["ID"]]))
                entry["origin"] = dict(language=donor_language, form=donor_form)
            forms.append(entry)

        contributors = {row["Name"]: row["Contributors"] for row in read_table("raw/contributions.csv")}
        credits = "\n".join(f"- {label}: {contributors[label]}" for _, label in LANGUAGES.values())
        notice = (
            "World Loanword Vocabulary is adapted from the World Loanword Database.\n\n"
            "Haspelmath, Martin & Tadmor, Uri (eds.). 2009. World Loanword Database.\n"
            "Leipzig: Max Planck Institute for Evolutionary Anthropology. https://wold.clld.org/\n"
            f"CLDF dataset v4.2 (Lexibank), {WOLD_DOI}.\n\n"
            f"Contributors of the selected vocabulary lists:\n{credits}\n\n"
            "Nonameclature selected seven languages, normalized and filtered display forms and concept labels, "
            "and kept a donor only for clearly borrowed entries with one supported immediate source in the dataset. "
            "Mandarin display forms omit numeric tones; their WOLD notation is retained in the pack. "
            "The first listed native spelling is used when available.\n\n"
            "The adapted data is licensed under CC BY 4.0. https://creativecommons.org/licenses/by/4.0/\n"
        ).encode("utf-8")
        license_text = archive.read("wold-4.2/LICENSE")
    pack = {**header("wold", "4.2.1", "vocabulary", "mul"), "forms": forms}
    languages = [dict(code=code, label=label, **({"alternateScript": True} if code in scripts else {}))
                 for code, label in LANGUAGES.values()]
    return write_pack(pack, {
        "title": "World Loanword Vocabulary",
        "description": "Vocabulary in seven languages with selected loanword origins and original script forms.",
        "languages": languages,
        "source": {"title": "World Loanword Database, Lexibank CLDF v4.2", "revision": WOLD_VERSION,
                   "url": WOLD_DOI, "sha256": SHA256["wold-v4.2.zip"]},
    }, [
        ("ATTRIBUTION.txt", "World Loanword Database attribution", WOLD_DOI, notice),
        ("LICENSE.txt", "World Loanword Database CC BY 4.0 license", WOLD_REPO + "/blob/v4.2/LICENSE", license_text),
    ])


def make_metaphors():
    data = METAPHOR_SOURCE.read_bytes()
    source = json.loads(data)
    pack = {**header("metaphors", source["version"], "metaphors"), "metaphors": source["metaphors"]}
    return write_pack(pack, {
        "title": "Naming Metaphors",
        "description": "Concrete images for themes such as connection, repair, privacy, sound, and exploration.",
        "source": {"title": "Nonameclature metaphor vocabulary", "revision": source["version"],
                   "url": METAPHOR_URL, "sha256": digest(data)},
    }, [
        ("LICENSE.txt", "Nonameclature metaphor vocabulary CC0 notice", "https://creativecommons.org/publicdomain/zero/1.0/",
         b"Nonameclature Naming Metaphors data is dedicated to the public domain under CC0 1.0.\n"
         b"https://creativecommons.org/publicdomain/zero/1.0/\n"),
    ])


def write_pack(pack, metadata, licenses):
    folder = PUBLIC / "lexical-packs" / pack["id"] / pack["version"]
    folder.mkdir(parents=True, exist_ok=True)
    packed = json.dumps(pack, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    # An opaque extension keeps static servers from adding Content-Encoding.
    path = folder / "pack.bin"
    with path.open("wb") as output, gzip.GzipFile(fileobj=output, mode="wb", filename="", mtime=0) as compressed:
        compressed.write(packed)
    for filename, _, _, data in licenses:
        (folder / filename).write_bytes(data)

    payload = path.read_bytes()
    return {
        **{key: pack[key] for key in ("format", "id", "version", "language", "kind")},
        **metadata,
        "entries": len(pack[{"semantics": "terms", "pronunciation": "pronunciations",
                             "vocabulary": "forms", "metaphors": "metaphors"}[pack["kind"]]]),
        "bytes": len(payload),
        "uncompressedBytes": len(packed),
        "sha256": digest(payload),
        "path": path.relative_to(PUBLIC).as_posix(),
        "licenses": [
            {"title": name, "url": url, "path": (folder / filename).relative_to(PUBLIC).as_posix()}
            for filename, name, url, _ in licenses
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_dir", type=Path, help="Folder containing the pinned input files")
    args = parser.parse_args()
    inputs = load_inputs(args.input_dir)
    catalog = [
        write_pack(make_wordnet(args.input_dir), {
            "title": "Open English WordNet",
            "description": "English synonyms, senses, and conceptual relationships.",
            "source": {"title": "Open English WordNet 2025", "revision": WORDNET_RELEASE,
                       "url": WORDNET_REPO + "/releases/tag/" + WORDNET_RELEASE,
                       "sha256": SHA256["english-wordnet-2025-json.zip"]},
        }, [
            ("LICENSE.md", "Open English WordNet attribution and license", WORDNET_REPO + "/blob/" + WORDNET_RELEASE + "/LICENSE.md", inputs["oewn-LICENSE.md"]),
            ("WNDB_License.txt", "Princeton WordNet license", WORDNET_REPO + "/blob/" + WORDNET_RELEASE + "/WNDB_License.txt", inputs["oewn-WNDB_License.txt"]),
        ]),
        write_pack(make_cmudict(inputs["cmudict.dict"]), {
            "title": "CMU Pronouncing Dictionary",
            "description": "English pronunciations, stress, homophones, and rhymes.",
            "source": {"title": "The CMU Pronouncing Dictionary", "revision": CMU_REVISION, "url": CMU_REPO + "/tree/" + CMU_REVISION,
                       "sha256": SHA256["cmudict.dict"]},
        }, [
            ("LICENSE.txt", "Carnegie Mellon University dictionary license", CMU_REPO + "/blob/" + CMU_REVISION + "/LICENSE", inputs["cmudict-LICENSE"]),
        ]),
        make_wold(inputs["wold-v4.2.zip"]),
        make_metaphors(),
    ]
    CATALOG.write_text(
        "import type { PackManifest } from './types.ts'\n"
        "import { indicPack } from './indic-catalog.ts'\n\n"
        "// Generated by tools/build-lexical-packs.py.\n"
        f"export const packCatalog: readonly PackManifest[] = {json.dumps(catalog, ensure_ascii=False, indent=2)[:-2]},\n  indicPack,\n]\n",
        encoding="utf-8",
    )
    for entry in catalog:
        print(f"{entry['id']} {entry['version']}: {entry['entries']:,} entries, {entry['bytes']:,} bytes, SHA-256 {entry['sha256']}")


if __name__ == "__main__":
    main()
