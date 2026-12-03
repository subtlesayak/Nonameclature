import { generate, sanitizeSettings } from '@subtlesayak/nonameclature-engine'
import { importCorpus } from '@subtlesayak/nonameclature-engine/datasets'

const dataset = importCorpus('lumen\niris\nvista\nprism\noptic\nverge', 'optics.txt')
const settings = sanitizeSettings({ method: 'markov', seed: 'optics-1', count: 6 })
const results = generate(settings, [{ dataset, weight: 100 }])

console.log(JSON.stringify(results.map(({ name, score }) => ({ name, score })), null, 2))
