"""Build a compact local word table from pinned multilingual Potion weights."""

import argparse
import gzip
import hashlib
import json
import math
import mmap
import re
import struct
import unicodedata
from collections import Counter
from pathlib import Path

from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps/web/public"
REVISION = "73908c3438cf03b6a01bcb9611d62b23d0726f08"
VOCABULARY = PUBLIC / "lexical-packs/indic-wiktionary/2026.10.1"
VOCABULARY_DIGEST = "5c4bb9462234aeaeae0d3493cd121c7ced74155185860b4604941832942f4e15"
INPUTS = {
    "model.safetensors": "14b5eb39cb4ce5666da8ad1f3dc6be4346e9b2d601c073302fa0a31bf7943397",
    "tokenizer.json": "19f1909063da3cfe3bd83a782381f040dccea475f4816de11116444a73e1b6a1",
    "config.json": "595e4cab2093732efd5dbe084fd5c1826b5eea693b73b4c1fd971672867d2e54",
    "README.md": "9505454b6a3efbb25257124de875cb73e02bd663a822528525a3c29b1c4d91ac",
}
BUDGET = {"en": 6100, "hi": 6800, "ml": 4000}
EXAMPLES = {
    "en": "water sky rain arrow forest light moon star river name lens camera",
    "hi": "पानी जल आकाश चाँद मौसम बारिश जंगल नदी तीर सायक",
    "ml": "വെള്ളം മഴ ആകാശം ചന്ദ്രൻ മരം പുഴ അമ്പ് സായകം കടൽ",
}
PACK_LICENSES = (
    ("potion-model2vec-LICENSE.txt", "Minish Lab MIT notice",
     "https://github.com/MinishLab/model2vec/blob/f6052f3b3ef4e0a60937a2fcc3d3aed95c80fa5a/LICENSE",
     PUBLIC / "lexical-packs/potion-english/bf8b056.1/potion-model2vec-LICENSE.txt"),
    ("potion-FlagEmbedding-LICENSE.txt", "FlagEmbedding MIT notice",
     "https://github.com/FlagOpen/FlagEmbedding/blob/c086741f5e117b7b8ce1745ea00b6c262f281a01/LICENSE",
     PUBLIC / "lexical-packs/potion-english/bf8b056.1/potion-FlagEmbedding-LICENSE.txt"),
    ("CC-BY-SA-4.0.txt", "CC BY-SA 4.0 terms for the vocabulary selection",
     "https://creativecommons.org/licenses/by-sa/4.0/", VOCABULARY / "CC-BY-SA-4.0.txt"),
    ("DICTIONARY-ATTRIBUTION.txt", "Wiktionary and Kaikki attribution",
     "https://en.wiktionary.org/wiki/Wiktionary:Copyrights", VOCABULARY / "ATTRIBUTION.txt"),
)


def candidates(vocab):
    english = Counter()
    for token, _ in vocab:
        if re.fullmatch(r"▁[a-z]{2,28}", token):
            english[token[1:]] = 1
    selected = {"en": english, "hi": Counter(), "ml": Counter()}
    packed = VOCABULARY / "pack.bin"
    if hashlib.sha256(packed.read_bytes()).hexdigest() != VOCABULARY_DIGEST:
        raise ValueError("Unexpected Indic dictionary revision.")
    with gzip.open(packed, "rt", encoding="utf-8") as stream:
        for entry in json.load(stream)["forms"]:
            word = entry["native"]
            if 2 <= len(word) <= 32 and all(unicodedata.category(c)[0] in "LM" for c in word):
                selected[entry["language"]][word] += 1
            english.update(entry["labels"])
    for lang, words in EXAMPLES.items():
        selected[lang].update(words.split())
    return selected


def pick_words(tokenizer, vocab, candidates_by_language):
    chosen = {}
    unknown = tokenizer.token_to_id("<unk>")
    for language, counts in candidates_by_language.items():
        examples = set(EXAMPLES[language].split())
        words = sorted(counts)
        encodings = tokenizer.encode_batch(words, add_special_tokens=False)
        scored = []
        for word, encoding in zip(words, encodings):
            ids = encoding.ids
            if not ids or unknown in ids or len(ids) > 8:
                continue
            score = sum(vocab[i][1] for i in ids) + math.log1p(counts[word])
            scored.append((word not in examples, -score, word, ids))
        picked = sorted(scored)[:BUDGET[language]]
        chosen.update({word: ids for _, _, word, ids in picked})
        print(f"{language}: {len(picked):,} supported words")
    return chosen


def word_table(weights, config, words, vocab):
    start = 8 + struct.unpack_from("<Q", weights)[0]
    tensor = json.loads(weights[8:start])["embeddings"]
    rows, dimensions = tensor["shape"]
    size = rows * dimensions * 4
    if tensor["dtype"] != "F32" or dimensions != config["hidden_dim"] or rows != len(vocab) \
            or len(weights) != start + size or tensor["data_offsets"] != [0, size]:
        raise ValueError("Unexpected embedding tensor.")
    row_format = struct.Struct("<" + "f" * dimensions)
    names, scales, quantized = [], bytearray(), bytearray()
    for word, ids in sorted(words.items()):
        rows = [row_format.unpack_from(weights, start + i * row_format.size) for i in ids]
        mean = [sum(values) / len(ids) for values in zip(*rows)]
        if not all(math.isfinite(value) for value in mean):
            raise ValueError("Non-finite model value.")
        peak = max(map(abs, mean))
        if not peak:
            continue
        scale = peak / 127
        names.append(word)
        scales.extend(struct.pack("<f", scale))
        quantized.extend(round(value / scale) & 255 for value in mean)
    return names, dimensions, scales, quantized


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the four pinned Potion files")
    source = parser.parse_args().source
    for filename, expected in INPUTS.items():
        with (source / filename).open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError(f"Unexpected source file {filename}.")
    if "license: mit" not in (source / "README.md").read_text().split("---", 2)[1]:
        raise ValueError("Unexpected model license.")
    config = json.loads((source / "config.json").read_text())
    tokenizer_path = source / "tokenizer.json"
    tokenizer_model = json.loads(tokenizer_path.read_text())["model"]
    if tokenizer_model["type"] != "Unigram" or config["model_type"] != "model2vec":
        raise ValueError("Unexpected model architecture.")
    vocab = tokenizer_model["vocab"]
    words = pick_words(Tokenizer.from_file(str(tokenizer_path)), vocab, candidates(vocab))
    with (source / "model.safetensors").open("rb") as stream, mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as weights:
        names, dimensions, scales, values = word_table(weights, config, words, vocab)
    identity = dict(format=1, id="potion-multilingual", version="73908c3.1", language="mul", kind="embeddings")
    header = json.dumps({**identity, "words": names, "dimensions": dimensions}, ensure_ascii=False, separators=(",", ":")).encode()
    payload = struct.pack("<I", len(header)) + header + scales + values
    directory = PUBLIC / "lexical-packs" / identity["id"] / identity["version"]
    directory.mkdir(parents=True, exist_ok=True)
    packed = directory / "pack.bin"
    with packed.open("wb") as output, gzip.GzipFile(fileobj=output, mode="wb", filename="", mtime=0) as stream:
        stream.write(payload)
    licenses = []
    for filename, title, url, original in PACK_LICENSES:
        path = directory / filename
        path.write_bytes(original.read_bytes())
        licenses.append(dict(title=title, path=path.relative_to(PUBLIC).as_posix(), url=url))
    manifest = {**identity, "title": "Multilingual Semantic Model",
                "description": "Optional local ranking from selected English, Hindi, and Malayalam word vectors.",
                "languages": [{"code": code, "label": label} for code, label in
                              (("en", "English"), ("hi", "Hindi"), ("ml", "Malayalam"))],
                "source": {"title": "Minish Lab Potion Multilingual 128M", "revision": REVISION,
                           "url": f"https://huggingface.co/minishlab/potion-multilingual-128M/tree/{REVISION}",
                           "sha256": INPUTS["model.safetensors"]},
                "entries": len(names), "bytes": packed.stat().st_size, "uncompressedBytes": len(payload),
                "sha256": hashlib.sha256(packed.read_bytes()).hexdigest(), "path": packed.relative_to(PUBLIC).as_posix(),
                "licenses": licenses}
    (ROOT / "packages/lexical/multilingual-model-catalog.ts").write_text(
        "import type { PackManifest } from './types.ts'\n\n"
        "// Generated by tools/build-multilingual-model.py.\n"
        f"export const multilingualModel: PackManifest = {json.dumps(manifest, indent=2)}\n", encoding="utf-8")
    print(f"{len(names):,} words, {manifest['bytes']:,} bytes, SHA-256 {manifest['sha256']}")


if __name__ == "__main__":
    main()
