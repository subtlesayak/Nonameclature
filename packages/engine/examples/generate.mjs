import { generate, sanitizeSettings } from '@subtlesayak/nonameclature-engine'
import { activeDatasets, modeWeights } from '@subtlesayak/nonameclature-engine/datasets'

const settings = sanitizeSettings({
  brief: 'An open-source app that connects cameras across manufacturers',
  words: 'lens, sync, camera',
  method: 'markov',
  mode: 'Project',
  seed: 'camera-11',
  count: 8,
})

const results = generate(settings, activeDatasets(modeWeights.Project))
console.log(JSON.stringify(results.map(({ name, score }) => ({ name, score })), null, 2))
