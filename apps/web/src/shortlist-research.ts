import {
  checkComDomain, checkGitHubProfile, comDomainFor, githubProfileFor,
  githubRepositoryFor, researchLinks, searchGitHub, type ResearchLink,
} from '../../../packages/integrations/research.ts'
import { checkNpmPackage, npmPackageFor } from '../../../packages/integrations/npm.ts'
import { searchSocialProfiles, socialProviderLinks, socialSearchQuery } from '../../../packages/integrations/social.ts'

export type ResearchEvidence = { provider: string; status: string; detail: string; links: ResearchLink[] }

type ResearchSource = {
  label: string
  query: (name: string) => string
  check: (name: string, signal: AbortSignal) => Promise<ResearchEvidence[]>
}

export const shortlistSources = {
  domain: {
    label: '.com registry',
    query: comDomainFor,
    check: async (name, signal) => [{
      provider: 'Verisign', ...await checkComDomain(name, fetch, signal), links: researchLinks(name).domain.links.slice(0, 1),
    }],
  },
  npm: {
    label: 'npm registry',
    query: npmPackageFor,
    check: async (name, signal) => [{ provider: 'npm', ...await checkNpmPackage(name, fetch, signal) }],
  },
  repository: {
    label: 'GitHub repositories',
    query: githubRepositoryFor,
    check: async (name, signal) => [{ provider: 'GitHub', ...await searchGitHub(name, fetch, signal) }],
  },
  github: {
    label: 'GitHub profiles',
    query: githubProfileFor,
    check: async (name, signal) => [{
      provider: 'GitHub', ...await checkGitHubProfile(name, fetch, signal), links: researchLinks(name).username.links.slice(0, 1),
    }],
  },
  social: {
    label: 'Bluesky and Mastodon',
    query: socialSearchQuery,
    check: async (name, signal) => {
      const links = socialProviderLinks(name)
      return (await searchSocialProfiles(name, signal)).map(result => ({
        ...result, links: [...result.links, links[result.provider]],
      }))
    },
  },
} satisfies Record<string, ResearchSource>

export type ShortlistSource = keyof typeof shortlistSources
export const shortlistSourceIds = Object.keys(shortlistSources) as ShortlistSource[]
