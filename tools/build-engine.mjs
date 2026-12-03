import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const engine = join(root, 'packages', 'engine')
const output = join(engine, 'dist')

rmSync(output, { recursive: true, force: true })
execFileSync(process.execPath, [
  join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--project', join(engine, 'tsconfig.json'),
], { stdio: 'inherit' })

for (const file of ['package.json', 'README.md', 'THIRD_PARTY_NOTICES.md']) {
  copyFileSync(join(engine, file), join(output, file))
}
copyFileSync(join(root, 'LICENSE'), join(output, 'LICENSE'))
cpSync(join(engine, 'examples'), join(output, 'examples'), { recursive: true })

const notices = [
  ['docs/MARKOV-LICENSE.txt', 'markov-namegen-lib.txt'],
  ['docs/FAKER-LICENSE.txt', 'faker.txt'],
  ['docs/UNICODE-LICENSE.txt', 'unicode.txt'],
  ['apps/web/public/lexical-packs/oewn/2025.1/LICENSE.md', 'open-english-wordnet.md'],
  ['apps/web/public/lexical-packs/oewn/2025.1/WNDB_License.txt', 'princeton-wordnet.txt'],
  ['apps/web/public/lexical-packs/wold/4.2.1/LICENSE.txt', 'world-loanword-vocabulary.txt'],
  ['apps/web/public/lexical-packs/wold/4.2.1/ATTRIBUTION.txt', 'world-loanword-attribution.txt'],
]
const licenses = join(output, 'licenses')
mkdirSync(licenses)
for (const [source, filename] of notices) copyFileSync(join(root, source), join(licenses, filename))
