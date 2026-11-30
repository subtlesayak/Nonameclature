import { engineNames, sanitizeSettings, type Dataset, type Result, type Settings } from '../../../packages/core/index.ts'
import { datasets } from '../../../packages/datasets/index.ts'

export function makeShareUrl(settings: Settings, weights: Record<string, number>, includeBrief: boolean) {
  const shared = includeBrief ? settings : { ...settings, brief: '', words: '' }
  const url = new URL(window.location.href)
  url.hash = new URLSearchParams({ config: JSON.stringify({
    v: 1, settings: shared, weights: Object.fromEntries(datasets.map(dataset => [dataset.id, weights[dataset.id] ?? 0])),
  }) }).toString()
  return url.toString()
}

export function readShare(hash: string) {
  if (!hash.startsWith('#config=') || hash.length > 32_000) return undefined
  try {
    const config = JSON.parse(new URLSearchParams(hash.slice(1)).get('config') ?? '{}')
    if (config.v !== 1 || !config.settings || typeof config.settings !== 'object') return undefined
    const weights = Object.fromEntries(datasets.map(dataset => {
      const value = config.weights?.[dataset.id]
      return [dataset.id, typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0]
    }))
    return { settings: sanitizeSettings(config.settings), weights }
  } catch { return undefined }
}

export function csvResults(results: readonly Result[]) {
  const safeCell = (value: string | number) => {
    let text = String(value)
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return [['Name', 'Method', 'Heuristic score', 'Explanation'], ...results.map(item => [
    item.name, engineNames[item.method], item.score, item.explanation,
  ])].map(row => row.map(safeCell).join(',')).join('\r\n')
}

export function exportResults(
  kind: 'txt' | 'csv' | 'json', results: readonly Result[],
  workspace?: { settings: Settings; weights: Record<string, number>; custom?: Dataset },
) {
  const text = kind === 'json' ? JSON.stringify({ version: 1, ...workspace, results }, null, 2)
    : kind === 'csv' ? csvResults(results) : results.map(item => item.name).join('\n')
  const mime = { csv: 'text/csv', txt: 'text/plain', json: 'application/json' }[kind]
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'nonameclature-names.' + kind
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
