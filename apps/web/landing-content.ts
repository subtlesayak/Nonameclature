import { studioStarters, type StarterId } from './src/studio-starters.ts'

export const publicSite = new URL('https://subtlesayak.github.io/Nonameclature/')

type Metadata = { title: string; description: string; slug: string; image: string }
type Guide = Metadata & { steps: [string, string, string]; related: [StarterId, StarterId] }

export const home: Metadata = {
  title: 'Nonameclature | Naming studio',
  description: 'Generate and shortlist names for brands, projects, usernames, and fictional worlds in a local-first naming studio.',
  slug: '', image: 'studio',
}

export const directory: Metadata = {
  title: 'Name Generators',
  description: 'Find a generator for people, places, brands, projects, usernames, or stories. Explore family-inspired names, recorded meanings, and wordplay.',
  slug: 'generators', image: 'generators',
}

const guides: Record<StarterId, Pick<Guide, 'description' | 'steps' | 'related'>> = {
  'brand-name-generator': {
    description: 'Brainstorm brand names from what you make, words your audience should remember, and the tone you want to convey.',
    steps: ['Add a short description or a few words that capture the brand. A repair workshop could start with stitch, mend, and reuse.',
      'Generate a batch with Hybrid to try a mix of approaches. Use Portmanteau if you want recognizable pieces of your source words.',
      'Save the strongest candidates. Open a name’s details to inspect it and follow links to check domains and social profiles.'],
    related: ['wordplay-lab', 'meaningful-name-generator'],
  },
  'project-name-generator': {
    description: 'Find a name for an app, open-source repository, tool, or side project using a short brief and a few ideas about what it does.',
    steps: ['Describe what the project helps someone do. For a camera sync tool, try camera, optics, and sync as inspiration.',
      'Start with Hybrid and try Clean & direct for a straightforward name. Try Wordplay when a more oblique association fits.',
      'Save a shortlist and read the names aloud. Check the repository or package registry where you plan to publish.'],
    related: ['brand-name-generator', 'wordplay-lab'],
  },
  'username-generator': {
    description: 'Blend words tied to your interests into username ideas for social profiles, games, or a creative account.',
    steps: ['Pick a few words people could associate with you, such as tide, trail, and journal.',
      'Generate with Portmanteau to blend those words. Use the length controls to narrow the batch for a platform’s handle limits.',
      'Open a candidate to find social search links. Check the platform directly before choosing a handle.'],
    related: ['markov-name-generator', 'wordplay-lab'],
  },
  'fantasy-name-generator': {
    description: 'Explore names for fictional realms, places, and characters using story themes, spelling patterns, or a set of names you already like.',
    steps: ['Add words that fit the setting, such as lantern, tidal, and archive.',
      'Use Hybrid to explore several styles. Switch to Markov if a training list should shape the spellings across your world.',
      'Use Name DNA when you have example names that already belong in the same setting.'],
    related: ['markov-name-generator', 'name-dna'],
  },
  'person-name-generator': {
    description: 'Invent given names for a person or character from name lists and examples. Choose a spelling style or explore documented meanings.',
    steps: ['Open Studio with Person selected. The default mix uses Indian, American, and Spanish given names.',
      'Use Markov and choose a list in Corpora to guide the spelling. Or switch to Name DNA and add two or more names in the style you want.',
      'Use Family Tree to build from relatives’ names or Meaning Discovery to find words with documented meanings.'],
    related: ['family-name-generator', 'name-dna'],
  },
  'place-name-generator': {
    description: 'Invent names for towns, islands, rivers, and fictional regions from place-name patterns or the words that describe the setting.',
    steps: ['Open Studio with Place selected. The default mix draws on cities, islands, and rivers.',
      'Use Markov to learn spellings from those lists. Open Corpora to narrow the mix to a region or import a list you already use.',
      'Switch to Wordplay with cues such as harbor, fog, and lantern for names that evoke the setting.'],
    related: ['fantasy-name-generator', 'wordplay-lab'],
  },
  'markov-name-generator': {
    description: 'Invent names that follow spelling patterns from your inspiration words and selected training lists. Mix built-in corpora or bring your own list.',
    steps: ['Open Corpora to select a preset or import your own list. Use in Markov starts with one training list.',
      'Add inspiration words or existing names if you want the spellings to echo those examples.',
      'Generate a batch. In Advanced controls, reuse a locked seed to reproduce a batch with the same settings and lists.'],
    related: ['fantasy-name-generator', 'name-dna'],
  },
  'family-name-generator': {
    description: 'Combine recognizable pieces of family members’ names into new names. The source names stay in your browser.',
    steps: ['Enter relatives’ names, separated by commas or one per line.',
      'Generate names to see new spellings that carry pieces of the family names.',
      'Open a result to see the source pieces it used, then save any candidates you want to revisit.'],
    related: ['name-dna', 'meaningful-name-generator'],
  },
  'name-dna': {
    description: 'Invent names in the style of two or more examples. Use shared spelling and sound patterns to build a consistent shortlist.',
    steps: ['Add at least two names that share the style you like, such as Milo, Nico, and Luca.',
      'Pick a style match and add any names you want to avoid. Generate a batch and open a result to see its style fit.',
      'Save both lists and the style setting as a naming profile to reuse in the same browser.'],
    related: ['markov-name-generator', 'family-name-generator'],
  },
  'meaningful-name-generator': {
    description: 'Discover existing words with documented meanings. Search by theme or explore an unexpected word with a gloss and source.',
    steps: ['Enter a theme such as light or shelter, or choose Surprise me.',
      'Choose a language and script in Meaning Discovery. Corpora shows which language data is available to download for offline use.',
      'Open a result to read the documented meaning and its source.'],
    related: ['wordplay-lab', 'family-name-generator'],
  },
  'wordplay-lab': {
    description: 'Explore portmanteaus, rhymes, sound-alikes, and other wordplay from the words in your naming brief.',
    steps: ['Add words you want to play with, such as stitch, mend, and repair.',
      'Choose a technique or compare several in one batch. Install the CMU Pronouncing Dictionary in Corpora for rhymes and sound-alikes.',
      'Open a result to see how it was made. Save candidates you want in your shortlist.'],
    related: ['brand-name-generator', 'meaningful-name-generator'],
  },
}

export const guidePages = Object.entries(guides).map(([slug, guide]): Guide => ({
  ...guide, slug, title: studioStarters[slug as StarterId].label, image: slug,
}))

export const indexablePages = [home, directory, ...guidePages]

export function canonical(page: Metadata) {
  return new URL(page.slug && page.slug + '/', publicSite).href
}
