"""Build a pinned Hindi and Malayalam dictionary from Kaikki extracts."""

import argparse
import gzip
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps/web/public"
VERSION = "2026.10.1"
INPUTS = (
    ("hi", "Hindi", "hindi.jsonl", r"[\u0900-\u097f\u200c\u200d]+",
     "f4a417e93e7d494712a974e0ce167d071d01a75898917e194f4ca58ec7817e6c"),
    ("ml", "Malayalam", "malayalam.jsonl", r"[\u0d00-\u0d7f\u200c\u200d]+",
     "23a7dee6fa6ec1eb8b1e557ce5ce3fd7141c758f41b24a845004962aed2017a4"),
)
LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/"
LICENSE_DIGEST = "28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5"
CONTENT_WORDS = {"noun", "name", "verb", "adj", "adv"}
STOP = set("also and any are as at be been by for from has have in into is it of on or one that the their this to used was which who with".split())


def normalize(text):
    return unicodedata.normalize("NFC", text.strip())


def useful_spelling(text):
    return text and len(text) <= 72 and not any(unicodedata.category(c).startswith("C") for c in text)


def read_forms(source, code, language, script, expected):
    with source.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"Unexpected source snapshot for {language}.")
    with source.open(encoding="utf-8") as stream:
        for raw in stream:
            entry = json.loads(raw)
            word = normalize(entry.get("word", ""))
            part = entry.get("pos")
            if entry.get("lang_code") != code or part not in CONTENT_WORDS or len(word) > 48 or not re.fullmatch(script, word):
                continue
            reading = next((normalize(form["form"]) for form in entry.get("forms", [])
                            if "romanization" in form.get("tags", []) and isinstance(form.get("form"), str)
                            and useful_spelling(form["form"]) and any("LATIN" in unicodedata.name(c, "") for c in form["form"])), "")
            sounds = list(dict.fromkeys(normalize(sound["ipa"]) for sound in entry.get("sounds", [])
                                        if isinstance(sound.get("ipa"), str) and useful_spelling(sound["ipa"])
                                        and re.fullmatch(r"(?:/[^/]+/|\[[^\]]+\])", normalize(sound["ipa"]))))[:3]
            glosses = list(dict.fromkeys(normalize(sense["glosses"][-1]) for sense in entry.get("senses", [])
                                        if sense.get("glosses") and not sense.get("form_of") and not sense.get("alt_of")
                                        and not {"form-of", "alt-of", "no-gloss"}.intersection(sense.get("tags", []))
                                        and useful_gloss(sense["glosses"][-1])))[:2]
            for gloss in glosses:
                labels = sorted(set(re.findall(r"[a-z]{2,30}", gloss.lower())) - STOP)[:12]
                result = {"language": code, "form": reading or word, "native": word,
                          "gloss": gloss, "labels": labels, "record": f"{code}:{word}:{part}",
                          "sourceUrl": f"https://en.wiktionary.org/wiki/{quote(word)}#{language}"}
                if reading:
                    result["reading"] = reading
                if sounds:
                    result["ipa"] = sounds
                yield result


def useful_gloss(text):
    return isinstance(text, str) and 1 <= len(text.strip()) <= 120 and any(c.isascii() and c.isalpha() for c in text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory with the pinned Kaikki exports and CC BY-SA license")
    source = parser.parse_args().source
    license_data = (source / "CC-BY-SA-4.0.txt").read_bytes()
    if hashlib.sha256(license_data).hexdigest() != LICENSE_DIGEST:
        raise ValueError("Unexpected CC BY-SA license file.")
    unique = {}
    for code, language, filename, script, digest in INPUTS:
        for entry in read_forms(source / filename, code, language, script, digest):
            key = (entry["language"], entry["native"], entry["form"], entry["gloss"])
            unique.setdefault(key, entry)
    forms = [unique[key] for key in sorted(unique)]
    identity = dict(format=1, id="indic-wiktionary", version=VERSION, language="mul", kind="vocabulary")
    payload = json.dumps({**identity, "forms": forms}, ensure_ascii=False, separators=(",", ":")).encode()
    directory = PUBLIC / "lexical-packs" / identity["id"] / VERSION
    directory.mkdir(parents=True, exist_ok=True)
    packed = directory / "pack.bin"
    with packed.open("wb") as output, gzip.GzipFile(fileobj=output, mode="wb", filename="", mtime=0) as stream:
        stream.write(payload)
    notice = directory / "CC-BY-SA-4.0.txt"
    notice.write_bytes(license_data.rstrip(b"\r\n") + b"\n")
    attribution = directory / "ATTRIBUTION.txt"
    attribution.write_text(
        "Derived from English Wiktionary contributors, under CC BY-SA 4.0.\n"
        "Each record links to its source Wiktionary page with contributor history.\n"
        "Source data extracted by Tatu Ylönen’s Wiktextract and distributed by Kaikki.org.\n"
        "Wiktionary dump: 2026-10-01. Hindi and Malayalam language exports.\n"
        "Changes: selected content-word headwords and short glosses, retained recorded IPA and Latin spellings, "
        "indexed English gloss words, normalized Unicode, sorted and compressed the records. No audio is redistributed.\n"
        "See https://en.wiktionary.org/wiki/Wiktionary:Copyrights and https://kaikki.org/dictionary/.\n", encoding="utf-8")
    manifest = {**identity, "title": "Hindi and Malayalam Dictionary",
                "description": "Hindi and Malayalam headwords with English glosses, recorded Latin spellings, and IPA where documented.",
                "bytes": packed.stat().st_size, "uncompressedBytes": len(payload), "sha256": hashlib.sha256(packed.read_bytes()).hexdigest(),
                "entries": len(forms), "path": packed.relative_to(PUBLIC).as_posix(),
                "languages": [{"code": code, "label": language, "alternateScript": True} for code, language, *_ in INPUTS],
                "source": {"title": "English Wiktionary via Wiktextract and Kaikki.org", "revision": "2026-10-01",
                           "url": "https://kaikki.org/dictionary/",
                           "sha256": hashlib.sha256("\n".join(row[-1] for row in INPUTS).encode()).hexdigest()},
                "licenses": [{"title": "CC BY-SA 4.0 terms", "url": LICENSE_URL, "path": notice.relative_to(PUBLIC).as_posix()},
                             {"title": "Wiktionary and Kaikki attribution", "url": "https://en.wiktionary.org/wiki/Wiktionary:Copyrights",
                              "path": attribution.relative_to(PUBLIC).as_posix()}]}
    (ROOT / "packages/lexical/indic-catalog.ts").write_text(
        "import type { PackManifest } from './types.ts'\n\n"
        "// Generated by tools/build-indic-pack.py.\n"
        f"export const indicPack: PackManifest = {json.dumps(manifest, ensure_ascii=False, indent=2)}\n", encoding="utf-8")
    print(f"{len(forms):,} entries, {manifest['bytes']:,} bytes, SHA-256 {manifest['sha256']}")


if __name__ == "__main__":
    main()
