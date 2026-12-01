import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { generate, sanitizeSettings } from '../core/index.ts'
import { activeDatasets, importCorpus, modeWeights } from '../datasets/index.ts'

try {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, brief: { type: 'string' }, words: { type: 'string' },
    seed: { type: 'string' }, method: { type: 'string' }, mode: { type: 'string' }, count: { type: 'string' },
    corpus: { type: 'string' }, 'family-names': { type: 'string' }, 'meaning-language': { type: 'string' },
    'vocabulary-script': { type: 'string' }, 'name-dna-examples': { type: 'string' }, json: { type: 'boolean' },
  } })
  if (values.help) {
    console.log('npm run cli -- [--brief TEXT] [--words TEXT] [--seed TEXT] [--method METHOD] [--mode MODE] [--count N] [--corpus FILE] [--family-names TEXT] [--name-dna-examples TEXT] [--meaning-language CODE] [--vocabulary-script latin|native] [--json]')
  } else {
    const settings = sanitizeSettings({ ...values, count: values.count === undefined ? undefined : Number(values.count),
      meaningLanguage: values['meaning-language'], vocabularyScript: values['vocabulary-script'] })
    const custom = values.corpus ? importCorpus(await readFile(values.corpus, 'utf8'), values.corpus) : undefined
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
