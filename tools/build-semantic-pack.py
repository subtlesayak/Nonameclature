"""Build the optional English semantic model from pinned, non-executable weights."""

import argparse
import gzip
import hashlib
import json
import math
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps/web/public"
MODEL_REVISION = "bf8b056651a2c21b8d2565580b8569da283cab23"
SOURCE = f"https://huggingface.co/minishlab/potion-base-8M/tree/{MODEL_REVISION}"
MODEL_NOTICE = "https://github.com/MinishLab/model2vec/blob/f6052f3b3ef4e0a60937a2fcc3d3aed95c80fa5a/LICENSE"
BGE_NOTICE = "https://github.com/FlagOpen/FlagEmbedding/blob/c086741f5e117b7b8ce1745ea00b6c262f281a01/LICENSE"
SHA256 = {
    "potion-model.safetensors": "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2",
    "potion-tokenizer.json": "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50",
    "potion-config.json": "2a6ac0e9aaa356a68a5688070db78fc3a464fefe85d2f06a1905ce3718687553",
    "potion-model-card.md": "de8ec91bf63c5f4c0e20751c227b2d049953e1cab5f8d5d44211c59a44795bdd",
    "potion-model2vec-LICENSE.txt": "b0214f148eceae739f916209e78cfe15712c4b810c8bc9d44b6c2d1d1616aab6",
    "potion-FlagEmbedding-LICENSE.txt": "587a673933425dbc36ec61268d3b954051b2d3ef3c9b322ede357976055ffdd5",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_inputs(source):
    inputs = {}
    for name, expected in SHA256.items():
        content = (source / name).read_bytes()
        if digest(content) != expected:
            raise ValueError(f"Checksum mismatch for {name}")
        inputs[name] = content
    return inputs


def word_table(weights, tokenizer, config):
    start = 8 + struct.unpack_from("<Q", weights)[0]
    tensor = json.loads(weights[8:start])["embeddings"]
    rows, dimensions = tensor["shape"]
    vocab = tokenizer["model"]["vocab"]
    if (tensor["dtype"], tokenizer["model"]["type"], config["model_type"]) != ("F32", "WordPiece", "model2vec"):
        raise ValueError("Unexpected embedding format.")
    size = rows * dimensions * 4
    if dimensions != config["hidden_dim"] or rows != len(vocab) or len(weights) != start + size or tensor["data_offsets"] != [0, size]:
        raise ValueError("Unexpected embedding tensor size.")

    words, scales, quantized = [], bytearray(), bytearray()
    row_format = struct.Struct("<" + "f" * dimensions)
    for word, index in sorted(vocab.items()):
        if not re.fullmatch(r"[a-z]{2,28}", word):
            continue
        if not isinstance(index, int) or not 0 <= index < rows:
            raise ValueError("Token index outside the embedding matrix.")
        row = row_format.unpack_from(weights, start + index * row_format.size)
        if not all(math.isfinite(value) for value in row):
            raise ValueError("Non-finite vector entry.")
        peak = max(map(abs, row))
        if not peak:
            continue
        scale = peak / 127
        words.append(word)
        scales.extend(struct.pack("<f", scale))
        quantized.extend(round(value / scale) & 255 for value in row)
    return words, dimensions, scales, quantized


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the six pinned inputs")
    inputs = read_inputs(parser.parse_args().source)
    if b"license: mit" not in inputs["potion-model-card.md"].split(b"---", 2)[1]:
        raise ValueError("Unexpected model license declaration.")
    words, dimensions, scales, quantized = word_table(inputs["potion-model.safetensors"],
        json.loads(inputs["potion-tokenizer.json"]), json.loads(inputs["potion-config.json"]))

    identity = dict(format=1, id="potion-english", version="bf8b056.1", language="en", kind="embeddings")
    header = json.dumps({**identity, "words": words, "dimensions": dimensions}, separators=(",", ":")).encode()
    payload = struct.pack("<I", len(header)) + header + scales + quantized
    directory = PUBLIC / "lexical-packs" / identity["id"] / identity["version"]
    directory.mkdir(parents=True, exist_ok=True)
    packed = directory / "pack.bin"
    with packed.open("wb") as output, gzip.GzipFile(fileobj=output, mode="wb", filename="", mtime=0) as stream:
        stream.write(payload)
    licenses = []
    for filename, title, url in (
        ("potion-model2vec-LICENSE.txt", "Minish Lab MIT notice", MODEL_NOTICE),
        ("potion-FlagEmbedding-LICENSE.txt", "FlagEmbedding MIT notice", BGE_NOTICE),
    ):
        path = directory / filename
        path.write_bytes(inputs[filename])
        licenses.append(dict(title=title, path=path.relative_to(PUBLIC).as_posix(), url=url))
    manifest = {**identity, "title": "English Semantic Model",
        "description": "Optional local ranking from static English word embeddings.",
        "source": {"title": "Minish Lab Potion Base 8M", "revision": MODEL_REVISION, "url": SOURCE,
                   "sha256": SHA256["potion-model.safetensors"]},
        "entries": len(words), "bytes": packed.stat().st_size, "uncompressedBytes": len(payload),
        "sha256": digest(packed.read_bytes()), "path": packed.relative_to(PUBLIC).as_posix(),
        "licenses": licenses}
    (ROOT / "packages/lexical/semantic-catalog.ts").write_text(
        "import type { PackManifest } from './types.ts'\n\n"
        "// Generated by tools/build-semantic-pack.py.\n"
        f"export const semanticPack: PackManifest = {json.dumps(manifest, indent=2)}\n", encoding="utf-8")
    print(f"{len(words):,} words, {manifest['bytes']:,} bytes, SHA-256 {manifest['sha256']}")


if __name__ == "__main__":
    main()
