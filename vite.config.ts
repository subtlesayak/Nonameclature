import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { buildLandingPages, metadataHead } from './apps/web/build-landing-pages.ts'
import { buildReviewPages } from './apps/web/build-review-pages.ts'
import { home } from './apps/web/landing-content.ts'

const outDir = resolve(import.meta.dirname, 'dist')
function offlineCache(): Plugin {
  return {
    name: 'nonameclature-offline-cache',
    apply: 'build',
    closeBundle() {
      buildLandingPages(outDir)
      buildReviewPages(outDir)
      const notices = resolve(outDir, 'notices')
      mkdirSync(notices, { recursive: true })
      for (const file of ['MARKOV-LICENSE.txt', 'INSTRUMENT-SERIF-LICENSE.txt', 'GEIST-LICENSE.txt', 'FAKER-LICENSE.txt', 'UNICODE-LICENSE.txt']) {
        copyFileSync(resolve(import.meta.dirname, 'docs', file), resolve(notices, file))
      }
      copyFileSync(resolve(import.meta.dirname, 'THIRD_PARTY_NOTICES.md'), resolve(notices, 'THIRD_PARTY_NOTICES.md'))
      copyFileSync(resolve(import.meta.dirname, 'LICENSE'), resolve(notices, 'LICENSE'))
      for (const name of ['react', 'react-dom', 'zustand', 'tailwindcss', 'lucide-react']) {
        copyFileSync(resolve(import.meta.dirname, 'node_modules', name, 'LICENSE'), resolve(notices, name + '-LICENSE.txt'))
      }
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name !== 'sw.js')
        .map(entry => resolve(entry.parentPath, entry.name).slice(outDir.length + 1).replaceAll('\\', '/'))
        .filter(file => !file.startsWith('lexical-packs/') || !file.endsWith('/pack.bin'))
        .filter(file => !file.startsWith('previews/'))
        .sort()
      const hash = createHash('sha256')
      for (const file of files) hash.update(file).update(readFileSync(resolve(outDir, file)))
      const source = readFileSync(resolve(import.meta.dirname, 'apps/web/sw.template.js'), 'utf8')
      hash.update(source)
      writeFileSync(resolve(outDir, 'sw.js'), source
        .replace('__BUILD_ID__', hash.digest('hex').slice(0, 12))
        .replace('__ASSETS__', JSON.stringify(['./', ...files.map(file => './' + file)])))
    },
  }
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'apps/web'),
  base: './',
  plugins: [react(), tailwind(), {
    name: 'nonameclature-studio-metadata',
    transformIndexHtml: html => html.replace('<!-- site-metadata -->', () => metadataHead(home)),
  }, offlineCache()],
  build: { outDir, emptyOutDir: true, target: 'es2022' },
  server: { fs: { allow: [import.meta.dirname] } },
})
