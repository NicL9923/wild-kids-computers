/**
 * Pure data for the bundled toy web: 36 small original pages with plain slug ids (no dots, no
 * protocols, no real addresses), links between them, optional note downloads, and 6 search topics
 * with one helpful result, one ad, and two off-topic results. Text lives in
 * `desktop/apps/browserStrings.ts` so every visible line goes through `defineStrings`.
 */
import type { Locale } from '../../../../core/strings/locale.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export interface ToyWebDownload {
  /** File name saved inside the toy `Downloads` folder. No extensions. */
  readonly name: string;
  readonly text: string;
}

export interface ToyWebPage {
  readonly id: string;
  readonly emoji: EmojiId;
  readonly links: readonly string[];
  readonly download?: ToyWebDownload;
  readonly downloadEs?: ToyWebDownload;
}

export interface ToyWebSearchTopic {
  readonly id: string;
  /** Words a child types in the address bar to reach this search. Lowercase. */
  readonly keywords: readonly string[];
  /** Spanish keywords (compared with accents folded) so Spanish searches work with or without accents. */
  readonly esKeywords: readonly string[];
  readonly helpful: string;
  readonly ad: string;
  readonly others: readonly [string, string];
}

export const START_PAGE_ID = 'start';
const SEARCH_PREFIX = 'search:';
export const NOT_FOUND_PREFIX = 'missing:';

export const VIDEO_TOPICS = ['animals', 'space', 'crafts', 'music'] as const;
export type VideoTopicId = (typeof VIDEO_TOPICS)[number];

export interface ToyVideo {
  readonly id: string;
  readonly topic: VideoTopicId;
  readonly emoji: EmojiId;
}

export const TOY_VIDEOS: readonly ToyVideo[] = [
  { id: 'vid-otters', topic: 'animals', emoji: 'otter' },
  { id: 'vid-owls', topic: 'animals', emoji: 'owl' },
  { id: 'vid-frogs', topic: 'animals', emoji: 'frog' },
  { id: 'vid-moon', topic: 'space', emoji: 'moon' },
  { id: 'vid-planets', topic: 'space', emoji: 'planet' },
  { id: 'vid-rocket', topic: 'space', emoji: 'rocket' },
  { id: 'vid-origami', topic: 'crafts', emoji: 'kite' },
  { id: 'vid-clay', topic: 'crafts', emoji: 'bowl' },
  { id: 'vid-paint', topic: 'crafts', emoji: 'paint-palette' },
  { id: 'vid-drums', topic: 'music', emoji: 'drum' },
  { id: 'vid-guitar', topic: 'music', emoji: 'guitar' },
  { id: 'vid-flute', topic: 'music', emoji: 'flute' },
];

export const MAX_VIDEO_HISTORY = 12;

/**
 * Computes the 4 "Up next" suggestions transparently from recent video taps.
 * Two taps in a row on one topic narrow the shelf to 3 videos of that topic; tapping other topics
 * or resetting widens it back to at least 3 different topics.
 */
export function recommendedVideos(history: readonly VideoTopicId[]): ToyVideo[] {
  const byTopic = (topic: VideoTopicId) => TOY_VIDEOS.filter((v) => v.topic === topic);
  const recent = history.slice(-4);
  if (recent.length === 0) {
    return VIDEO_TOPICS.map((topic) => byTopic(topic)[0]).filter((v): v is ToyVideo => v !== undefined);
  }
  const last = recent.at(-1);
  const prev = recent.at(-2);
  if (last !== undefined && prev === last) {
    const otherTopic = VIDEO_TOPICS.find((t) => t !== last) ?? 'animals';
    const other = byTopic(otherTopic)[0];
    return [...byTopic(last), ...(other === undefined ? [] : [other])].slice(0, 4);
  }
  const lastTwo = recent.slice(-2);
  if (lastTwo.length === 2 && lastTwo[0] !== lastTwo[1]) {
    const orderedTopics = [...new Set([...lastTwo, ...VIDEO_TOPICS])];
    return orderedTopics
      .slice(0, 4)
      .map((topic) => byTopic(topic)[0])
      .filter((v): v is ToyVideo => v !== undefined);
  }
  // Single tap: 2 from that topic + 2 from other topics.
  const chosen = last ?? 'animals';
  const others = VIDEO_TOPICS.filter((t) => t !== chosen).slice(0, 2);
  return [
    ...byTopic(chosen).slice(0, 2),
    ...others.map((topic) => byTopic(topic)[0]).filter((v): v is ToyVideo => v !== undefined),
  ].slice(0, 4);
}

export function isFeedNarrowedTo(history: readonly VideoTopicId[], topic: VideoTopicId): boolean {
  const suggested = recommendedVideos(history);
  return suggested.filter((v) => v.topic === topic).length >= 3;
}

export function isFeedWidened(history: readonly VideoTopicId[]): boolean {
  const suggested = recommendedVideos(history);
  return new Set(suggested.map((v) => v.topic)).size >= 3;
}

/** Featured pages shown on the toy web start page. */
export const START_LINKS = [
  'frogs',
  'kites',
  'owls',
  'bees',
  'penguins',
  'whales',
  'stars',
  'volcanoes',
  'videos',
] as const;

export const TOY_WEB_PAGES = [
  { id: 'start', emoji: 'earth', links: START_LINKS },
  {
    id: 'frogs',
    emoji: 'frog',
    links: ['ponds', 'tadpoles', 'toads'],
    download: {
      name: 'Frog facts',
      text: 'Adult frogs eat insects and worms.\nThey catch bugs with sticky tongues.',
    },
    downloadEs: {
      name: 'Datos de ranas',
      text: 'Las ranas adultas comen insectos y gusanos.\nAtrapan bichos con sus lenguas pegajosas.',
    },
  },
  {
    id: 'ponds',
    emoji: 'water-drop',
    links: ['frogs', 'dragonflies', 'water-lilies'],
    download: {
      name: 'Pond list',
      text: 'Frogs\nTadpoles\nDragonflies\nWater lilies',
    },
    downloadEs: {
      name: 'Lista del estanque',
      text: 'Ranas\nRenacuajos\nLibélulas\nNenúfares',
    },
  },
  { id: 'tadpoles', emoji: 'fish', links: ['frogs', 'ponds'] },
  { id: 'toads', emoji: 'frog', links: ['frogs', 'gardens'] },
  { id: 'frog-hats', emoji: 'top-hat', links: ['start'] },
  { id: 'frog-toys', emoji: 'teddy-bear', links: ['start'] },
  { id: 'frog-songs', emoji: 'music-note', links: ['frogs', 'ponds'] },
  { id: 'dragonflies', emoji: 'butterfly', links: ['ponds', 'bees'] },
  { id: 'water-lilies', emoji: 'flower', links: ['ponds', 'frogs'] },
  {
    id: 'kites',
    emoji: 'kite',
    links: ['wind', 'clouds'],
    download: {
      name: 'Kite tips',
      text: 'Fly a kite in open space.\nStay far from trees and wires.',
    },
    downloadEs: {
      name: 'Consejos para cometas',
      text: 'Vuela una cometa en un lugar abierto.\nAléjate de árboles y cables.',
    },
  },
  { id: 'wind', emoji: 'wind', links: ['kites', 'clouds', 'sailboats'] },
  { id: 'clouds', emoji: 'cloud', links: ['wind', 'rain', 'rainbow'] },
  { id: 'rain', emoji: 'rain', links: ['clouds', 'rainbow', 'ponds'] },
  { id: 'rainbow', emoji: 'rainbow', links: ['rain', 'clouds'] },
  { id: 'rainbow-socks', emoji: 'socks', links: ['start'] },
  { id: 'sailboats', emoji: 'sailboat', links: ['wind', 'whales'] },
  {
    id: 'owls',
    emoji: 'owl',
    links: ['bats', 'stars'],
    download: {
      name: 'Owl facts',
      text: 'Owls can turn their heads far back.\nSoft feathers help them fly quietly.',
    },
    downloadEs: {
      name: 'Datos de búhos',
      text: 'Los búhos pueden girar mucho la cabeza.\nSus plumas suaves los ayudan a volar en silencio.',
    },
  },
  { id: 'bats', emoji: 'bat', links: ['owls', 'bees'] },
  {
    id: 'stars',
    emoji: 'star',
    links: ['moon', 'planets'],
    download: {
      name: 'Star facts',
      text: 'The Sun is our closest star.\nStars glow with their own light.',
    },
    downloadEs: {
      name: 'Datos de estrellas',
      text: 'El Sol es nuestra estrella más cercana.\nLas estrellas brillan con luz propia.',
    },
  },
  { id: 'moon', emoji: 'moon', links: ['stars', 'planets'] },
  { id: 'planets', emoji: 'planet', links: ['stars', 'moon'] },
  {
    id: 'bees',
    emoji: 'bee',
    links: ['flowers', 'gardens', 'dragonflies'],
    download: {
      name: 'Bee facts',
      text: 'Honeybees collect nectar and pollen.\nNectar is turned into honey.',
    },
    downloadEs: {
      name: 'Datos de abejas',
      text: 'Las abejas recogen néctar y polen.\nEl néctar se convierte en miel.',
    },
  },
  { id: 'bee-slippers', emoji: 'sneaker', links: ['start'] },
  { id: 'flowers', emoji: 'sunflower', links: ['bees', 'gardens'] },
  { id: 'gardens', emoji: 'seedling', links: ['flowers', 'bees', 'toads'] },
  {
    id: 'penguins',
    emoji: 'penguin',
    links: ['whales', 'icebergs'],
    download: {
      name: 'Penguin facts',
      text: 'Thick feathers trap warm air.\nBlubber keeps penguins warm at sea.',
    },
    downloadEs: {
      name: 'Datos de pingüinos',
      text: 'Sus plumas gruesas atrapan aire tibio.\nLa grasa los mantiene calientes en el mar.',
    },
  },
  { id: 'penguin-mugs', emoji: 'present', links: ['start'] },
  {
    id: 'whales',
    emoji: 'whale',
    links: ['penguins', 'sailboats', 'icebergs'],
    download: {
      name: 'Whale facts',
      text: 'Blue whales are the biggest animals.\nThey eat tiny sea animals called krill.',
    },
    downloadEs: {
      name: 'Datos de ballenas',
      text: 'Las ballenas azules son los animales más grandes.\nComen pequeños animales del mar llamados kril.',
    },
  },
  { id: 'whale-pillows', emoji: 'bed', links: ['start'] },
  { id: 'icebergs', emoji: 'snowflake', links: ['penguins', 'whales'] },
  { id: 'pond-stickers', emoji: 'sparkles', links: ['start'] },
  { id: 'volcanoes', emoji: 'volcano', links: ['rocks', 'islands'] },
  { id: 'rocks', emoji: 'rock', links: ['volcanoes', 'islands'] },
  { id: 'islands', emoji: 'island', links: ['volcanoes', 'whales'] },
  { id: 'sand', emoji: 'beach', links: ['islands', 'rocks'] },
  { id: 'videos', emoji: 'tv', links: ['start'] },
] as const satisfies readonly ToyWebPage[];

export type ToyWebPageId = (typeof TOY_WEB_PAGES)[number]['id'];

export const TOY_WEB_SEARCH_TOPICS = [
  {
    id: 'frogs',
    keywords: ['frogs', 'frog', 'what do frogs eat', 'frog food'],
    esKeywords: ['ranas', 'rana', 'que comen las ranas', 'comida de rana'],
    helpful: 'frogs',
    ad: 'frog-hats',
    others: ['frog-toys', 'frog-songs'],
  },
  {
    id: 'bees',
    keywords: ['bees', 'bee', 'honeybees', 'honeybee'],
    esKeywords: ['abejas', 'abeja', 'abeja de miel', 'miel'],
    helpful: 'bees',
    ad: 'bee-slippers',
    others: ['flowers', 'gardens'],
  },
  {
    id: 'whales',
    keywords: ['whales', 'whale', 'blue whales', 'blue whale'],
    esKeywords: ['ballenas', 'ballena', 'ballenas azules', 'ballena azul'],
    helpful: 'whales',
    ad: 'whale-pillows',
    others: ['penguins', 'sailboats'],
  },
  {
    id: 'penguins',
    keywords: ['penguins', 'penguin'],
    esKeywords: ['pinguinos', 'pinguino'],
    helpful: 'penguins',
    ad: 'penguin-mugs',
    others: ['icebergs', 'whales'],
  },
  {
    id: 'tadpoles',
    keywords: ['tadpoles', 'tadpole'],
    esKeywords: ['renacuajos', 'renacuajo'],
    helpful: 'tadpoles',
    ad: 'pond-stickers',
    others: ['ponds', 'water-lilies'],
  },
  {
    id: 'rainbows',
    keywords: ['rainbows', 'rainbow'],
    esKeywords: ['arcoiris', 'arco iris'],
    helpful: 'rainbow',
    ad: 'rainbow-socks',
    others: ['clouds', 'rain'],
  },
] as const satisfies readonly ToyWebSearchTopic[];

/** Folds case and diacritics so typed Spanish matches whether or not the child adds accents. */
function foldWebText(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const SPANISH_PAGE_ALIASES: Readonly<Record<string, ToyWebPageId>> = {
  inicio: 'start',
  ranas: 'frogs',
  rana: 'frogs',
  estanques: 'ponds',
  estanque: 'ponds',
  renacuajos: 'tadpoles',
  renacuajo: 'tadpoles',
  sapos: 'toads',
  sapo: 'toads',
  libelulas: 'dragonflies',
  libelula: 'dragonflies',
  nenufares: 'water-lilies',
  nenufar: 'water-lilies',
  cometas: 'kites',
  cometa: 'kites',
  viento: 'wind',
  nubes: 'clouds',
  nube: 'clouds',
  lluvia: 'rain',
  arcoiris: 'rainbow',
  'arco-iris': 'rainbow',
  veleros: 'sailboats',
  velero: 'sailboats',
  buhos: 'owls',
  buho: 'owls',
  murcielagos: 'bats',
  murcielago: 'bats',
  estrellas: 'stars',
  estrella: 'stars',
  luna: 'moon',
  'la-luna': 'moon',
  planetas: 'planets',
  planeta: 'planets',
  abejas: 'bees',
  abeja: 'bees',
  flores: 'flowers',
  flor: 'flowers',
  jardines: 'gardens',
  jardin: 'gardens',
  pinguinos: 'penguins',
  pinguino: 'penguins',
  ballenas: 'whales',
  ballena: 'whales',
  icebergs: 'icebergs',
  iceberg: 'icebergs',
  volcanes: 'volcanoes',
  volcan: 'volcanoes',
  rocas: 'rocks',
  roca: 'rocks',
  islas: 'islands',
  isla: 'islands',
  arena: 'sand',
  videos: 'videos',
  video: 'videos',
};

export type ToyWebSearchTopicId = (typeof TOY_WEB_SEARCH_TOPICS)[number]['id'];

/** Pages that carry a downloadable note, used by the download step of the lesson. */
export const DOWNLOADABLE_PAGES: readonly ToyWebPageId[] = TOY_WEB_PAGES.filter((page) => 'download' in page).map(
  (page) => page.id,
);

const PAGE_BY_ID = new Map<string, ToyWebPage>(TOY_WEB_PAGES.map((page) => [page.id, page]));
const TOPIC_BY_ID = new Map<string, ToyWebSearchTopic>(TOY_WEB_SEARCH_TOPICS.map((topic) => [topic.id, topic]));

export function getToyWebPage(pageId: string): ToyWebPage | undefined {
  return PAGE_BY_ID.get(pageId);
}

export function getSearchTopic(topicId: string): ToyWebSearchTopic | undefined {
  return TOPIC_BY_ID.get(topicId);
}

function isToyWebPageId(pageId: string): pageId is ToyWebPageId {
  return PAGE_BY_ID.has(pageId);
}

export function searchPageId(topicId: string): string {
  return `${SEARCH_PREFIX}${topicId}`;
}

export function searchTopicFromPageId(pageId: string): ToyWebSearchTopic | undefined {
  if (!pageId.startsWith(SEARCH_PREFIX)) return undefined;
  return TOPIC_BY_ID.get(pageId.slice(SEARCH_PREFIX.length));
}

export function isValidBrowserLocation(pageId: string): boolean {
  if (isToyWebPageId(pageId)) return true;
  if (pageId.startsWith(SEARCH_PREFIX)) return searchTopicFromPageId(pageId) !== undefined;
  if (pageId.startsWith(NOT_FOUND_PREFIX)) return pageId.length > NOT_FOUND_PREFIX.length;
  return false;
}

/** True when a string looks like a real web address, which the toy web refuses politely. */
export function looksLikeRealAddress(input: string): boolean {
  const lower = input.trim().toLowerCase();
  return (
    lower.includes('://') ||
    lower.startsWith('www.') ||
    lower.startsWith('http:') ||
    lower.startsWith('https:') ||
    /\.[a-z]{2,}\b/.test(lower)
  );
}

const SEARCH_PREFIX_ES = 'buscar:';

const SPANISH_PAGE_LABELS: Readonly<Record<ToyWebPageId, string>> = {
  start: 'inicio',
  frogs: 'ranas',
  ponds: 'estanques',
  tadpoles: 'renacuajos',
  toads: 'sapos',
  'frog-hats': 'gorras-de-rana',
  'frog-toys': 'ranas-de-juguete',
  'frog-songs': 'cantos-de-rana',
  dragonflies: 'libélulas',
  'water-lilies': 'nenúfares',
  kites: 'cometas',
  wind: 'viento',
  clouds: 'nubes',
  rain: 'lluvia',
  rainbow: 'arcoíris',
  'rainbow-socks': 'calcetines-de-arcoíris',
  sailboats: 'veleros',
  owls: 'búhos',
  bats: 'murciélagos',
  stars: 'estrellas',
  moon: 'la-luna',
  planets: 'planetas',
  bees: 'abejas',
  'bee-slippers': 'pantuflas-de-abeja',
  flowers: 'flores',
  gardens: 'jardines',
  penguins: 'pingüinos',
  'penguin-mugs': 'tazas-de-pingüino',
  whales: 'ballenas',
  'whale-pillows': 'almohadas-de-ballena',
  icebergs: 'icebergs',
  'pond-stickers': 'calcomanías-de-estanque',
  volcanoes: 'volcanes',
  rocks: 'rocas',
  islands: 'islas',
  sand: 'arena',
  videos: 'videos',
};

const SPANISH_TOPIC_LABELS: Readonly<Record<ToyWebSearchTopicId, string>> = {
  frogs: 'ranas',
  bees: 'abejas',
  whales: 'ballenas',
  penguins: 'pingüinos',
  tadpoles: 'renacuajos',
  rainbows: 'arcoíris',
};

/** Formats an internal toy web location as a readable address in the active language. */
export function formatToyAddress(pageId: string, locale: Locale): string {
  if (locale !== 'es') return pageId;
  if (pageId.startsWith(SEARCH_PREFIX)) {
    const topicId = pageId.slice(SEARCH_PREFIX.length);
    const label = (SPANISH_TOPIC_LABELS as Readonly<Record<string, string>>)[topicId];
    return label === undefined ? `${SEARCH_PREFIX_ES}${topicId}` : `${SEARCH_PREFIX_ES}${label}`;
  }
  if (pageId.startsWith(NOT_FOUND_PREFIX)) return '';
  return (SPANISH_PAGE_LABELS as Readonly<Record<string, string>>)[pageId] ?? pageId;
}

/** Resolves text typed in the toy address bar to a bundled page, search page, or polite missing state. */
export function resolveToyAddress(raw: string, options?: { readonly preferSearch?: boolean }): string {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === '') return START_PAGE_ID;
  if (looksLikeRealAddress(cleaned)) return `${NOT_FOUND_PREFIX}outside`;
  const folded = foldWebText(raw);
  if (cleaned.startsWith(SEARCH_PREFIX)) {
    const topic = TOPIC_BY_ID.get(cleaned.slice(SEARCH_PREFIX.length));
    return topic === undefined ? `${NOT_FOUND_PREFIX}unknown` : searchPageId(topic.id);
  }
  if (folded.startsWith(SEARCH_PREFIX_ES)) {
    const query = folded.slice(SEARCH_PREFIX_ES.length).trim();
    const topic = TOY_WEB_SEARCH_TOPICS.find((each) => (each.esKeywords as readonly string[]).includes(query));
    return topic === undefined ? `${NOT_FOUND_PREFIX}unknown` : searchPageId(topic.id);
  }
  const slug = cleaned.replaceAll(/\s+/g, '-');
  const foldedSlug = folded.replaceAll(/\s+/g, '-');
  const topic = TOY_WEB_SEARCH_TOPICS.find(
    (each) =>
      (each.keywords as readonly string[]).includes(cleaned) || (each.esKeywords as readonly string[]).includes(folded),
  );
  if (options?.preferSearch === true && topic !== undefined) return searchPageId(topic.id);
  if (PAGE_BY_ID.has(slug)) return slug;
  const esAlias = SPANISH_PAGE_ALIASES[folded] ?? SPANISH_PAGE_ALIASES[foldedSlug];
  if (esAlias !== undefined) return esAlias;
  for (const [id, label] of Object.entries(SPANISH_PAGE_LABELS)) {
    if (foldWebText(label) === foldedSlug) return id;
  }
  if (topic !== undefined) return searchPageId(topic.id);
  return `${NOT_FOUND_PREFIX}unknown`;
}

/** Orders the four search results deterministically from `seed` so the helpful page moves around. */
export interface OrderedSearchResult {
  readonly pageId: string;
  readonly kind: 'helpful' | 'ad' | 'other';
}

export function orderedSearchResults(topic: ToyWebSearchTopic, seed: number): OrderedSearchResult[] {
  const items: OrderedSearchResult[] = [
    { pageId: topic.helpful, kind: 'helpful' },
    { pageId: topic.ad, kind: 'ad' },
    { pageId: topic.others[0], kind: 'other' },
    { pageId: topic.others[1], kind: 'other' },
  ];
  // Simple deterministic Fisher-Yates using mulberry32 step so this module stays standalone.
  let state = (seed | 0) + 0x6d2b79f5;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(next() * (index + 1));
    const current = items[index];
    const other = items[swap];
    if (current !== undefined && other !== undefined) {
      items[index] = other;
      items[swap] = current;
    }
  }
  return items;
}
