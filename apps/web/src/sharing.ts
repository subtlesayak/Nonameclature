import { graphemes, resultMethodName, sanitizeSettings, type Dataset, type Result, type Settings, type WordplayMode } from '../../../packages/core/index.ts'
import { datasets } from '../../../packages/datasets/index.ts'
import type { StudioResult } from './name-genealogy.ts'

const maxShareLength = 32_000

export function makeShareUrl(settings: Settings, weights: Record<string, number>, includeBrief: boolean) {
  const shared = includeBrief ? settings : { ...settings, brief: '', words: '' }
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = new URLSearchParams({ config: JSON.stringify({
    v: 1, settings: shared, weights: Object.fromEntries(datasets.filter(({ id }) => weights[id] > 0)
      .map(({ id }) => [id, weights[id]])),
  }) }).toString()
  return url.toString()
}

export function readShare(hash: string) {
  if (!hash.startsWith('#config=') || hash.length > maxShareLength) return undefined
  try {
    const config = JSON.parse(new URLSearchParams(hash.slice(1)).get('config') ?? '{}')
    if (config.v !== 1 || !config.settings || typeof config.settings !== 'object') return undefined
    const weights = Object.fromEntries(datasets.map(dataset => {
      const value = config.weights?.[dataset.id]
      return [dataset.id, typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0]
    }))
    const settings = sanitizeSettings(config.settings)
    return settings.method === 'dna' ? undefined : { settings, weights }
  } catch { return undefined }
}

export function makeNamesShareUrl(names: readonly string[]) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = new URLSearchParams({ names: JSON.stringify(names) }).toString()
  return url.hash.length <= maxShareLength && readNamesShare(url.hash) ? url.toString() : undefined
}

export function readNamesShare(hash: string): string[] | undefined {
  if (!hash.startsWith('#names=') || hash.length > maxShareLength) return undefined
  try {
    const names: unknown = JSON.parse(new URLSearchParams(hash.slice(1)).get('names') ?? 'null')
    if (!Array.isArray(names) || !names.length || names.length > 48) return undefined
    if (!names.every((name): name is string => typeof name === 'string' && name.length <= 256
      && name.trim() === name && !/[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(name)
      && graphemes(name).length > 0 && graphemes(name).length <= 64)) return undefined
    return [...new Set(names)]
  } catch { return undefined }
}

export function csvResults(results: readonly Result[]) {
  const safeCell = (value: string | number) => {
    let text = String(value)
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return [['Name', 'Method', 'Heuristic score', 'Explanation'], ...results.map(item => [
    item.name, resultMethodName(item), item.score, item.explanation,
  ])].map(row => row.map(safeCell).join(',')).join('\r\n')
}

export function exportResults(
  kind: 'txt' | 'csv' | 'json', results: readonly StudioResult[],
  workspace?: {
    settings: Settings; weights: Record<string, number>; custom?: Dataset; customCorpora?: Dataset[]; lexicalPacks?: { id: string; version: string }[]
    semanticModel?: { id: string; version: string }; wordplayMode?: WordplayMode
  },
) {
  const text = kind === 'json' ? JSON.stringify({
    version: 1, ...workspace, results: results.map(({ originId: _originId, trainingLists: _trainingLists, ...result }) => result),
  }, null, 2)
    : kind === 'csv' ? csvResults(results) : results.map(item => item.name).join('\n')
  const mime = { csv: 'text/csv', txt: 'text/plain', json: 'application/json' }[kind]
  downloadNames(kind, text, mime)
}

export function exportNames(names: readonly string[]) {
  downloadNames('txt', names.join('\n'), 'text/plain')
}

function downloadNames(kind: string, text: string, mime: string) {
  downloadText('nonameclature-names.' + kind, text, mime)
}

export function downloadText(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
