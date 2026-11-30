import type { Settings } from '../core/types.ts'

export type Provider = 'openai' | 'gemini' | 'compatible' | 'ollama'
export const providers: Record<Provider, { label: string; endpoint: string; model: string }> = {
  openai: { label: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  gemini: { label: 'Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' },
  compatible: { label: 'OpenAI-compatible endpoint', endpoint: '', model: '' },
  ollama: { label: 'Ollama', endpoint: 'http://localhost:11434/api/chat', model: 'llama3.2' },
}
export type AIConfig = { provider: Provider; endpoint: string; model: string; key: string }

function extractNames(answer: unknown) {
  if (typeof answer !== 'string') throw new Error('The provider returned an empty response.')
  try {
    const clean = answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
    const parsed = JSON.parse(clean) as unknown
    const values = Array.isArray(parsed) ? parsed
      : parsed && typeof parsed === 'object' && 'names' in parsed ? parsed.names : []
    return Array.isArray(values) ? values.filter((name): name is string => typeof name === 'string').slice(0, 100) : []
  } catch {
    throw new Error('The provider returned an unexpected format. Try another model.')
  }
}

export async function suggestNames(config: AIConfig, settings: Settings, signal: AbortSignal, fetcher = fetch) {
  const model = config.model.trim()
  if (!model) throw new Error('Enter a model name.')
  if (!config.endpoint.trim()) throw new Error('Enter a provider endpoint.')
  let url: URL
  try { url = new URL(config.endpoint) } catch { throw new Error('Enter a valid provider URL.') }
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) || url.username || url.password) {
    throw new Error('Use an HTTPS provider URL or a local HTTP endpoint.')
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const instruction = 'Suggest pronounceable, distinctive names. Return JSON only as {"names":["Example"]}. Do not make availability or trademark claims.'
  const prompt = JSON.stringify({ type: settings.mode, tone: settings.tone, brief: settings.brief, inspiration: settings.words, count: settings.count })
  let payload: unknown
  if (config.provider === 'gemini') {
    if (!/^[\w.-]+$/.test(model)) throw new Error('Enter a Gemini model identifier without a path.')
    url.pathname = url.pathname.replace(/\/$/, '') + `/models/${model}:generateContent`
    if (config.key) headers['x-goog-api-key'] = config.key
    payload = { systemInstruction: { parts: [{ text: instruction }] }, contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }
  } else {
    if (config.key) headers.Authorization = `Bearer ${config.key}`
    const messages = [{ role: 'system', content: instruction }, { role: 'user', content: prompt }]
    payload = config.provider === 'ollama' ? { model, messages, stream: false, format: 'json' }
      : { model, messages, response_format: { type: 'json_object' } }
  }
  const response = await fetcher(url, { method: 'POST', headers, body: JSON.stringify(payload), signal, redirect: 'error' })
  if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}. Check the endpoint, model, and API key.`)
  const data = await response.json() as {
    choices?: { message?: { content?: string } }[]; message?: { content?: string }
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const answer = config.provider === 'gemini' ? data.candidates?.[0]?.content?.parts?.map(part => part.text ?? '').join('')
    : config.provider === 'ollama' ? data.message?.content : data.choices?.[0]?.message?.content
  return extractNames(answer)
}
