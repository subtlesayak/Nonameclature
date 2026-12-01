# Name data presets

The **Corpora** preset catalog trains the Markov engine. The app bundles the lists and caches them with the rest of the studio. Each preset has a stable ID, source, and license. The original five studio lists remain the defaults. The themed lists start disabled and use the normal corpus weight, combination, sharing, and offline settings.

Search by a list title, category, or exact entry. Choose multiple lists in the same mix or use **Disable all** and include one to explore its style. **Reset weights** restores the studio defaults for the current naming mode. Multiword rows use underscores so Markov can learn the parts separately.

## Rebuild the catalog

Save the pinned inputs in one directory using the names below. The builder verifies the input hashes and uses the tracked WOLD 4.2.1 pack as a fourth input.

| Local filename | Source |
| --- | --- |
| `english-wordnet-2025-plus.xml.gz` | [Open English WordNet Plus 2025](https://en-word.net/static/english-wordnet-2025-plus.xml.gz) |
| `ne-populated-places-ca96624.json` | [Natural Earth populated places, commit ca96624](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_populated_places_simple.geojson) |
| `faker-v40.63.0.tar.gz` | [Faker source, tag v40.63.0](https://codeload.github.com/joke2k/faker/tar.gz/refs/tags/v40.63.0) |

```sh
python3 tools/build-name-presets.py /path/to/pinned-inputs
```

The builder follows noun and named-instance relationships in WordNet, selects population-ordered places from Natural Earth, extracts static name lists from Faker, and samples each WOLD language across its concepts. It normalizes casing and Unicode, encodes spaces as underscores, and removes duplicate rows. The training lists represent samples from their sources. See the [source licenses and notices](../THIRD_PARTY_NOTICES.md).

## Indian given names

The preset uses an archived Wikidata Query Service extract from December 1, 2026. The query selects given-name entities with recorded language associations for Hindi, Sanskrit, Tamil, Telugu, Maithili, Marathi, Gujarati, Meitei, Malayalam, Kannada, Punjabi, Bengali, Assamese, Urdu, Odia, or Magahi. The build keeps the English or language-neutral Latin-script labels with one name component and removes duplicate spellings. Wikidata records language associations and some names are shared across countries or languages. [Source query](../tools/preset-sources/indian-given-names.rq) · [Archived rows](../tools/preset-sources/indian-given-names.tsv) · [Wikidata structured-data license](https://www.wikidata.org/wiki/Wikidata:Licensing)
