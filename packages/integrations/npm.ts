import { publicRequest, type ResearchLink } from './research.ts'

type NpmResult = {
  status: 'Public npm package found' | 'No public npm record' | 'Unknown'
  detail: string
  links: ResearchLink[]
}

export function npmPackageFor(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[\s_]+/gu, '-').replace(/[^a-z0-9.-]/g, '')
    .replace(/^[.-]+/, '').slice(0, 214).replace(/[.-]+$/, '')
}

export async function checkNpmPackage(name: string, fetcher = fetch, signal?: AbortSignal): Promise<NpmResult> {
  const slug = npmPackageFor(name)
  const links = slug ? [{ label: 'npm package page', url: `https://www.npmjs.com/package/${slug}` }] : []
  const unknown: NpmResult = { status: 'Unknown', detail: 'npm did not confirm a public package record. Try the npm package page.', links }
  if (!slug) return { ...unknown, detail: 'This spelling needs an ASCII package name for the npm lookup.' }
  try {
    const response = await fetcher(`https://registry.npmjs.org/${slug}`, {
      ...publicRequest(signal), headers: { Accept: 'application/vnd.npm.install-v1+json' },
    })
    if (!response.ok && response.status !== 404) return unknown
    const data = await response.json() as { name?: unknown; versions?: unknown; error?: unknown }
    if (response.status === 404 && typeof data?.error === 'string' && data.error.toLowerCase() === 'not found') {
      return { status: 'No public npm record', detail: `npm returned no public record for the unscoped name ${slug}.`, links }
    }
    if (!response.ok || data?.name !== slug || !data.versions || typeof data.versions !== 'object'
      || Array.isArray(data.versions) || !Object.keys(data.versions).length) return unknown
    return { status: 'Public npm package found', detail: `npm returned published metadata for ${slug}.`, links }
  } catch { return unknown }
}
