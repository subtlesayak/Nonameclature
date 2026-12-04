import type { Settings } from '../../../../packages/core/index.ts'

export function NameFormat({ parts, change, disabled }: {
  parts: Settings['markovParts']; change: (parts: Settings['markovParts']) => void; disabled?: boolean
}) {
  return <label>Name format
    <select value={parts ?? ''} disabled={disabled} onChange={event => {
      const value = event.target.value
      change(value === '1' ? 1 : value === '2' ? 2 : undefined)
    }}>
      <option value="">Automatic</option>
      <option value="1">One word</option>
      <option value="2">Two words</option>
    </select>
  </label>
}
