"""Build the offline preset catalog from pinned, documented inputs."""

import argparse
import ast
from collections import defaultdict, deque
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re
import tarfile
import unicodedata
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
INPUTS = {
    "english-wordnet-2025-plus.xml.gz": "31f4af16c54b532fd5484d4cc33aee588a31bb5b70683ae8197842fde5b586bc",
    "ne-populated-places-ca96624.json": "fd3fa867a320cbd5c5b6bb5bc550afeec2939fb2cef688e508007282a55ac42f",
    "faker-v40.63.0.tar.gz": "5f0c1d0aed75f91675dd04eb9138f4109e966d7aecdcdbca119eb0eb6efa7b9d",
}

# Taxonomy roots in Open English WordNet Plus 2025.
TOPICS = (
    ("nature", "animals", "Animals", ("01864419-n", "01320032-n")),
    ("nature", "birds", "Birds", ("01505702-n",)),
    ("nature", "fish", "Fish", ("02514684-n",)),
    ("nature", "insects", "Insects", ("02162607-n",)),
    ("nature", "snakes", "Snakes", ("01729333-n",)),
    ("nature", "dinosaurs", "Dinosaurs", ("01702472-n",)),
    ("nature", "flowers", "Flowers", ("11690372-n",)),
    ("nature", "trees", "Trees", ("13124818-n",)),
    ("nature", "minerals", "Minerals and gemstones", ("14686753-n", "14723913-n")),
    ("nature", "weather", "Weather", ("11545095-n",)),
    ("nature", "islands", "Islands", ("09339360-n",)),
    ("nature", "rivers", "Rivers", ("09434308-n",)),
    ("nature", "mountains", "Mountains", ("09382700-n",)),
    ("food", "breads", "Breads", ("07695101-n",)),
    ("food", "desserts", "Cakes and desserts", ("07644479-n", "07625449-n")),
    ("food", "fruit", "Fruit", ("13155706-n",)),
    ("food", "vegetables", "Vegetables", ("07723196-n",)),
    ("food", "herbs", "Culinary herbs", ("07827392-n",)),
    ("food", "nuts", "Nuts and seeds", ("13157333-n",)),
    ("food", "cocktails", "Cocktails", ("07927917-n",)),
    ("food", "drinks", "Drinks", ("07897775-n",)),
    ("arts", "colors", "Colours", ("04963771-n",)),
    ("arts", "art", "Art forms and techniques", ("00935235-n", "02746552-n")),
    ("arts", "instruments", "Musical instruments", ("03806455-n",)),
    ("arts", "music-styles", "Musical styles", ("07085982-n",)),
    ("arts", "dance", "Dance styles", ("00429255-n",)),
    ("arts", "buildings", "Building types", ("02916498-n",)),
    ("arts", "festivals", "Festivals", ("15187435-n",)),
    ("science", "elements", "Elements and isotopes", ("14647071-n",)),
    ("science", "particles", "Particles", ("09409315-n",)),
    ("science", "constellations", "Constellations", ("09275876-n",)),
    ("science", "stars", "Stars", ("09467004-n",)),
    ("science", "programming-languages", "Programming languages", ("06912409-n",)),
    ("arts", "fabric", "Fabrics and fibers", ("03314753-n", "14891040-n")),
    ("everyday", "furniture", "Furniture", ("03410635-n",)),
    ("everyday", "clothing", "Clothing", ("03055525-n",)),
    ("everyday", "sports", "Sports", ("00524569-n",)),
    ("everyday", "boats", "Boat types", ("02861626-n", "04135920-n")),
    ("everyday", "games", "Board and table games", ("00503426-n",)),
    ("everyday", "emotions", "Emotions", ("07495208-n",)),
    ("everyday", "utensils", "Household utensils", ("04523967-n",)),
    ("myth", "legends", "Creatures from folklore", ("09510152-n", "09515254-n")),
    ("myth", "greek-myth", "Greek mythology", ("09574485-n",)),
    ("myth", "norse-myth", "Norse mythology", ("09601643-n",)),
    ("myth", "egyptian-myth", "Egyptian mythology", ("09534037-n",)),
    ("myth", "hindu-myth", "Hindu mythology", ("09546113-n",)),
)

PLACES = (
    ("world-cities", "Cities worldwide", None),
    ("capitals", "Capital cities", "capital"),
    ("us-cities", "American cities", "US"),
    ("english-towns", "Places in England", "England"),
    ("indian-cities", "Indian cities", "IN"),
    ("japanese-cities", "Japanese cities", "JP"),
    ("chinese-cities", "Chinese cities", "CN"),
    ("dutch-cities", "Dutch cities", "NL"),
    ("french-cities", "French cities", "FR"),
    ("german-towns", "German cities and towns", "DE"),
    ("italian-cities", "Italian cities", "IT"),
    ("spanish-cities", "Spanish cities", "ES"),
    ("russian-cities", "Russian cities", "RU"),
    ("swiss-cities", "Swiss cities", "CH"),
    ("brazilian-cities", "Brazilian cities", "BR"),
    ("kenyan-cities", "Kenyan cities", "KE"),
)

NAME_LOCALES = (
    ("us-forenames", "American forenames", "en", "en_US"),
    ("french-forenames", "French forenames", "fr", "fr_FR"),
    ("spanish-forenames", "Spanish forenames", "es", "es_ES"),
    ("dutch-forenames", "Dutch forenames", "nl", "nl_NL"),
    ("russian-forenames", "Russian forenames", "ru", "ru_RU"),
    ("arabic-forenames", "Arabic forenames", "ar", "ar_AA"),
    ("bengali-forenames", "Bengali forenames", "bn", "bn_BD"),
)


def word(value, max_parts=4):
    """Normalize dataset rows and preserve word boundaries for multipart Markov."""
    parts = unicodedata.normalize("NFC", value.strip().lower()).split()
    if not parts or len(parts) > max_parts or len(value) > 36:
        return None
    if any(not any(char.isalpha() for char in part)
           or not all(unicodedata.category(char)[0] in "LM" or char in "'’-‐" for char in part)
           for part in parts):
        return None
    return "_".join(parts)


def training_words(values, limit=192, max_parts=4):
    result = {}
    for value in values:
        row = word(value, max_parts)
        if row and len(row) >= 2:
            result.setdefault(row, None)
    return list(result)[:limit]


def spread(rows, limit):
    return [rows[index * len(rows) // limit] for index in range(limit)] if len(rows) > limit else rows


def wordnet(path):
    names = {}
    children = defaultdict(list)
    with gzip.open(path, "rb") as resource:
        for _, element in ElementTree.iterparse(resource, events=("end",)):
            if element.tag == "LexicalEntry":
                names[element.attrib["id"]] = element.find("Lemma").attrib["writtenForm"]
                element.clear()
            elif element.tag == "Synset":
                if element.get("partOfSpeech") == "n":
                    for relation in element.findall("SynsetRelation"):
                        if relation.get("relType") in {"hypernym", "instance_hypernym"}:
                            entry = (element.attrib["id"], element.get("members", "").split())
                            children[relation.attrib["target"]].append(entry)
                element.clear()

    for category, key, title, roots in TOPICS:
        seen = set()
        queue = deque((f"oewn-{root}", 0, []) for root in roots)
        terms = []
        while queue:
            ref, depth, members = queue.popleft()
            if ref in seen:
                continue
            seen.add(ref)
            # Keep one usable term per concept and prefer concise spellings for training.
            words = [names[member] for member in members if member in names]
            members = training_words(words, max_parts=2)
            if members:
                terms.append(min(members, key=lambda value: value.count("_")))
            if depth < 6:
                queue.extend((child, depth + 1, aliases) for child, aliases in children[ref])
        rows = list(dict.fromkeys(terms))
        # Preserve coverage across the taxonomy instead of taking only its first branch.
        rows = spread(rows, 192)
        if len(rows) >= 12:
            yield (category, key, title, "en", "wordnet", rows)


def places(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    features = [entry["properties"] for entry in data["features"]]
    features.sort(key=lambda row: (-row["pop_max"], row["name"]))
    for key, title, region in PLACES:
        if region == "capital":
            matches = (row for row in features if row["adm0cap"])
        elif region == "England":
            matches = (row for row in features if row["iso_a2"] == "GB"
                       and row["adm1name"] not in {None, "Scotland", "Wales", "Northern Ireland"})
        elif region:
            matches = (row for row in features if row["iso_a2"] == region)
        else:
            matches = iter(features)
        rows = training_words((row["name"] for row in matches), limit=160)
        if len(rows) < 12:
            raise ValueError(f"{title} has too few training rows")
        yield ("places", key, title, "mul", "natural-earth", rows)


def literal_names(node, fields):
    if isinstance(node, ast.Name) and node.id in fields:
        return literal_names(fields[node.id], fields)
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        return literal_names(node.left, fields) + literal_names(node.right, fields)
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "OrderedDict":
        return [item[0] for item in ast.literal_eval(node.args[0])]
    if isinstance(node, (ast.List, ast.Tuple, ast.Dict)):
        return list(ast.literal_eval(node))
    raise ValueError("Unsupported static name list")


def given_names(path):
    with tarfile.open(path) as archive:
        for identifier, title, language, locale in NAME_LOCALES:
            file = f"faker-40.63.0/faker/providers/person/{locale}/__init__.py"
            tree = ast.parse(archive.extractfile(file).read())
            provider = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "Provider")
            fields = {node.targets[0].id: node.value for node in provider.body
                      if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)}
            fields.update({node.target.id: node.value for node in provider.body
                           if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name)})
            # American lists are independently recorded by the U.S. Social Security Administration.
            if "first_names_male" in fields and "first_names_female" in fields:
                male = list(dict.fromkeys(literal_names(fields["first_names_male"], fields)))
                female = list(dict.fromkeys(literal_names(fields["first_names_female"], fields)))
                names = female[:110] + male[:110]
            else:
                names = literal_names(fields["first_names"], fields)
            rows = training_words(names, limit=220)
            if len(rows) < 12:
                raise ValueError(f"{title} has too few training rows")
            yield ("people", identifier, title, language, "faker", rows)


def indian_given_names():
    path = ROOT / "tools/preset-sources/indian-given-names.tsv"
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != "0e68d9425fe7c7d860306cff12473f6c3ccb37611d13c53d691717b0f787d210":
        raise ValueError("Checksum mismatch for the Wikidata given-name snapshot")
    rows = csv.DictReader(data.decode("utf-8").splitlines(), delimiter="\t", quoting=csv.QUOTE_NONE)
    forms = set()
    for row in rows:
        literal, _, language = row["?label"].rpartition("@")
        if language not in ("en", "mul"):
            continue
        label = json.loads(literal)
        if not all("LATIN" in unicodedata.name(character, "") for character in label if character.isalpha()):
            continue
        form = word(label, max_parts=1)
        if form and 2 <= len(form) <= 25:
            forms.add(form)
    if len(forms) < 300:
        raise ValueError("The Indian given-name preset has too few entries")
    return ("people", "indian-given-names", "Indian given names", "mul", "wikidata", sorted(forms))


def languages():
    path = ROOT / "apps/web/public/lexical-packs/wold/4.2.1/pack.bin"
    pack = path.read_bytes()
    if hashlib.sha256(pack).hexdigest() != "5789cd8c3f1ef16e410fcfdb29489287411c6ecefea32bc04a39e224820c73e2":
        raise ValueError("Checksum mismatch for the World Loanword Vocabulary pack")
    forms = json.loads(gzip.decompress(pack))["forms"]
    for code, language in (("ja", "Japanese"), ("zh", "Mandarin"), ("id", "Indonesian"), ("nl", "Dutch"),
                           ("ro", "Romanian"), ("sw", "Swahili")):
        entries = [entry for entry in forms if entry["language"] == code]
        rows = spread(training_words((entry["form"] for entry in entries), limit=len(entries), max_parts=2), 160)
        yield ("languages", f"words-{code}", f"{language} vocabulary", code, "wold", rows)
        if code in {"ja", "zh"}:
            native = (entry["native"] for entry in entries if entry.get("native"))
            rows = spread(training_words(native, limit=len(entries), max_parts=2), 160)
            yield ("languages", f"words-{code}-native", f"{language} vocabulary (original script)", code, "wold", rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_dir", type=Path)
    inputs = parser.parse_args().input_dir
    for filename, expected in INPUTS.items():
        if hashlib.sha256((inputs / filename).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Checksum mismatch for {filename}")

    records = [
        *wordnet(inputs / "english-wordnet-2025-plus.xml.gz"),
        *places(inputs / "ne-populated-places-ca96624.json"),
        *given_names(inputs / "faker-v40.63.0.tar.gz"),
        indian_given_names(),
        *languages(),
    ]
    path = ROOT / "packages/datasets/name-presets-data.ts"
    with path.open("w", encoding="utf-8") as output:
        print("// Generated by tools/build-name-presets.py.", file=output)
        print("export const namePresetRows = [", file=output)
        for category, identifier, title, language, source, words in records:
            fields = json.dumps([category, identifier, title, language, source, " ".join(words)], ensure_ascii=False)
            print(f"  {fields},", file=output)
        print("] as const", file=output)
    print(f"{len(records)} presets, {sum(len(words) for *_, words in records)} training rows")


if __name__ == "__main__":
    main()
