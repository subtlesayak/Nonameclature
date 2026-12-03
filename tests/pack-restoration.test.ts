import { expect, it } from 'vitest'
import { downloadablePacks, packRestoreStatus, uniquePackReferences } from '../apps/web/src/pack-restoration.ts'

it('offers only the catalog asset with the requested checksum', () => {
  const pack = downloadablePacks.find(item => item.id === 'oewn')!
  const recorded = { id: pack.id, version: pack.version, sha256: pack.sha256 }
  expect(packRestoreStatus(recorded, []).download).toBe(pack)
  expect(packRestoreStatus(recorded, [pack]).current).toBe(true)

  const otherCopy = { ...recorded, sha256: '0'.repeat(64) }
  const status = packRestoreStatus(otherCopy, [pack])
  expect(status.current).toBe(false)
  expect(status.download).toBeUndefined()
  expect(status.local).toBe(pack)
  expect(uniquePackReferences([otherCopy, pack])).toEqual([otherCopy])
})
