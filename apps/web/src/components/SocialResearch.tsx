import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { searchSocialProfiles, socialSearchLinks, type SocialResult } from '../../../../packages/integrations/social.ts'

export function SocialResearch({ name }: { name: string }) {
  const [results, setResults] = useState<SocialResult[]>()
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  async function search() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    const searchResults = await searchSocialProfiles(name, controller.signal)
    if (controller.signal.aborted) return
    setResults(searchResults)
    setBusy(false)
  }

  return <details className="disclosure social-search">
    <summary>Social search</summary>
    <div className="disclosure-content">
      <p>Search public accounts on Bluesky and Mastodon.social using this candidate name.</p>
      <button type="button" className="button secondary align-start" disabled={busy} onClick={() => void search()}>
        {busy ? 'Searching…' : 'Search public profiles'}
      </button>
      <div className="social-results" aria-busy={busy}>
        {results?.map(result => <section key={result.provider}>
          <h4>{result.provider} <span className="research-status">{result.status}</span></h4>
          <p role="status">{result.detail}</p>
          {result.links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
            {link.label} <ArrowUpRight size={14} aria-hidden="true" />
          </a>)}
        </section>)}
      </div>
      <div>
        <h4>Open a platform</h4>
        {socialSearchLinks(name).map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
          {link.label} <ArrowUpRight size={14} aria-hidden="true" />
        </a>)}
      </div>
    </div>
  </details>
}
