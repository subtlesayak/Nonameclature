import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { BookOpen, ChevronDown, Circle, Command, FlaskConical, Sparkles, Square } from 'lucide-react'
import { analyzeNameDna, defaultSettings, familyMembersLimit, familyNamesLimit, methods, namingModes, type Dataset, type Mode, type NameDnaInput, type Result, type Settings, type WordplayMode } from '../../../packages/core/index.ts'
import { activeDatasets, datasets } from '../../../packages/datasets/index.ts'
import { corpusSelectionChanged, generationDraftKey, nextSeed, type Batch, type HistoryEntry, type ResultView } from './batches.ts'
import { Advanced } from './components/Advanced.tsx'
import { Corpus } from './components/Corpus.tsx'
import { ExampleBriefs } from './components/ExampleBriefs.tsx'
import { History } from './components/History.tsx'
import { MeaningDiscovery } from './components/MeaningDiscovery.tsx'
import { NameDna } from './components/NameDna.tsx'
import { NameDetails } from './components/NameDetails.tsx'
import { AIDialog, CollectionDialog, ShareDialog } from './components/OptionsDialogs.tsx'
import { methodPack, PackSuggestion } from './components/PackSuggestion.tsx'
import { PresetPicker, QuickPresets, type PresetMethod } from './components/PresetPicker.tsx'
import { Results, Saved, SharedNames } from './components/Results.tsx'
import { WordplayLab } from './components/WordplayLab.tsx'
import { WorkspaceBackup } from './components/WorkspaceBackup.tsx'
import { exportResults, readNamesShare, readShare } from './sharing.ts'
import { hasStorageFailure, inCollection, initializeWorkspace, restoreWorkspace, storageWarning, useStudio, type NameDnaDraft, type Workspace } from './store.ts'
import { readStudioStarter } from './studio-starters.ts'
import { useGeneration } from './useGeneration.ts'
import { nameOrigin, type StudioResult } from './name-genealogy.ts'

const Help = lazy(async () => ({ default: (await import('./components/Help.tsx')).Help }))

const isAdditionalMode = (mode: Mode) => mode === 'Person' || mode === 'Place'
const primaryModes = namingModes.filter(mode => !isAdditionalMode(mode))
const additionalModes = namingModes.filter(isAdditionalMode)
const methodNames = {
  hybrid: 'Hybrid', markov: 'Markov', blend: 'Portmanteau', phonetic: 'Phonetic',
  syllable: 'Syllable', roots: 'Linguistic roots', wordplay: 'Wordplay', meaning: 'Meaning Discovery', dna: 'Name DNA', family: 'Family Tree',
}
const tones: Settings['tone'][] = ['Clever & playful', 'Clean & direct', 'Elegant & warm', 'Bold & unusual']
const methodHelp: Record<Settings['method'], string> = {
  hybrid: 'Start here for a varied batch. Hybrid tries several approaches using your brief and inspiration words.',
  markov: 'Learns spelling patterns from your inspiration words and selected training lists, then invents names in a similar style.',
  blend: 'Blends recognizable pieces of words, like smoke and fog becoming smog.',
  phonetic: 'Invents names from sound patterns shaped by your choice of tone.',
  syllable: 'Rearranges syllables from your inspiration words and training lists.',
  roots: 'Suggests names using word roots and vocabulary related to your theme.',
  wordplay: 'Turns themes in your brief or inspiration words into associations and playful names.',
  meaning: 'Finds existing words with documented meanings. Enter a theme or choose Surprise me.',
  dna: 'Give it two or more names you like to invent names with a similar style.',
  family: 'Enter relatives’ names to keep recognizable pieces of them in a new name.',
}
type MethodSuggestion = { method: Settings['method']; detail: string }
const methodSuggestions: Record<Mode, [MethodSuggestion, MethodSuggestion]> = {
  Brand: [
    { method: 'wordplay', detail: 'Build an association with what the brand does.' },
    { method: 'blend', detail: 'Combine recognizable pieces of two source words.' },
  ],
  Project: [
    { method: 'blend', detail: 'Combine words that describe the project.' },
    { method: 'wordplay', detail: 'Explore associations beyond the words in the brief.' },
  ],
  Username: [
    { method: 'blend', detail: 'Combine cues about your interests into a handle.' },
    { method: 'markov', detail: 'Invent a spelling using words or handles you like.' },
  ],
  Fantasy: [
    { method: 'markov', detail: 'Give a fictional world a consistent spelling style.' },
    { method: 'dna', detail: 'Match the style of names already in your world.' },
  ],
  Person: [
    { method: 'markov', detail: 'Start from a given-name list in Corpora or enter names as inspiration.' },
    { method: 'dna', detail: 'Match the style of two or more given names.' },
  ],
  Place: [
    { method: 'markov', detail: 'Start from a city, island, or river list in Corpora.' },
    { method: 'wordplay', detail: 'Use words tied to a place’s landscape or history.' },
  ],
}
const tabs = [
  { key: 'studio', label: 'Studio' }, { key: 'wordplay', label: 'Wordplay Lab' },
  { key: 'saved', label: 'Saved names' }, { key: 'corpora', label: 'Corpora' },
] as const
const mastheads = {
  studio: { title: <>A name worth <em>keeping.</em></>, description: 'Explore names for brands, projects, usernames, and worlds.' },
  wordplay: { title: 'Wordplay Lab', description: 'Blend words and explore hidden meanings, rhymes, and sound-alikes.' },
  saved: { title: 'Saved names', description: 'Keep your favorites and group them by project.' },
  corpora: { title: 'Corpora', description: 'Choose the words and languages that shape your names.' },
  help: { title: 'How to use Nonameclature', description: 'Generate names, train on your own words, and share a shortlist.' },
}
type View = typeof tabs[number]['key']
type StudioPath = 'presets' | 'brief'
type Overlay = 'collection' | 'ai' | 'history' | 'workspace' | 'presets' | null
const helpHref = '?view=help'
const isHelpLocation = () => new URLSearchParams(window.location.search).get('view') === 'help'
const isShareHash = (hash: string) => hash.startsWith('#config=') || hash.startsWith('#names=')
const privateMethod = (method: Settings['method']) => method === 'family' || method === 'dna'
const sidebarKeys = { path: 'nonameclature:studio-path', customize: 'nonameclature:studio-customize' }

function sidebarPreference(key: string, value?: string) {
  try {
    if (value !== undefined) sessionStorage.setItem(key, value)
    return sessionStorage.getItem(key)
  } catch { return null }
}

function samePresetLists(first: readonly string[], second: readonly string[]) {
  return first.length === second.length && first.every(id => second.includes(id))
}

function dnaInput(draft: NameDnaDraft, favorites: readonly Result[]): NameDnaInput {
  return { examples: draft.examples, avoid: draft.avoid, adherence: draft.adherence,
    favorites: draft.learn ? favorites.slice(-24).reverse().map(item => item.name) : undefined }
}

function clearShareHash() {
  const url = new URL(window.location.href)
  if (isShareHash(url.hash)) {
    url.hash = ''
    window.history.replaceState(null, '', url)
  }
}

export function App() {
  const studio = useStudio()
  const generator = useGeneration()
  const [tab, setTab] = useState<View>('studio')
  const [helpOpen, setHelpOpen] = useState(isHelpLocation)
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [studioPath, setStudioPath] = useState<StudioPath>(() => sidebarPreference(sidebarKeys.path) === 'brief' ? 'brief' : 'presets')
  const [customizing, setCustomizing] = useState(() => sidebarPreference(sidebarKeys.customize) === 'open')
  const [selectedPresets, setSelectedPresets] = useState<string[]>([])
  const [presetMethod, setPresetMethod] = useState<PresetMethod>('markov')
  const [presetParts, setPresetParts] = useState<Settings['markovParts']>()
  const [sharing, setSharing] = useState<{ batch: Pick<Batch, 'settings' | 'weights' | 'results'>; kind: 'configuration' | 'names' }>()
  const [details, setDetails] = useState<StudioResult | null>(null)
  const [sharedNames, setSharedNames] = useState<string[]>()
  const [sharedConfiguration, setSharedConfiguration] = useState<ReturnType<typeof readShare>>()
  const [starter, setStarter] = useState(() => readStudioStarter(window.location.search))
  const [historical, setHistorical] = useState<HistoryEntry>()
  const [wordplayMode, setWordplayMode] = useState<WordplayMode>('all')
  const [currentCollection, setCurrentCollection] = useState('favorites')
  const [online, setOnline] = useState(navigator.onLine)
  const [status, setStatusEvent] = useState({ text: '', count: 0, toast: false })
  const [storageError, setStorageError] = useState(false)
  const [ready, setReady] = useState(false)
  const [selectionSaving, setSelectionSaving] = useState(false)
  const [offlineReady, setOfflineReady] = useState(!!navigator.serviceWorker?.controller)
  const [updateReady, setUpdateReady] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const selectionFocus = useRef<HTMLElement | null>(null)
  const initialRun = useRef(false)
  const lastCompletedSeed = useRef<string | undefined>(undefined)
  const activeController = useRef(navigator.serviceWorker?.controller)
  const current = studio.collections.find(collection => collection.id === currentCollection) ?? studio.collections[0]
  const masthead = mastheads[helpOpen ? 'help' : tab]
  const resultView: ResultView = tab === 'wordplay' ? 'wordplay' : sharedConfiguration ? 'shared' : 'studio'
  const variation = generator.variation?.view === resultView ? generator.variation.batch : undefined
  const pastBatch = resultView !== 'shared' && historical && !!historical.wordplayMode === (resultView === 'wordplay') ? historical : undefined
  const liveBatch = generator.batches[resultView]
  const presetBatch = liveBatch?.presetRun ? liveBatch.batch : undefined
  const presetIds = presetBatch ? Object.keys(presetBatch.weights) : []
  const shown = variation ?? pastBatch ?? liveBatch?.batch
  const presetSelectionPending = resultView === 'studio' && studioPath === 'presets' && !!shown
    && !pastBatch && !variation && selectedPresets.length > 0
    && (presetMethod !== presetBatch?.settings.method || (presetMethod === 'markov' && presetParts !== presetBatch.settings.markovParts)
      || !samePresetLists(selectedPresets, presetIds))
  const busyHere = generator.runningView === resultView
  const selectionDisabled = !ready || selectionSaving
  const generationDisabled = selectionDisabled || generator.busy
  const presetDisabled = selectionDisabled || (generator.busy && !generator.automatic)
  const familyMethod = studio.settings.method === 'family'
  const [firstSuggestion, nextSuggestion] = methodSuggestions[studio.settings.mode] ?? methodSuggestions.Project
  const suggestedMethod = studio.settings.method === firstSuggestion.method ? nextSuggestion : firstSuggestion
  const dnaMethod = studio.settings.method === 'dna'
  const currentDna = useMemo(() => dnaMethod ? dnaInput(studio.nameDna, studio.collections[0].items) : undefined,
    [dnaMethod, studio.nameDna, studio.collections])
  const dnaAnalysis = useMemo(() => currentDna && analyzeNameDna(currentDna), [currentDna])
  const needsDnaExamples = dnaMethod && !dnaAnalysis?.usable
  const statusText = helpOpen ? '' : status.text
  const previousBatch = liveBatch && !presetBatch && !pastBatch && !variation && resultView !== 'shared' && (
    liveBatch.draftKey !== generationDraftKey({
      settings: studio.settings, semanticRanking: studio.semanticRanking, nameDna: currentDna,
      familyNames: studio.familyNames, wordplayMode: resultView === 'wordplay' ? wordplayMode : undefined,
    })
    || corpusSelectionChanged(liveBatch.batch, activeDatasets(studio.weights, studio.customCorpora))
  )
  const joinSuggestion = shown?.settings.method === 'markov' && shown.settings.mix === 'join'
    && (shown.results.length < shown.settings.count || shown.settings.words.trim() && shown.results.some(item => !item.sources.length))
    ? 'For more joined names, increase Maximum length, include fewer corpora, or try Weighted.' : undefined
  const syllableSuggestion = shown?.settings.method === 'markov' && shown.settings.syllables > 0 && !shown.results.length
    ? 'Syllable counts may be unavailable for this mix. Set Syllables to 0 to include names without a count.' : undefined

  function setStatus(text: string, toast = true) {
    setStatusEvent(previous => ({ text, count: previous.count + 1, toast }))
  }
  function announceBatch(batch: Batch, toast = true) {
    setStatus(`${batch.results.length} names found.`, toast)
  }
  function focusResults() {
    requestAnimationFrame(() => document.getElementById('results-title')?.focus())
  }
  function customize(open: boolean) {
    setCustomizing(open)
    sidebarPreference(sidebarKeys.customize, open ? 'open' : 'closed')
  }
  function chooseStudioPath(path: StudioPath, showOptions = false) {
    setStudioPath(path)
    sidebarPreference(sidebarKeys.path, path)
    if (showOptions) customize(true)
  }
  function focusStudioPath(path: StudioPath) {
    requestAnimationFrame(() => document.getElementById(path === 'brief' ? 'brief-title' : 'quick-start-title')?.focus())
  }
  function generate(settings: Settings, weights: Record<string, number>, custom?: readonly Dataset[],
    { automatic = false, record = false, familyNames, view = 'studio', draftSettings, presetRun = false }:
      { automatic?: boolean; record?: boolean; familyNames?: string; view?: 'studio' | 'shared'; draftSettings?: Settings; presetRun?: boolean } = {}) {
    if (view === 'studio') initialRun.current = true
    const workspace = useStudio.getState()
    setHistorical(undefined)
    generator.run({ type: 'generate', settings, datasets: activeDatasets(weights, custom),
      semanticRanking: !presetRun && workspace.semanticRanking,
      nameDna: settings.method === 'dna' && view === 'studio' ? dnaInput(workspace.nameDna, workspace.collections[0].items) : undefined,
      familyNames: settings.method === 'family' ? familyNames : undefined }, {
      view,
      automatic,
      draftSettings,
      presetRun,
      onComplete: batch => {
        if (view === 'studio' && !presetRun) lastCompletedSeed.current = batch.settings.seed
        if (record) useStudio.getState().recordBatch(batch)
        announceBatch(batch, !automatic)
      },
    })
  }

  useEffect(() => {
    let live = true
    let loaded = false
    function applyLink() {
      if (isHelpLocation()) return
      const hash = window.location.hash
      const names = readNamesShare(hash)
      if (names) {
        generator.cancel()
        setStarter(undefined)
        setSharedConfiguration(undefined)
        setSharedNames(names)
        setTab('studio')
        setStatus('Shared names loaded.')
        return
      }
      const shared = readShare(hash)
      if (shared) {
        setStarter(undefined)
        setSharedNames(undefined)
        setSharedConfiguration(shared)
        setTab('studio')
        generate(shared.settings, shared.weights, undefined, { view: 'shared' })
        return
      }
      setSharedNames(undefined)
      setSharedConfiguration(undefined)
      if (isShareHash(hash)) setStatus('Could not load this share link.')
    }
    const onHashChange = () => { if (loaded) applyLink() }
    const onPopState = () => {
      moved.current = true
      setHelpOpen(isHelpLocation())
      if (!isShareHash(window.location.hash)) setStarter(readStudioStarter(window.location.search))
    }
    async function load() {
      await initializeWorkspace()
      if (!live) return
      setStorageError(hasStorageFailure())
      loaded = true
      applyLink()
      setReady(true)
    }
    void load()
    const checkNetwork = () => setOnline(navigator.onLine)
    const checkStorage = () => setStorageError(true)
    window.addEventListener('online', checkNetwork)
    window.addEventListener('offline', checkNetwork)
    window.addEventListener('nonameclature:storage', checkStorage)
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('popstate', onPopState)
    const checkCache = () => {
      const next = navigator.serviceWorker?.controller
      if (activeController.current && next && activeController.current !== next) setUpdateReady(true)
      activeController.current = next
      setOfflineReady(!!next)
    }
    navigator.serviceWorker?.addEventListener('controllerchange', checkCache)
    checkCache()
    return () => {
      live = false
      window.removeEventListener('online', checkNetwork)
      window.removeEventListener('offline', checkNetwork)
      window.removeEventListener('nonameclature:storage', checkStorage)
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('popstate', onPopState)
      navigator.serviceWorker?.removeEventListener('controllerchange', checkCache)
    }
  }, [])

  useEffect(() => {
    if (selectionDisabled || helpOpen || tab !== 'studio' || sharedNames || sharedConfiguration || starter || initialRun.current || generator.busy) return
    const { settings, weights, customCorpora, familyNames } = useStudio.getState()
    generate(settings, weights, customCorpora, { familyNames, automatic: true })
  }, [selectionDisabled, helpOpen, tab, sharedNames, sharedConfiguration, starter, generator.busy])

  useEffect(() => {
    document.title = helpOpen ? 'Help | Nonameclature' : 'Nonameclature | Naming studio'
    if (moved.current) title.current?.focus()
  }, [helpOpen, tab])

  useEffect(() => {
    if (selectionSaving) return
    const focused = selectionFocus.current
    selectionFocus.current = null
    if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true })
  }, [selectionSaving])

  function navigate(next: View) {
    if (helpOpen) {
      const url = new URL(window.location.href)
      url.searchParams.delete('view')
      window.history.pushState(null, '', url)
      setHelpOpen(false)
    }
    moved.current = true
    setTab(next)
  }
  function openHelp(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (helpOpen) return
    const url = new URL(window.location.href)
    url.searchParams.set('view', 'help')
    window.history.pushState(null, '', url)
    moved.current = true
    setHelpOpen(true)
  }
  function run(overrides: Partial<Pick<Settings, 'brief' | 'words'>> = {}) {
    if (generationDisabled || needsDnaExamples) return false
    const seed = !studio.seedLocked && studio.settings.seed === lastCompletedSeed.current
      ? nextSeed(studio.settings.seed) : studio.settings.seed
    studio.setSettings({ seed })
    setSharedNames(undefined)
    clearShareHash()
    const draftSettings = { ...studio.settings, seed }
    generate({ ...draftSettings, ...overrides }, studio.weights, studio.customCorpora, {
      record: true, familyNames: studio.familyNames, draftSettings,
    })
    return true
  }
  function runPresets(ids: string[], method: Settings['method'], parts?: Settings['markovParts']) {
    if (presetDisabled || !ids.length) return
    const markovParts = method === 'markov' ? parts : undefined
    const repeatSeed = presetBatch?.settings.method === method && presetBatch.settings.markovParts === markovParts && samePresetLists(ids, presetIds)
      ? presetBatch.settings.seed : undefined
    const seed = repeatSeed === undefined ? studio.settings.seed : studio.seedLocked ? repeatSeed : nextSeed(repeatSeed)
    const weights = Object.fromEntries(ids.map(id => [id, 100]))
    setOverlay(null)
    setSharedNames(undefined)
    clearShareHash()
    generator.dismissVariation()
    generate({ ...defaultSettings, method, seed, markovParts }, weights, undefined, { record: true, presetRun: true })
    focusResults()
  }
  async function saveSelection(save: () => Promise<boolean>) {
    selectionFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSelectionSaving(true)
    try { await save() } finally {
      setSelectionSaving(false)
    }
  }
  async function closeSharedConfiguration(apply: boolean) {
    if (!sharedConfiguration || selectionDisabled) return
    const { settings, weights } = sharedConfiguration
    if (apply) await saveSelection(() => studio.setConfiguration(settings, weights))
    setSharedConfiguration(undefined)
    clearShareHash()
    generator.dismissVariation()
    if (apply) {
      chooseStudioPath('brief', true)
      generate(settings, weights, undefined, { familyNames: studio.familyNames })
    } else if (generator.runningView === 'shared') generator.cancel()
    focusStudioPath(apply ? 'brief' : studioPath)
  }
  async function closeStarter(apply: boolean) {
    if (!starter || selectionDisabled) return
    if (apply && starter.view === 'studio') {
      const { mode, method } = starter
      await saveSelection(() => studio.chooseNaming(mode ? { mode, method } : { method }))
      chooseStudioPath('brief', true)
    }
    const url = new URL(window.location.href)
    url.searchParams.delete('start')
    window.history.replaceState(null, '', url)
    setStarter(undefined)
    if (apply && starter.view === 'wordplay') {
      navigate('wordplay')
      return
    }
    focusStudioPath(apply ? 'brief' : studioPath)
  }
  function runWordplay() {
    if (generationDisabled) return
    const previousSeed = studio.history.find(entry => entry.wordplayMode)?.settings.seed
    const seed = !studio.seedLocked && studio.settings.seed === previousSeed
      ? nextSeed(studio.settings.seed) : studio.settings.seed
    studio.setSettings({ seed })
    setHistorical(undefined)
    generator.run({ type: 'wordplay', mode: wordplayMode, settings: { ...studio.settings, seed },
      datasets: activeDatasets(studio.weights, studio.customCorpora), semanticRanking: studio.semanticRanking }, {
      onComplete: batch => {
        useStudio.getState().recordBatch(batch)
        announceBatch(batch)
      },
    })
  }
  function cancelGeneration() {
    generator.cancel()
    setStatus('Generation canceled.')
  }
  async function randomize(count: number) {
    if (generationDisabled) return
    const options = [...datasets]
    const choice = Array.from({ length: count }, () => options.splice(crypto.getRandomValues(new Uint32Array(1))[0] % options.length, 1)[0])
    const weights = Object.fromEntries(choice.map(item => [item.id, 100]))
    const seed = studio.seedLocked ? studio.settings.seed : crypto.randomUUID().slice(0, 8)
    const settings = { ...studio.settings, method: 'markov' as const, seed }
    await saveSelection(() => studio.setConfiguration(settings, weights))
    setSharedNames(undefined)
    clearShareHash()
    generate(settings, weights, studio.customCorpora, { record: true })
    setStatus('Selected ' + choice.map(item => item.name).join(' and ') + '.')
  }
  async function usePreset(dataset: Dataset) {
    if (generationDisabled) return
    await saveSelection(() => studio.useMarkovPreset(dataset.id))
    initialRun.current = true
    setSharedNames(undefined)
    setSharedConfiguration(undefined)
    setHistorical(undefined)
    clearShareHash()
    generator.dismissVariation()
    chooseStudioPath('brief', true)
    navigate('studio')
    setStatus(`Selected ${dataset.name} as the Markov training list. Select Generate names.`)
  }
  async function replaceWorkspace(workspace: Workspace) {
    generator.cancel()
    if (!await restoreWorkspace(workspace)) return false
    generator.reset()
    initialRun.current = true
    lastCompletedSeed.current = undefined
    setHistorical(undefined)
    setDetails(null)
    setSharing(undefined)
    setSharedNames(undefined)
    setSharedConfiguration(undefined)
    setCurrentCollection('favorites')
    setWordplayMode('all')
    setStarter(undefined)
    clearShareHash()
    const url = new URL(window.location.href)
    url.searchParams.delete('start')
    window.history.replaceState(null, '', url)
    chooseStudioPath('brief')
    navigate('studio')
    setStatus('Workspace restored.')
    return true
  }
  function generateButton() {
    const className = 'button primary generate'
    return busyHere && !generator.automatic
      ? <button className={className} type="button" onClick={event => {
        event.preventDefault()
        cancelGeneration()
      }}>
        <Square size={15} aria-hidden="true" /> Stop generation
      </button>
      : <button className={className} type="submit" disabled={generationDisabled || needsDnaExamples}>
        <Sparkles size={18} aria-hidden="true" /> Generate names
      </button>
  }
  function save(id: string, result: Result) {
    const collection = studio.collections.find(item => item.id === id)
    if (!collection) return
    const saved = inCollection(collection, result)
    studio.toggleSaved(id, result)
    setStatus(saved ? `Removed ${result.name} from ${collection.name}.` : `Saved ${result.name} to ${collection.name}.`)
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setStatus('Copied to clipboard.'); return true }
    catch { return false }
  }
  function mutate(item: StudioResult) {
    setDetails(null)
    setSharedNames(undefined)
    navigate(resultView === 'shared' ? 'studio' : resultView)
    const sharedOrigin = resultView === 'shared' ? sharedConfiguration : undefined
    const presetOrigin = !pastBatch ? presetBatch : undefined
    const settings = sharedOrigin?.settings ?? presetOrigin?.settings ?? studio.settings
    const weights = sharedOrigin?.weights ?? presetOrigin?.weights ?? studio.weights
    const custom = resultView === 'shared' ? undefined : studio.customCorpora
    const parent = nameOrigin(item)
    const labMode = resultView === 'wordplay' ? pastBatch?.wordplayMode ?? liveBatch?.batch.wordplayMode ?? wordplayMode : undefined
    generator.run({ type: 'mutate', name: item.name, settings, datasets: activeDatasets(weights, custom) }, {
      view: resultView,
      onComplete: batch => {
        useStudio.getState().recordBatch({ ...batch, wordplayMode: labMode }, parent)
        announceBatch(batch)
        focusResults()
      },
    })
  }

  const presetListNames = presetBatch && datasets.filter(dataset => presetIds.includes(dataset.id)).map(dataset => dataset.name).join(' · ')
  const resultPanel = <Results
    title={variation ? <>Variations of <bdi>{variation.variationOf}</bdi></> : pastBatch ? 'Past results'
      : resultView === 'wordplay' ? 'Wordplay results' : presetBatch ? 'Preset names'
        : shown?.settings.method === 'family' ? 'Family name ideas' : undefined}
    description={pastBatch && !variation
      ? `${pastBatch.variationOf ? `Variations of ${pastBatch.variationOf} · ` : ''}Seed ${pastBatch.settings.seed || '(empty)'}${pastBatch.usedCustom ? ' · Custom corpus used' : ''}`
      : presetSelectionPending ? 'Showing the previous batch. Select Generate from presets to use your selection.'
      : previousBatch ? 'Showing the previous batch. Generate again to use your current selections.'
        : presetBatch && !variation ? `${presetBatch.settings.method === 'markov' ? 'Trained only on' : 'Built only from'} ${presetListNames}.`
        : shown?.settings.method === 'dna' && shown.results.length < shown.settings.count
        ? 'For more names, add examples in the same script, try a more flexible style, or relax a filter.' : syllableSuggestion ?? joinSuggestion}
    items={(busyHere ? generator.preview : undefined) ?? shown?.results ?? []} favorite={studio.collections[0]}
    onToggle={item => save('favorites', item)} onOpen={setDetails}
    busy={busyHere} error={generator.requestView === resultView ? generator.error : ''}
    hasBatch={!!shown} view={layout} setView={setLayout}
    emptyHint={presetBatch && !variation && !pastBatch ? 'Try another method or add a preset to your selection.' : undefined}
    openHistory={() => setOverlay('history')}
    repeat={presetBatch && !variation && !pastBatch
      ? () => runPresets(presetIds, presetBatch.settings.method, presetBatch.settings.markovParts) : undefined}
    editPresets={presetBatch && !variation && !pastBatch ? () => {
      chooseStudioPath('presets')
      focusStudioPath('presets')
    } : undefined}
    back={variation || pastBatch ? () => {
      if (variation) generator.dismissVariation()
      else setHistorical(undefined)
      focusResults()
    } : undefined}
    share={shown && resultView === 'studio' && !pastBatch && !variation && liveBatch?.kind === 'generate' && !privateMethod(shown.settings.method)
      ? () => setSharing({ batch: shown, kind: 'configuration' }) : undefined}
    shareNames={shown ? () => setSharing({ batch: shown, kind: 'names' }) : undefined}
    exportWorkspace={shown ? () => exportResults('json', shown.results, {
      settings: shown.wordplayMode ? { ...shown.settings, method: 'wordplay' } : shown.settings,
      weights: shown.weights, lexicalPacks: shown.lexicalPacks, wordplayMode: shown.wordplayMode,
      semanticModel: shown.semanticModel,
      customCorpora: 'customCorpora' in shown && shown.customCorpora.length > 1 ? shown.customCorpora : undefined,
      custom: 'customCorpora' in shown && shown.customCorpora.length === 1 ? shown.customCorpora[0] : undefined,
    }) : undefined} />

  return <>
    <a className="skip-link" href="#main" onClick={event => {
      if (sharedNames || sharedConfiguration) {
        event.preventDefault()
        document.getElementById('main')?.focus()
      }
    }}>Skip to content</a>
    <header className="site-header">
      <div className="header-inner">
        <button type="button" className="wordmark" onClick={() => navigate('studio')} aria-label="Nonameclature home">
          <span className="brand-icon" aria-hidden="true"><Command size={20} strokeWidth={2.25} /></span>
          <span>Nonameclature<span className="wordmark-dot">.</span></span>
        </button>
        <nav aria-label="Workspace">
          {tabs.map(({ key, label }) => <button type="button" key={key} aria-current={!helpOpen && tab === key ? 'page' : undefined} onClick={() => navigate(key)}>
            {label}
          </button>)}
        </nav>
        <div className="header-actions">
          <a className="header-help" href={helpHref} aria-current={helpOpen ? 'page' : undefined} onClick={openHelp}>Help</a>
          {updateReady ? <button type="button" className="header-update" disabled={selectionSaving} onClick={() => window.location.reload()}>Reload to update</button>
            : <span className="local-status"><Circle size={8} fill="currentColor" aria-hidden="true" />{!online ? 'Offline' : offlineReady ? 'Offline ready' : 'Local workspace'}</span>}
        </div>
      </div>
    </header>
    <main id="main" className="main" tabIndex={-1}>
      <div className={`masthead${!helpOpen && tab === 'studio' && !sharedConfiguration && !starter ? ' studio-masthead' : ''}`}>
        <div className="hero-copy">
          <h1 ref={title} tabIndex={-1}>{masthead.title}</h1>
          <p>{masthead.description}</p>
        </div>
        <div className="hero-pattern" aria-hidden="true"><span /><span /><span /><span /><span /><span /></div>
      </div>
      {helpOpen && <Suspense fallback={<p role="status">Loading help…</p>}><Help /></Suspense>}
      <div hidden={helpOpen}>
        {storageError && <p className="error" role="alert">{storageWarning}</p>}
        {tab === 'studio' && sharedConfiguration && <div className="studio-layout">
          <section className="panel brief-panel shared-configuration stack" aria-labelledby="shared-config-title">
            <h2 id="shared-config-title">Shared configuration preview</h2>
            <p>Your current brief and settings are saved. Apply this configuration to replace them.</p>
            <dl>
              <dt>Method</dt><dd>{methodNames[sharedConfiguration.settings.method]}</dd>
              <dt>Seed</dt><dd><bdi>{sharedConfiguration.settings.seed || '(empty)'}</bdi></dd>
              {!!sharedConfiguration.settings.brief && <><dt>Brief</dt><dd dir="auto">{sharedConfiguration.settings.brief}</dd></>}
              {!!sharedConfiguration.settings.words && <><dt>Inspiration words</dt><dd dir="auto">{sharedConfiguration.settings.words}</dd></>}
            </dl>
            <div className="button-row">
              <button type="button" className="button primary" disabled={selectionDisabled} onClick={() => closeSharedConfiguration(true)}>Apply configuration</button>
              <button type="button" className="button secondary" disabled={selectionDisabled} onClick={() => closeSharedConfiguration(false)}>Keep my workspace</button>
            </div>
          </section>
          {resultPanel}
        </div>}
        {tab === 'studio' && starter && <section className="panel brief-panel shared-configuration stack" aria-labelledby="starter-title">
          <h2 id="starter-title">{starter.label}</h2>
          <p>{starter.view === 'studio' ? methodHelp[starter.method] : mastheads.wordplay.description}</p>
          {starter.view === 'studio' && <dl>
            {starter.mode && <><dt>Naming purpose</dt><dd>{starter.mode}</dd></>}
            <dt>Method</dt><dd>{methodNames[starter.method]}</dd>
          </dl>}
          <div className="button-row">
            <button type="button" className="button primary" disabled={selectionDisabled} onClick={() => closeStarter(true)}>
              {starter.view === 'studio' ? 'Use these settings' : 'Open Wordplay Lab'}
            </button>
            <button type="button" className="button secondary" disabled={selectionDisabled} onClick={() => closeStarter(false)}>Keep my workspace</button>
          </div>
        </section>}
        {tab === 'studio' && !sharedConfiguration && !starter && <div className="studio-layout">
          <div className="panel brief-panel">
            {!sharedNames && <div className="studio-path" role="group" aria-label="Start with">
              <button type="button" className="button" aria-pressed={studioPath === 'presets'} aria-controls="studio-preset-panel"
                onClick={() => chooseStudioPath('presets')}>Presets</button>
              <button type="button" className="button" aria-pressed={studioPath === 'brief'} aria-controls="studio-brief-panel"
                onClick={() => chooseStudioPath('brief')}>Name brief</button>
            </div>}
            {!sharedNames && <div id="studio-preset-panel" hidden={studioPath !== 'presets'}><QuickPresets selected={selectedPresets} select={setSelectedPresets}
              method={presetMethod} changeMethod={setPresetMethod}
              parts={presetParts} changeParts={setPresetParts}
              browse={() => setOverlay('presets')} generate={() => runPresets(selectedPresets, presetMethod, presetParts)} disabled={presetDisabled}
              cancel={busyHere && !generator.automatic ? cancelGeneration : undefined} /></div>}
            <div id="studio-brief-panel" hidden={!sharedNames && studioPath !== 'brief'}>
              <div className="brief-heading"><span className="section-icon"><FlaskConical size={19} aria-hidden="true" /></span>
                <div><h2 id="brief-title" tabIndex={-1}>Name brief</h2>
                  {needsDnaExamples && <button type="button" className="button quiet brief-input-link"
                    onClick={() => document.getElementById('dna-examples')?.focus()}>Add two example names</button>}
                </div>
              </div>
              <form className="brief-form" aria-labelledby="brief-title" onSubmit={event => {
                event.preventDefault()
                if (run()) focusResults()
              }}>
                {!familyMethod && <div className="input-group">
                  <label htmlFor="studio-brief">Describe it (optional)</label>
                  <textarea id="studio-brief" rows={2} maxLength={1500} value={studio.settings.brief}
                    placeholder="A garden planning app" onChange={event => studio.setSettings({ brief: event.target.value })} />
                </div>}
                {dnaAnalysis && <NameDna draft={studio.nameDna} analysis={dnaAnalysis} minimumLength={studio.settings.min} update={studio.editNameDna}
                  load={studio.loadNameProfile} save={studio.saveNameProfile} remove={studio.removeNameProfile} />}
                {methodPack[studio.settings.method] && <PackSuggestion id={methodPack[studio.settings.method]} openCorpora={() => navigate('corpora')} />}
                {studio.settings.method === 'meaning' && <MeaningDiscovery settings={studio.settings}
                  update={studio.setSettings} openCorpora={() => navigate('corpora')} disabled={generationDisabled}
                  surprise={() => run({ brief: '', words: '' })} />}
                {!familyMethod && studio.familyNames.trim() && <p className="field-hint">
                  Your family names are still here. Open <strong>Customize generation</strong> and choose <strong>Family Tree</strong> to edit them.
                </p>}
                {familyMethod && <>
                  <label>Family names<textarea required rows={4} maxLength={familyNamesLimit} value={studio.familyNames}
                    aria-describedby="family-names-hint" placeholder={'Marta\nElena\nRavi'} autoComplete="off" spellCheck={false}
                    onChange={event => studio.setFamilyNames(event.target.value)} /></label>
                  <p className="field-hint" id="family-names-hint">
                    Enter up to {familyMembersLimit} names, one per line or separated by commas. The source list stays in this browser.
                  </p>
                </>}
                {generateButton()}
                <details className="disclosure studio-customize" open={customizing}>
                  <summary onClick={event => {
                    event.preventDefault()
                    customize(!customizing)
                  }}>Customize generation <ChevronDown className="chevron" size={16} aria-hidden="true" /></summary>
                  <div className="disclosure-content">
                    <fieldset className="mode-picker" disabled={selectionDisabled} aria-describedby="naming-purpose-hint">
                      <legend>Naming purpose</legend>
                      <div className="mode-buttons">
                        {primaryModes.map(mode => <button type="button" key={mode} aria-pressed={!familyMethod && studio.settings.mode === mode}
                          onClick={() => saveSelection(() => studio.chooseNaming({ mode }))}>{mode}</button>)}
                        <button type="button" aria-pressed={familyMethod}
                          onClick={() => saveSelection(() => studio.chooseNaming({ method: 'family' }))}>Family Tree</button>
                      </div>
                      <details className="mode-more" open={!familyMethod && isAdditionalMode(studio.settings.mode) || undefined}>
                        <summary>Person or place</summary>
                        <div className="mode-buttons">
                          {additionalModes.map(mode => <button type="button" key={mode} aria-pressed={!familyMethod && studio.settings.mode === mode}
                            onClick={() => saveSelection(() => studio.chooseNaming({ mode }))}>{mode}</button>)}
                        </div>
                      </details>
                      <p id="naming-purpose-hint">Changes the starting word lists and preferred name length.</p>
                    </fieldset>
                    <div className="field-grid basic-options">
                      <div className="input-group"><label htmlFor="generation-method">Method</label><span className="select-wrap">
                        <select id="generation-method" value={studio.settings.method} aria-describedby="generation-method-hint" disabled={selectionDisabled}
                          onChange={event => {
                            const method = event.target.value as Settings['method']
                            void saveSelection(() => studio.chooseNaming({ method }))
                          }}>
                          {methods.map(method => <option key={method} value={method}>{methodNames[method]}</option>)}
                        </select><ChevronDown size={15} aria-hidden="true" />
                      </span></div>
                      <div className="input-group"><label htmlFor="generation-tone">Tone</label><span className="select-wrap">
                        <select id="generation-tone" value={studio.settings.tone} onChange={event => studio.setSettings({ tone: event.target.value as Settings['tone'] })}>
                          {tones.map(tone => <option key={tone}>{tone}</option>)}
                        </select><ChevronDown size={15} aria-hidden="true" />
                      </span></div>
                    </div>
                    <p id="generation-method-hint" className="field-hint">{methodHelp[studio.settings.method]}</p>
                    {!familyMethod && <p className="method-suggestion field-hint">
                      <button type="button" className="button quiet brief-input-link" disabled={selectionDisabled} onClick={async () => {
                        await saveSelection(() => studio.chooseNaming({ method: suggestedMethod.method }))
                        requestAnimationFrame(() => document.getElementById('generation-method')?.focus())
                      }}>Try {methodNames[suggestedMethod.method]}</button> {suggestedMethod.detail}
                    </p>}
                    <details className="method-guide">
                      <summary>Which method should I use?</summary>
                      <dl>
                        {methods.map(method => <div key={method}>
                          <dt>{methodNames[method]}</dt>
                          <dd>{methodHelp[method]}</dd>
                        </div>)}
                      </dl>
                    </details>
                    {!familyMethod && <>
                      <ExampleBriefs disabled={generationDisabled} apply={async example => {
                        await saveSelection(() => studio.chooseNaming(example))
                        setStatus('Example brief loaded.')
                      }} />
                      <div className="input-group">
                        <label htmlFor="studio-inspiration">Inspiration words (optional)</label>
                        <textarea id="studio-inspiration" className="inspiration" rows={2} maxLength={600} value={studio.settings.words}
                          placeholder="Fern, moss, bloom" onChange={event => studio.setSettings({ words: event.target.value })} />
                      </div>
                    </>}
                    <Advanced settings={studio.settings} update={studio.setSettings} randomize={randomize}
                      setRankingWeight={studio.setRankingWeight} seedLocked={studio.seedLocked} lockSeed={studio.setSeedLocked} generationDisabled={generationDisabled} />
                    <div className="brief-footer">
                      <button type="button" className="button quiet" onClick={() => navigate('corpora')}><BookOpen size={16} aria-hidden="true" /> Manage corpora</button>
                      {!familyMethod && <button type="button" className="button quiet" onClick={() => setOverlay('ai')}>AI assist</button>}
                    </div>
                  </div>
                </details>
              </form>
            </div>
          </div>
          {sharedNames ? <SharedNames names={sharedNames} /> : resultPanel}
        </div>}
        {tab === 'wordplay' && <div className="studio-layout">
          <WordplayLab settings={studio.settings} update={studio.setSettings} mode={wordplayMode} selectMode={setWordplayMode}
            run={runWordplay} cancel={cancelGeneration} busy={busyHere} disabled={generationDisabled} openCorpora={() => navigate('corpora')} />
          {resultPanel}
        </div>}
        {tab === 'saved' && <Saved collections={studio.collections} current={current} setCurrent={setCurrentCollection} online={online}
          create={() => setOverlay('collection')} open={setDetails} toggleFavorite={item => save('favorites', item)} />}
        {tab === 'corpora' && ready && <Corpus notify={setStatus} usePreset={usePreset} generationDisabled={generationDisabled} />}
      </div>
      <footer className="site-footer"><a href="./generators/">Name generators</a>
        <button type="button" className="footer-backup" disabled={selectionDisabled} onClick={() => setOverlay('workspace')}>Workspace backup</button>
        <span>Generation runs on this device.</span></footer>
    </main>
    <div className="sr-only" role="status">{status.count % 2 === 1 ? statusText : ''}</div>
    <div className="sr-only" role="status">{status.count % 2 === 0 ? statusText : ''}</div>
    {statusText && status.toast && <div key={status.count} className="status-message" aria-hidden="true">{statusText}</div>}
    {details && <NameDetails item={details} close={() => setDetails(null)} mutate={() => mutate(details)} copy={copy} notify={setStatus}
      collections={studio.collections} toggle={id => save(id, details)} />}
    {sharing && <ShareDialog close={() => setSharing(undefined)} settings={sharing.batch.settings}
      weights={sharing.batch.weights} copy={copy} names={sharing.kind === 'names' ? sharing.batch.results.map(result => result.name) : undefined} />}
    {overlay === 'workspace' && <WorkspaceBackup close={() => setOverlay(null)} restore={replaceWorkspace} />}
    {overlay === 'presets' && <PresetPicker initial={selectedPresets} initialMethod={presetMethod} initialParts={presetParts}
      close={() => setOverlay(null)} disabled={presetDisabled}
      generate={(ids, method, parts) => {
        setSelectedPresets(ids)
        setPresetMethod(method)
        setPresetParts(parts)
        runPresets(ids, method, parts)
      }} />}
    {overlay === 'history' && <History entries={studio.history} close={() => setOverlay(null)} clear={() => {
      studio.clearHistory()
      setHistorical(undefined)
      setStatus('Generation history cleared.')
    }} open={entry => {
      generator.dismissVariation()
      setSharedNames(undefined)
      setSharedConfiguration(undefined)
      clearShareHash()
      setHistorical(entry)
      setOverlay(null)
      navigate(entry.wordplayMode ? 'wordplay' : 'studio')
      focusResults()
    }} />}
    {overlay === 'collection' && <CollectionDialog close={() => setOverlay(null)} create={name => {
      setCurrentCollection(studio.addCollection(name)); setOverlay(null); setStatus(`Opened the ${name} collection.`)
    }} />}
    {overlay === 'ai' && <AIDialog close={() => setOverlay(null)} settings={studio.settings} done={names => {
      setOverlay(null)
      setSharedNames(undefined)
      clearShareHash()
      setHistorical(undefined)
      generator.run({ type: 'external', names, settings: studio.settings, datasets: activeDatasets(studio.weights, studio.customCorpora),
        semanticRanking: studio.semanticRanking }, {
        onComplete: announceBatch,
      })
    }} />}
  </>
}
