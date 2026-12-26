/**
 * The words of a Spanish text, written as they sound in Latin America. Spanish spelling follows
 * sound closely, so two spellings the ear cannot tell apart, such as "vaca" and "baca", come out
 * the same here, and no list of homophones is needed. Pure, so each rule has a unit test.
 */

const ONES =
  'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(
    ' ',
  );
const TENS = 'treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ');

/** The names of the letters that shortcuts use. */
const LETTER_NAMES: Readonly<Record<string, string>> = {
  b: 'be',
  c: 'ce',
  s: 'ese',
  v: 've',
  x: 'equis',
  z: 'zeta',
};

const SPELLINGS: Readonly<Record<string, string>> = { ctrl: 'control', cmd: 'comando', okay: 'ok' };

/**
 * Words written with and without an accent that sound the same. Everywhere else the accent marks
 * the stress, which can change the meaning, as in "hablo" and "habló", so it counts.
 */
const SILENT_ACCENTS = new Set(
  'qué quién quiénes cómo cuándo cuánto cuánta cuántos cuántas dónde adónde cuál cuáles sólo éste ésta ése ésa aún'.split(
    ' ',
  ),
);

function numberWords(value: number): string {
  if (value < 30) return ONES[value] ?? String(value);
  if (value >= 100) return value === 100 ? 'cien' : String(value);
  const tens = TENS[Math.floor(value / 10) - 3] ?? '';
  return value % 10 === 0 ? tens : `${tens} y ${ONES[value % 10] ?? ''}`;
}

function withoutAccents(word: string): string {
  return word.replaceAll(/[áéíóú]/g, (vowel) => vowel.normalize('NFD').charAt(0));
}

function vowelGroups(word: string): number {
  return word.match(/[aeiouáéíóúü]+/g)?.length ?? 0;
}

function sound(word: string): string {
  const plain = vowelGroups(word) <= 1 || SILENT_ACCENTS.has(word) ? withoutAccents(word) : word;
  return plain
    .replaceAll('ch', 'ʧ')
    .replaceAll('h', '')
    .replaceAll('ll', 'y')
    .replaceAll('v', 'b')
    .replaceAll(/g(?=[eiéí])/g, 'j')
    .replaceAll(/gu(?=[eiéí])/g, 'g')
    .replaceAll('gü', 'gu')
    .replaceAll(/c(?=[eiéí])/g, 's')
    .replaceAll('z', 's')
    .replaceAll('qu', 'k')
    .replaceAll('c', 'k');
}

export function spanishWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replaceAll(/\b(\d{1,3})[.,]000\b/g, '$1 mil')
    .replaceAll(/\b1 mil\b/g, 'mil')
    .replaceAll('%', ' por ciento ')
    .replaceAll(/\b\d{1,3}\b/g, (digits) => numberWords(Number(digits)))
    .replaceAll(/[^a-z0-9áéíóúüñ]+/g, ' ')
    .split(' ')
    .filter((word) => word !== '')
    .map((word) => sound(LETTER_NAMES[word] ?? SPELLINGS[word] ?? word));
}
