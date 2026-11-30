#!/usr/bin/env python3
"""Build versioned lexical packs from the verified upstream snapshot files."""

import argparse
import gzip
import hashlib
import json
import re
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

SHA256 = {
    "english-wordnet-2025-json.zip": "7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51",
    "oewn-LICENSE.md": "672cc8b5663e8dc74c4b07a9dcf477193853575b119908fd3dc0aeeb60a9dbbb",
    "oewn-WNDB_License.txt": "df30ec18fbabcdaf031b79ea026d3e6b959010cffe6dd7be9ac137822175b904",
    "cmudict.dict": "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22",
    "cmudict-LICENSE": "bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a",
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


def header(id_, version, kind):
    return dict(format=1, id=id_, version=version, language="en", kind=kind)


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
        "entries": len(pack["terms"] if pack["kind"] == "semantics" else pack["pronunciations"]),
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
    parser.add_argument("input_dir", type=Path, help="Folder containing the five pinned input files")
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
    ]
    CATALOG.write_text(
        "import type { PackManifest } from './types.ts'\n\n"
        "// Generated by tools/build-lexical-packs.py.\n"
        f"export const packCatalog: readonly PackManifest[] = {json.dumps(catalog, ensure_ascii=False, indent=2)}\n",
        encoding="utf-8",
    )
    for entry in catalog:
        print(f"{entry['id']} {entry['version']}: {entry['entries']:,} entries, {entry['bytes']:,} bytes, SHA-256 {entry['sha256']}")


if __name__ == "__main__":
    main()
