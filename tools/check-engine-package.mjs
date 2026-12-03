import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const staged = join(root, 'packages', 'engine', 'dist')
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
const npm = process.env.npm_execpath
if (!npm) throw new Error('Run npm run test:engine-package to check the packed engine.')

const scratch = mkdtempSync(join(tmpdir(), 'nonameclature-engine-'))
const run = args => execFileSync(process.execPath, args, { cwd: scratch, encoding: 'utf8' })
const npmArgs = [npm, '--cache', join(scratch, 'npm-cache'), '--offline', '--ignore-scripts']

try {
  const [packed] = JSON.parse(run([
    ...npmArgs, 'pack', staged, '--json', '--pack-destination', scratch,
  ]))
  const paths = new Set(packed.files.map(file => file.path))
  for (const file of [
    'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
    'licenses/markov-namegen-lib.txt', 'licenses/faker.txt', 'licenses/open-english-wordnet.md',
    'licenses/princeton-wordnet.txt', 'licenses/world-loanword-vocabulary.txt', 'licenses/world-loanword-attribution.txt',
    'licenses/unicode.txt',
  ]) assert.ok(paths.has(file), `Missing packed file: ${file}`)
  assert.ok([...paths].every(path => /^(?:esm\/.*\.(?:js|d\.ts)|examples\/.*\.mjs|licenses\/[^/]+|LICENSE|README\.md|THIRD_PARTY_NOTICES\.md|package\.json)$/u.test(path)),
    'The tarball includes files outside the engine, examples, and licenses.')

  writeFileSync(join(scratch, 'package.json'), JSON.stringify({ private: true, type: 'module' }))
  run([...npmArgs, 'install', '--no-audit', '--no-fund', '--no-package-lock', join(scratch, packed.filename)])

  const packageDir = join(scratch, 'node_modules', packed.name)
  const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'))
  assert.deepEqual(manifest.dependencies ?? {}, {})
  assert.deepEqual(Object.keys(manifest.exports), ['.', './datasets', './lexical'])
  for (const entry of Object.values(manifest.exports)) {
    assert.ok(paths.has(entry.types.slice(2)), `Missing declarations for ${entry.import}`)
    assert.ok(paths.has(entry.import.slice(2)), `Missing JavaScript for ${entry.import}`)
  }

  copyFileSync(join(root, 'tools', 'fixtures', 'engine-consumer.mts'), join(scratch, 'consumer.mts'))
  writeFileSync(join(scratch, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      strict: true, types: [], module: 'NodeNext', moduleResolution: 'NodeNext',
      target: 'ES2022', lib: ['ES2023', 'ES2022.Intl'], outDir: 'build',
    },
    files: ['consumer.mts'],
  }))
  run([tsc, '--project', 'tsconfig.json'])
  run([tsc, '--project', 'tsconfig.json', '--noEmit', '--module', 'ESNext', '--moduleResolution', 'Bundler'])
  run(['build/consumer.mjs'])
  run(['--input-type=commonjs', '--eval', `
    const assert = require('node:assert/strict')
    import(${JSON.stringify(manifest.name)}).then(engine => {
      assert.equal(typeof engine.generate, 'function')
    })
  `])

  for (const example of ['generate.mjs', 'custom-corpus.mjs']) {
    const script = join(packageDir, 'examples', example)
    const results = JSON.parse(run([script]))
    assert.ok(results.length > 0, `No results from ${example}`)
    assert.deepEqual(JSON.parse(run([script])), results)
  }
  console.log(`Verified ${packed.filename} in a fresh consumer project using Node ${process.version}.`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
