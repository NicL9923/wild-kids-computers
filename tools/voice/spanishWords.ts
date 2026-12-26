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

/**
 * The names of the letters. The recognizer writes the name of a letter as the letter. A vowel is
 * its own name, and a lone "y" is the word for "and".
 */
const LETTER_NAMES: ReadonlyMap<string, string> = new Map([
  ['b', 'be'],
  ['c', 'ce'],
  ['d', 'de'],
  ['f', 'efe'],
  ['g', 'ge'],
  ['h', 'hache'],
  ['j', 'jota'],
  ['k', 'ka'],
  ['l', 'ele'],
  ['m', 'eme'],
  ['n', 'ene'],
  ['p', 'pe'],
  ['q', 'cu'],
  ['r', 'erre'],
  ['s', 'ese'],
  ['t', 'te'],
  ['v', 'uve'],
  ['x', 'equis'],
  ['z', 'zeta'],
]);

// Maps, not objects: the text says "constructor", and every object has one.
const SPELLINGS: ReadonlyMap<string, string> = new Map([
  ['ctrl', 'control'],
  ['cmd', 'comando'],
  ['okay', 'ok'],
  // How the recognizer writes them.
  ['pinguino', 'pingüino'],
  ['pinguinos', 'pingüinos'],
  ['krill', 'kril'],
]);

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

/**
 * Words the recognizer writes without their accent although it is said. Each is here only because
 * the word without it is no other Spanish word. "Gráfica" and "grafica" are both words, so they
 * have to be heard as they are written.
 */
const DROPPED_ACCENTS: ReadonlyMap<string, string> = new Map(
  'plátano ábaco tráelo trébol arcoíris pícnic bádminton ajústala ígneas'
    .split(' ')
    .map((word) => [withoutAccents(word), word]),
);

const VOWEL_GROUPS = /[aeiouáéíóúü]+/g;

/** Keeps an accent where it marks the stress. A word of one syllable has nothing to mark. */
function stressed(word: string): string {
  const written = DROPPED_ACCENTS.get(word) ?? word;
  // An h between vowels is silent, so "búho" sounds the same as "búo".
  const spoken = written.replaceAll('h', (h, at: number) => (written[at - 1] === 'c' ? h : ''));
  const groups = spoken.match(VOWEL_GROUPS)?.length ?? 0;
  return groups <= 1 || SILENT_ACCENTS.has(word) ? withoutAccents(spoken) : spoken;
}

function sound(word: string): string {
  return stressed(word)
    .replaceAll('ch', 'ʧ')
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
  return (
    text
      .toLowerCase()
      .normalize('NFC')
      .replaceAll(/\b(\d{1,3})[.,]000\b/g, '$1 mil')
      .replaceAll(/\b1 mil\b/g, 'mil')
      .replaceAll('%', ' por ciento ')
      .replaceAll(/\byo[ -]yo\b/g, 'yoyó')
      .replaceAll(/\barco iris\b/g, 'arcoíris')
      .replaceAll(/\bdoble u\b/g, 'w')
      // Only the name of the letter. Anywhere else "y" is the word for "and", with another sound.
      .replaceAll(/\bla ye\b/g, 'la y')
      .replace(/^[\p{P}\s]*ye[\p{P}\s]*$/u, 'y')
      .replaceAll(/\b\d{1,3}\b/g, (digits) => numberWords(Number(digits)))
      .replaceAll(/[^a-z0-9áéíóúüñ]+/g, ' ')
      .split(' ')
      .filter((word) => word !== '')
      .map((word) => sound(LETTER_NAMES.get(word) ?? SPELLINGS.get(word) ?? word))
  );
}
