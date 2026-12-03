// Latin letter correspondences adapted from Unicode ICU 78 script transforms.
// See docs/UNICODE-LICENSE.txt. The guide preserves written vowels.
function table(characters: string, values: string) {
  const latin = values.split(' ')
  return new Map([...characters].map((letter, index) => [letter, latin[index]]))
}

const devanagari = {
  script: 'Devanagari' as const,
  consonants: table('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळऴ',
    'k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l v ś ṣ s h ḷ ḻ'),
  vowels: table('अआइईउऊऋॠऌॡऍऎएऐऑऒओऔ', 'a ā i ī u ū r̥ r̥̄ l̥ l̥̄ ĕ e ē ai ŏ o ō au'),
  signs: table('ािीुूृॄॢॣॅॆेैॉॊोौ', 'ā i ī u ū r̥ r̥̄ l̥ l̥̄ ĕ e ē ai ŏ o ō au'),
  endings: table('ँंःऽ', "m̐ ṁ ḥ ’"),
  virama: '्',
}
const malayalam = {
  script: 'Malayalam' as const,
  consonants: table('കഖഗഘങചഛജഝഞടഠഡഢണതഥദധനപഫബഭമയരറലളഴവശഷസഹ',
    'k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r ṟ l ḷ ḻ v ś ṣ s h'),
  vowels: table('അആഇഈഉഊഋൠഌൡഎഏഐഒഓഔ', 'a ā i ī u ū r̥ r̥̄ l̥ l̥̄ e ē ai o ō au'),
  signs: table('ാിീുൂൃൄൢൣെേൈൊോൌൗ', 'ā i ī u ū r̥ r̥̄ l̥ l̥̄ e ē ai o ō au au'),
  endings: table('ംഃൺൻർൽൾൿ', 'ṁ ḥ ṇ n r l ḷ k'),
  virama: '്',
}
const nukta = table('कखगजडढफयनर', 'q ḵẖ ġ z ṛ ṛh f ẏ ṉ ṟ')
const chillu = table('ണനരലളക', 'ൺ ൻ ർ ൽ ൾ ൿ')

export function transliterateIndic(value: string): { script: 'Devanagari' | 'Malayalam'; latin: string } | undefined {
  const word = value.trim().normalize('NFC')
  const scheme = /^[\p{Script=Devanagari} -]+$/u.test(word) && /\p{Script=Devanagari}/u.test(word) ? devanagari
    : /^[\p{Script=Malayalam}\u200d -]+$/u.test(word) && /\p{Script=Malayalam}/u.test(word) ? malayalam : undefined
  if (!scheme) return
  const letters = [...(scheme === malayalam ? word.replace(/([ണനരലളക])്‍/gu, (_, letter: string) => chillu.get(letter)!) : word)]
  let latin = ''
  let pending = false
  for (let index = 0; index < letters.length; index++) {
    const letter = letters[index]
    const sign = scheme.signs.get(letter)
    if (sign || letter === scheme.virama) {
      if (!pending) return
      latin += sign ?? ''
      pending = false
      continue
    }
    if (pending) latin += 'a'
    pending = false
    const consonant = scheme.consonants.get(letter)
    if (consonant) {
      if (scheme === devanagari && letters[index + 1] === '़') {
        const dotted = nukta.get(letter)
        if (!dotted) return
        latin += dotted
        index++
      } else latin += consonant
      pending = true
      continue
    }
    const other = scheme.vowels.get(letter) ?? scheme.endings.get(letter) ?? (' -'.includes(letter) ? letter : undefined)
    if (!other) return
    latin += other
  }
  if (pending) latin += 'a'
  return { script: scheme.script, latin: latin.normalize('NFC') }
}
