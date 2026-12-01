import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { generate, sanitizeSettings } from '../core/index.ts'
import { activeDatasets, importCorpus, importCorpusColumn, modeWeights, parseCorpusCsv } from '../datasets/index.ts'

try {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, brief: { type: 'string' }, words: { type: 'string' },
    seed: { type: 'string' }, method: { type: 'string' }, mode: { type: 'string' }, count: { type: 'string' },
    corpus: { type: 'string' }, 'csv-column': { type: 'string' }, 'csv-header': { type: 'boolean' },
    'family-names': { type: 'string' }, 'meaning-language': { type: 'string' },
    'vocabulary-script': { type: 'string' }, 'name-dna-examples': { type: 'string' }, json: { type: 'boolean' },
  } })
  if (values.help) {
    console.log('npm run cli -- [--brief TEXT] [--words TEXT] [--seed TEXT] [--method METHOD] [--mode MODE] [--count N] [--corpus FILE [--csv-column N [--csv-header]]] [--family-names TEXT] [--name-dna-examples TEXT] [--meaning-language CODE] [--vocabulary-script latin|native] [--json]')
  } else {
    const settings = sanitizeSettings({ ...values, count: values.count === undefined ? undefined : Number(values.count),
      meaningLanguage: values['meaning-language'], vocabularyScript: values['vocabulary-script'] })
    const csvColumn = values['csv-column']
    if (values['csv-header'] && csvColumn === undefined) throw new Error('Use --csv-header with --csv-column.')
    if (csvColumn !== undefined && !values.corpus) throw new Error('Use --csv-column with --corpus.')
    const contents = values.corpus ? await readFile(values.corpus, 'utf8') : ''
    const custom = values.corpus ? (csvColumn === undefined ? importCorpus(contents, values.corpus)
      : importCorpusColumn(parseCorpusCsv(contents), values.corpus, Number(csvColumn) - 1, !!values['csv-header'])) : undefined
    const weights = custom ? { custom: 100 } : modeWeights[settings.mode]
    const results = generate(settings, activeDatasets(weights, custom), undefined, {
      familyNames: values['family-names'],
      nameDna: values['name-dna-examples'] ? { examples: values['name-dna-examples'] } : undefined,
    })
    console.log(values.json ? JSON.stringify(results, null, 2) : results.map(item => item.name).join('\n'))
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unable to generate names.')
  process.exitCode = 1
}
