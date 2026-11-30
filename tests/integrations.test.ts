import { expect, it, vi } from 'vitest'
import { defaultSettings } from '../packages/core/index.ts'
import { suggestNames, providers } from '../packages/integrations/ai.ts'
import { checkComDomain, checkGitHubProfile, researchLinks, searchGitHub } from '../packages/integrations/research.ts'
import { searchSocialProfiles } from '../packages/integrations/social.ts'

it('preserves the difference between matches, partial results, and an unavailable GitHub search', async () => {
  const mock = vi.fn<typeof fetch>()
  mock.mockResolvedValueOnce(Response.json({
    items: [{ name: 'Lensor', full_name: 'example/Lensor', html_url: 'https://github.com/example/Lensor' }],
    incomplete_results: false, total_count: 1,
  }))
  expect((await searchGitHub('Lensor', mock)).status).toBe('Exact matches')
  mock.mockResolvedValueOnce(Response.json({ items: [], incomplete_results: true, total_count: 70 }))
  expect((await searchGitHub('Lensor', mock)).status).toBe('Unknown')
  mock.mockResolvedValueOnce(new Response('Rate limit', { status: 403 }))
  expect((await searchGitHub('Lensor', mock)).status).toBe('Unknown')
  expect(researchLinks('Lensor').trademark.status).toBe('Unverified')
})

it('does not label absent registry records or profiles as available', async () => {
  const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 404 }))
  expect((await checkComDomain('Lensor', fetcher)).status).toBe('No registration record')
  expect((await checkGitHubProfile('Lensor', fetcher)).status).toBe('No public profile found')
  expect((await checkComDomain('മഴ', fetcher)).status).toBe('Unknown')
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('checks response type and exact match for domain and profile lookup', async () => {
  const fetcher = vi.fn<typeof fetch>()
  fetcher.mockResolvedValueOnce(Response.json({ objectClassName: 'domain', ldhName: 'LENSOR.COM' }))
  fetcher.mockResolvedValueOnce(Response.json({ login: 'unrelated' }))
  expect((await checkComDomain('Lensor', fetcher)).status).toBe('Registered')
  expect((await checkGitHubProfile('Lensor', fetcher)).status).toBe('Unknown')
})

it('distinguishes public social results, empty search indexes, and malformed responses', async () => {
  const mock = vi.fn<typeof fetch>()
  mock.mockResolvedValueOnce(Response.json({ actors: [
    { handle: 'trace.bsky.social', did: 'did:plc:example' },
    { handle: 'https://untrusted.example/profile', did: 'did:plc:invalid' },
  ] }))
  mock.mockResolvedValueOnce(Response.json({ accounts: [] }))
  const result = await searchSocialProfiles('Trace & Lens', new AbortController().signal, mock)
  expect(result[0]).toMatchObject({ status: 'Public profiles returned', links: [
    { label: '@trace.bsky.social', url: 'https://bsky.app/profile/trace.bsky.social' },
  ] })
  expect(result[1]).toMatchObject({ status: 'No public profiles returned', links: [] })
  for (const [url, options] of mock.mock.calls) {
    expect(new URL(String(url)).searchParams.get('q')).toBe('Trace & Lens')
    expect(options).toMatchObject({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
  }
  mock.mockResolvedValueOnce(Response.json({ actors: [{ invalid: true }] }))
  mock.mockResolvedValueOnce(Response.json({ accounts: [
    { acct: 'optica', id: '101' }, { acct: 'lens@other.social', id: '102', url: 'https://untrusted.example' },
  ] }))
  const retry = await searchSocialProfiles('Lens', new AbortController().signal, mock)
  expect(retry[0].status).toBe('Unavailable')
  expect(retry[1].links).toEqual([
    { label: '@optica@mastodon.social', url: 'https://mastodon.social/@optica' },
    { label: '@lens@other.social', url: 'https://mastodon.social/search?q=lens%40other.social' },
  ])
})

it('supports compatible, Gemini, and local providers without sending corpus data', async () => {
  const fetcher = vi.fn<typeof fetch>()
  fetcher.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '{"names":["Lensor","Camerade"]}' } }] }))
  fetcher.mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: '{"names":["Lumira"]}' }] } }] }))
  fetcher.mockResolvedValueOnce(Response.json({ message: { content: '{"names":["Noravo"]}' } }))
  const signal = new AbortController().signal
  const settings = { ...defaultSettings, brief: 'A camera app' }
  expect(await suggestNames({ provider: 'openai', ...providers.openai, key: 'mock-only' }, settings, signal, fetcher)).toEqual(['Lensor', 'Camerade'])
  expect(await suggestNames({ provider: 'gemini', ...providers.gemini, key: 'mock-only' }, settings, signal, fetcher)).toEqual(['Lumira'])
  expect(await suggestNames({ provider: 'ollama', ...providers.ollama, key: '' }, settings, signal, fetcher)).toEqual(['Noravo'])
  expect(fetcher.mock.calls[0][1]?.redirect).toBe('error')
  expect(String(fetcher.mock.calls[0][1]?.body)).not.toContain('datasets')
  await expect(suggestNames({ provider: 'compatible', endpoint: 'http://example.com', model: 'm', key: 'mock-only' }, settings, signal, fetcher)).rejects.toThrow(/HTTPS/)
  expect(fetcher).toHaveBeenCalledTimes(3)
})
