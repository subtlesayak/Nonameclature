type ProfileLink = { label: string; url: string }
type SocialProvider = 'Bluesky' | 'Mastodon'
export type SocialResult = {
  provider: SocialProvider
  status: 'Public profiles returned' | 'No public profiles returned' | 'Unavailable'
  detail: string
  links: ProfileLink[]
}

const limit = 6
const mastodonOrigin = 'https://mastodon.social'
const hostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/iu

function blueskyProfile(row: Record<string, unknown>): ProfileLink | undefined {
  if (typeof row.handle !== 'string' || typeof row.did !== 'string' || !row.did.startsWith('did:') ||
    row.handle.length > 253 || !hostname.test(row.handle)) return
  return { label: '@' + row.handle, url: 'https://bsky.app/profile/' + encodeURIComponent(row.handle) }
}

function mastodonProfile(row: Record<string, unknown>): ProfileLink | undefined {
  if (typeof row.acct !== 'string' || typeof row.id !== 'string' || !/^\d+$/u.test(row.id)) return
  const [user, host, extra] = row.acct.split('@')
  if (!/^[a-z0-9_]{1,64}$/iu.test(user) || extra !== undefined || (host !== undefined && !hostname.test(host))) return
  const acct = user + '@' + (host ?? 'mastodon.social')
  const url = host ? mastodonOrigin + '/search?q=' + encodeURIComponent(acct) : mastodonOrigin + '/@' + encodeURIComponent(user)
  return { label: '@' + acct, url }
}

const providers = [
  { label: 'Bluesky', endpoint: 'https://public.api.bsky.app/xrpc/app.bsky.actor.searchActors',
    records: 'actors', profile: blueskyProfile, extra: {}, scope: 'Bluesky’s public account search' },
  { label: 'Mastodon', endpoint: mastodonOrigin + '/api/v2/search',
    records: 'accounts', profile: mastodonProfile, extra: { type: 'accounts' }, scope: 'the mastodon.social account index' },
] as const

export function socialProviderLinks(name: string): Record<SocialProvider, ProfileLink> {
  const query = encodeURIComponent(name)
  return {
    Bluesky: { label: 'Search Bluesky', url: 'https://bsky.app/search?q=' + query },
    Mastodon: { label: 'Search Mastodon.social', url: mastodonOrigin + '/search?q=' + query },
  }
}

export function socialSearchLinks(name: string): ProfileLink[] {
  const query = encodeURIComponent(name)
  const instagramHandle = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9._]/gu, '')
  return [
    ...Object.values(socialProviderLinks(name)),
    { label: 'Search X accounts', url: 'https://x.com/search?q=' + query + '&f=user' },
    { label: 'Search TikTok', url: 'https://www.tiktok.com/search?q=' + query },
    ...(/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/u.test(instagramHandle) && !instagramHandle.includes('..')
      ? [{ label: 'Open suggested Instagram profile', url: 'https://www.instagram.com/' + instagramHandle + '/' }] : []),
  ]
}

async function searchProvider(provider: typeof providers[number], q: string, signal: AbortSignal, fetcher: typeof fetch): Promise<SocialResult> {
  const unavailable: SocialResult = {
    provider: provider.label,
    status: 'Unavailable',
    detail: 'The public search could not be verified. Open the platform search to try there.',
    links: [],
  }
  if (!q) return { ...unavailable, detail: 'Enter a candidate name to search.' }
  try {
    const url = new URL(provider.endpoint)
    url.searchParams.set('q', q)
    url.searchParams.set('limit', String(limit))
    for (const [key, value] of Object.entries(provider.extra)) url.searchParams.set(key, value)
    const response = await fetcher(url, { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store' })
    if (!response.ok) return unavailable
    const json: unknown = await response.json()
    if (!json || typeof json !== 'object' || !(provider.records in json)) return unavailable
    const rows: unknown = (json as Record<string, unknown>)[provider.records]
    if (!Array.isArray(rows)) return unavailable
    const profiles = rows.slice(0, limit).flatMap(row => {
      const result = row && typeof row === 'object' ? provider.profile(row as Record<string, unknown>) : undefined
      return result ? [result] : []
    })
    const links = [...new Map(profiles.map(profile => [profile.url, profile])).values()]
    if (rows.length && !links.length) return unavailable
    return {
      provider: provider.label,
      status: links.length ? 'Public profiles returned' : 'No public profiles returned',
      detail: links.length
        ? `Showing ${links.length} ${links.length === 1 ? 'profile' : 'profiles'} from ${provider.scope}.`
        : `No profiles were returned by ${provider.scope}. Account availability is unverified.`,
      links,
    }
  } catch {
    return unavailable
  }
}

export function socialSearchQuery(name: string) {
  return name.normalize('NFC').trim().slice(0, 120)
}

export function searchSocialProfiles(name: string, signal: AbortSignal, fetcher = fetch) {
  const q = socialSearchQuery(name)
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)])
  return Promise.all(providers.map(provider => searchProvider(provider, q, deadline, fetcher)))
}
