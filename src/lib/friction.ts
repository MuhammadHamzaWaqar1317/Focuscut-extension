/** Word lists for the "type this sentence" challenge. Plain words, no punctuation to fight with. */
const ADJECTIVES = [
  'quiet',
  'patient',
  'golden',
  'steady',
  'gentle',
  'curious',
  'distant',
  'humble',
  'bright',
  'careful',
  'silent',
  'honest',
  'early',
  'clever',
  'calm',
  'brave',
];
const NOUNS = [
  'river',
  'student',
  'mountain',
  'garden',
  'compiler',
  'lantern',
  'notebook',
  'harbor',
  'library',
  'teacher',
  'forest',
  'engineer',
  'candle',
  'meadow',
  'island',
  'keyboard',
];
const VERBS = [
  'remembers',
  'follows',
  'builds',
  'carries',
  'protects',
  'studies',
  'answers',
  'waits for',
  'finishes',
  'writes',
  'finds',
  'repairs',
  'measures',
  'chooses',
  'returns to',
  'watches',
];
const ENDINGS = [
  'before the deadline',
  'every single morning',
  'without looking back',
  'one step at a time',
  'after the long break',
  'with full attention',
  'until the work is done',
  'on purpose today',
];

function pick<T>(list: readonly T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length)] as T;
}

/** e.g. "the patient engineer finishes the quiet notebook one step at a time" */
export function randomSentence(rand: () => number = secureRandom): string {
  return [
    'the',
    pick(ADJECTIVES, rand),
    pick(NOUNS, rand),
    pick(VERBS, rand),
    'the',
    pick(ADJECTIVES, rand),
    pick(NOUNS, rand),
    pick(ENDINGS, rand),
  ].join(' ');
}

function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] as number) / 2 ** 32;
}

/** Case and whitespace don't matter; every word does. */
export function sentenceMatches(expected: string, typed: string): boolean {
  const norm = (s: string) => s.trim().toLowerCase().split(/\s+/).join(' ');
  return norm(expected) === norm(typed);
}
