export type DiscoveryStatus = 'Unverified' | 'Unknown' | 'Exact matches' | 'No exact matches'
export type DiscoveryResult = { status: DiscoveryStatus; detail: string; links: { label: string; url: string }[] }

function linksFor(name: string) {
  const handle = handleFor(name)
  const query = encodeURIComponent(name)
  return {
    domain: handle ? [
      { label: `${handle}.com · ICANN Lookup`, url: `https://lookup.icann.org/en/lookup?name=${handle}.com` },
      { label: `${handle}.org · ICANN Lookup`, url: `https://lookup.icann.org/en/lookup?name=${handle}.org` },
    ] : [{ label: 'ICANN Lookup', url: 'https://lookup.icann.org/en' }],
    github: [{ label: 'GitHub repository search', url: `https://github.com/search?q=${encodeURIComponent(`${name} in:name`)}&type=repositories` }],
    username: handle ? [
      { label: 'GitHub profile', url: `https://github.com/${handle}` },
      { label: 'Instagram profile', url: `https://www.instagram.com/${handle}/` },
      { label: 'Bluesky profile', url: `https://bsky.app/profile/${handle}.bsky.social` },
    ] : [],
    trademark: [
      { label: 'USPTO Trademark Search', url: 'https://tmsearch.uspto.gov/' },
      { label: 'WIPO Global Brand Database', url: 'https://branddb.wipo.int/' },
      { label: 'EUIPO TMview', url: 'https://www.tmdn.org/tmview/' },
      { label: `Web search for “${name}” trademarks`, url: `https://www.google.com/search?q=${query}+trademark` },
    ],
  }
}

export function researchLinks(name: string): Record<'domain' | 'github' | 'username' | 'trademark', DiscoveryResult> {
  const links = linksFor(name)
  return {
    domain: { status: 'Unverified', detail: 'Check registration records for suggested domains.', links: links.domain },
    github: { status: 'Unverified', detail: 'Run an optional search of public repositories.', links: links.github },
    username: { status: 'Unverified', detail: 'Check the GitHub handle or open other public profile URLs.', links: links.username },
    trademark: { status: 'Unverified', detail: 'Search official registers using the candidate name.', links: links.trademark },
  }
}

export async function searchGitHub(name: string, fetcher = fetch): Promise<DiscoveryResult> {
  const value = name.replace(/[^\p{L}\p{M}\p{N}-]/gu, '').slice(0, 60)
  const fallback = researchLinks(name).github
  if (!value) return { ...fallback, status: 'Unknown', detail: 'GitHub search needs a name made of letters, digits, or hyphens.' }
  try {
    const url = new URL('https://api.github.com/search/repositories')
    url.search = new URLSearchParams({ q: `${value} in:name`, per_page: '50' }).toString()
    const response = await fetcher(url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error('GitHub search failed.')
    const data = await response.json() as { items: { name: string; full_name: string; html_url: string }[]; incomplete_results: boolean; total_count: number }
    const matches = data.items.filter(item => item.name.toLowerCase() === name.toLowerCase() && item.html_url.startsWith('https://github.com/'))
    if (matches.length) return {
      status: 'Exact matches', detail: `Found ${matches.length} exact public repository ${matches.length === 1 ? 'name' : 'names'} in the returned results.`,
      links: [...matches.slice(0, 8).map(item => ({ label: item.full_name, url: item.html_url })), ...fallback.links],
    }
    if (data.incomplete_results || data.total_count > data.items.length) return {
      ...fallback, status: 'Unknown', detail: 'GitHub returned a partial result set. Open the full search to continue.',
    }
    return { ...fallback, status: 'No exact matches', detail: 'The public search returned no exact names. GitHub can reuse names across owners.' }
  } catch {
    return { ...fallback, status: 'Unknown', detail: 'GitHub search was unavailable. Open the search link to try directly.' }
  }
}

export type DomainStatus = 'Registered' | 'No registration record' | 'Unknown'
export type PublicProfileStatus = 'Public profile found' | 'No public profile found' | 'Unknown'
function handleFor(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 63)
}
export async function checkComDomain(name: string, fetcher = fetch): Promise<{ status: DomainStatus; detail: string }> {
  const handle = handleFor(name)
  const unknown = { status: 'Unknown', detail: 'The .com registry could not be reached. Try the ICANN lookup link.' } as const
  if (!handle) return { status: 'Unknown', detail: 'No ASCII .com suggestion could be generated for this name.' }
  try {
    const response = await fetcher(`https://rdap.verisign.com/com/v1/domain/${handle}.com`, { signal: AbortSignal.timeout(8000) })
    if (response.status === 404) return { status: 'No registration record', detail: `The .com registry returned no record for ${handle}.com. This does not verify that it can be registered.` }
    if (!response.ok) return unknown
    const data = await response.json() as { objectClassName?: string; ldhName?: string }
    if (data.objectClassName !== 'domain' || data.ldhName?.toLowerCase() !== handle + '.com') return unknown
    return { status: 'Registered', detail: `The .com registry returned a registration for ${handle}.com.` }
  } catch { return unknown }
}

export async function checkGitHubProfile(name: string, fetcher = fetch): Promise<{ status: PublicProfileStatus; detail: string }> {
  const handle = handleFor(name)
  const unknown = { status: 'Unknown', detail: 'GitHub profile lookup was unavailable. Try opening the profile link.' } as const
  if (!/^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(handle)) {
    return { status: 'Unknown', detail: 'The suggested handle does not meet GitHub username rules.' }
  }
  try {
    const response = await fetcher(`https://api.github.com/users/${handle}`, { signal: AbortSignal.timeout(8000) })
    if (response.status === 404) return { status: 'No public profile found', detail: `GitHub returned no public profile for @${handle}. The handle may be reserved or otherwise unavailable.` }
    if (!response.ok) return unknown
    const data = await response.json() as { login?: string }
    if (data.login?.toLowerCase() !== handle) return unknown
    return { status: 'Public profile found', detail: `GitHub returned a public profile for @${handle}.` }
  } catch { return unknown }
}
