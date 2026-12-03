import { lexicalNeighborhood, type LexicalRequest, type LexicalResponse } from './lexical-exploration.ts'
import { loadInstalledIndex } from './lexicalPacks.ts'

let installed: ReturnType<typeof loadInstalledIndex> | undefined
self.addEventListener('message', async ({ data: { id, term } }: MessageEvent<LexicalRequest>) => {
  let response: LexicalResponse
  try {
    const { index } = await (installed ??= loadInstalledIndex())
    response = { id, data: lexicalNeighborhood(term, index), packError: false }
  } catch {
    installed = undefined
    response = { id, data: lexicalNeighborhood(term), packError: true }
  }
  self.postMessage(response)
})
