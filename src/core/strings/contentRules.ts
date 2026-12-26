/**
 * Words a child must never see or hear. Hard rule 4 bans rewards, pressure to keep playing, and
 * characters who scold or show disappointment. Hard rule 2 bans the names of the two reference
 * apps; this catches only the obvious case.
 *
 * Each rule matches whole words, ignoring case. A string that uses a word honestly, such as the
 * star shape, lists the rule id in its `allow` field.
 */

type ContentRuleCategory = 'reward' | 'pressure' | 'scolding' | 'reference-app';

interface ContentRule {
  readonly category: ContentRuleCategory;
  /** Whole-word alternatives, already lower case. Spaces match any run of whitespace or hyphens. */
  readonly words: readonly string[];
}

export const CONTENT_RULES = {
  // Reward and score mechanics.
  star: { category: 'reward', words: ['star', 'stars', 'superstar', 'gold star'] },
  point: { category: 'reward', words: ['point', 'points'] },
  badge: { category: 'reward', words: ['badge', 'badges'] },
  streak: { category: 'reward', words: ['streak', 'streaks'] },
  score: { category: 'reward', words: ['score', 'scores', 'high score', 'scoreboard'] },
  leaderboard: { category: 'reward', words: ['leaderboard', 'leaderboards', 'ranking', 'rank'] },
  'level-up': { category: 'reward', words: ['level up', 'levelled up', 'leveled up', 'next level'] },
  trophy: { category: 'reward', words: ['trophy', 'trophies', 'medal', 'medals'] },
  prize: { category: 'reward', words: ['prize', 'prizes', 'reward', 'rewards', 'bonus', 'jackpot'] },
  // Phrases, not single words: "earn" is honest in the money lessons.
  winning: {
    category: 'reward',
    words: [
      'you win',
      'you won',
      'you have won',
      "you've won",
      'winner',
      'champion',
      'you earned',
      "you've earned",
      'you have earned',
    ],
  },
  currency: { category: 'reward', words: ['coin', 'coins', 'gem', 'gems', 'xp'] },
  unlock: { category: 'reward', words: ['unlock', 'unlocked', 'unlocks'] },
  // Pressure to hurry or to keep playing.
  countdown: { category: 'pressure', words: ['countdown', 'time is up', "time's up", 'times up', 'hurry'] },
  // A clock running against the child. "Twenty seconds" of hand washing is not one.
  'time-pressure': {
    category: 'pressure',
    words: [
      'seconds left',
      'minutes left',
      'time left',
      'running out of time',
      'time is running out',
      'beat the clock',
      'last chance',
    ],
  },
  'keep-playing': {
    category: 'pressure',
    words: ['keep playing', 'keep going', "don't stop", 'dont stop', 'one more', 'play more', 'come back'],
  },
  // Holding a child who is leaving. "Play again" stays: it is one of two equal choices.
  'stay-longer': {
    category: 'pressure',
    words: [
      'leave yet',
      'go yet',
      "don't leave me",
      'do not leave me',
      'stay and play',
      'play tomorrow',
      'play again tomorrow',
      'see you tomorrow',
      'miss you',
    ],
  },
  // Scolding, disappointment, and verdicts on the child.
  wrong: { category: 'scolding', words: ['wrong', 'incorrect', 'mistake', 'fail', 'failed', 'failure'] },
  disappointment: {
    category: 'scolding',
    words: ['oh no', 'uh oh', 'too bad', 'too slow', 'bad', 'try harder', 'not good', 'disappointed', 'sad'],
  },
  losing: {
    category: 'scolding',
    words: ['you lose', 'you lost', 'loser', 'game over', 'you missed', 'silly', 'stupid'],
  },
  // Hard rule 2: the two apps this one must not copy, and their mascot.
  'reference-app': { category: 'reference-app', words: ['gcompris', 'tux paint', 'tuxpaint', 'tux'] },
  // A reference app's own name for one of its tools. Tux Paint calls its effects "Magic", so the
  // paint studio says "Effects". A real object, such as the magic wand stamp, allows it.
  'reference-tool': { category: 'reference-app', words: ['magic'] },
} as const satisfies Readonly<Record<string, ContentRule>>;

export type ContentRuleId = keyof typeof CONTENT_RULES;

function isContentRuleId(value: string): value is ContentRuleId {
  return Object.hasOwn(CONTENT_RULES, value);
}

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

const RULE_IDS: readonly ContentRuleId[] = Object.keys(CONTENT_RULES).filter(isContentRuleId);

const RULE_PATTERNS: ReadonlyMap<ContentRuleId, RegExp> = new Map(
  RULE_IDS.map((id) => {
    const alternatives = CONTENT_RULES[id].words.map((word) => escapeRegExp(word).replaceAll(' ', String.raw`[\s-]+`));
    // Letters, digits, and apostrophes count as word characters, so "star" does not match "start"
    // and "bad" does not match "badger", while "star!" and "stars." still match.
    return [id, new RegExp(String.raw`(?<![\p{L}\p{N}'])(?:${alternatives.join('|')})(?![\p{L}\p{N}'])`, 'iu')];
  }),
);

/** Ids of every content rule the text breaks. Curly apostrophes count as straight ones. */
export function contentRulesMatched(text: string): ContentRuleId[] {
  const plain = text.replaceAll(/[‘’ʼ]/g, "'");
  return RULE_IDS.filter((id) => RULE_PATTERNS.get(id)?.test(plain) === true);
}

/**
 * Spanish content rules mirroring `CONTENT_RULES` for Latin American Spanish translations.
 * Hard rule 4 bans rewards, pressure to keep playing, and scolding; hard rule 2 bans the two
 * reference apps and Tux Paint's "magic" tool name.
 */
export const CONTENT_RULES_ES = {
  star: { category: 'reward', words: ['estrella', 'estrellas', 'superestrella', 'estrella dorada'] },
  point: { category: 'reward', words: ['punto', 'puntos'] },
  badge: { category: 'reward', words: ['insignia', 'insignias'] },
  streak: { category: 'reward', words: ['racha', 'rachas'] },
  score: { category: 'reward', words: ['puntaje', 'puntajes', 'puntuación', 'marcador'] },
  leaderboard: { category: 'reward', words: ['tabla de clasificación', 'clasificación', 'ranking'] },
  'level-up': {
    category: 'reward',
    words: ['subir de nivel', 'subiste de nivel', 'siguiente nivel', 'nuevo nivel'],
  },
  trophy: { category: 'reward', words: ['trofeo', 'trofeos', 'medalla', 'medallas'] },
  prize: { category: 'reward', words: ['premio', 'premios', 'recompensa', 'recompensas', 'bono', 'bonificación'] },
  winning: {
    category: 'reward',
    words: ['ganaste', 'has ganado', 'ganador', 'ganadora', 'campeón', 'campeona', 'te ganaste'],
  },
  currency: { category: 'reward', words: ['moneda', 'monedas', 'gema', 'gemas', 'xp'] },
  unlock: { category: 'reward', words: ['desbloquear', 'desbloqueado', 'desbloqueada', 'desbloqueaste'] },
  countdown: {
    category: 'pressure',
    words: ['cuenta regresiva', 'se acabó el tiempo', 'apúrate', 'apurate', 'date prisa', 'rápido'],
  },
  'time-pressure': {
    category: 'pressure',
    words: [
      'segundos restantes',
      'minutos restantes',
      'tiempo restante',
      'poco tiempo',
      'se acaba el tiempo',
      'última oportunidad',
      'ultima oportunidad',
    ],
  },
  'keep-playing': {
    category: 'pressure',
    words: ['sigue jugando', 'no pares', 'no te detengas', 'uno más', 'una más', 'juega más', 'vuelve pronto'],
  },
  'stay-longer': {
    category: 'pressure',
    words: [
      'te vayas todavía',
      'no te vayas',
      'no me dejes',
      'quédate a jugar',
      'quedate a jugar',
      'juega mañana',
      'nos vemos mañana',
      'te extraño',
    ],
  },
  wrong: {
    category: 'scolding',
    words: ['incorrecto', 'incorrecta', 'equivocado', 'equivocada', 'error', 'fallo', 'fallaste', 'mal'],
  },
  disappointment: {
    category: 'scolding',
    words: [
      'ay no',
      'oh no',
      'qué mal',
      'qué lástima',
      'que lastima',
      'muy lento',
      'demasiado lento',
      'malo',
      'mala',
      'esfuérzate más',
      'no está bien',
      'decepcionado',
      'decepcionada',
      'triste',
    ],
  },
  losing: {
    category: 'scolding',
    words: ['perdiste', 'perdedor', 'perdedora', 'fin del juego', 'tonto', 'tonta', 'bobo', 'boba'],
  },
  'reference-app': { category: 'reference-app', words: ['gcompris', 'tux paint', 'tuxpaint', 'tux'] },
  'reference-tool': { category: 'reference-app', words: ['magia', 'mágico', 'mágica', 'mágicos', 'mágicas'] },
} as const satisfies Readonly<Record<string, ContentRule>>;

export type SpanishContentRuleId = keyof typeof CONTENT_RULES_ES;

function isSpanishContentRuleId(value: string): value is SpanishContentRuleId {
  return Object.hasOwn(CONTENT_RULES_ES, value);
}

const ES_RULE_IDS: readonly SpanishContentRuleId[] = Object.keys(CONTENT_RULES_ES).filter(isSpanishContentRuleId);

const ES_RULE_PATTERNS: ReadonlyMap<SpanishContentRuleId, RegExp> = new Map(
  ES_RULE_IDS.map((id) => {
    const alternatives = CONTENT_RULES_ES[id].words.map((word) =>
      escapeRegExp(word).replaceAll(' ', String.raw`[\s-]+`),
    );
    return [id, new RegExp(String.raw`(?<![\p{L}\p{N}'])(?:${alternatives.join('|')})(?![\p{L}\p{N}'])`, 'iu')];
  }),
);

/** Ids of every Spanish content rule the text breaks. */
export function spanishContentRulesMatched(text: string): SpanishContentRuleId[] {
  const plain = text.replaceAll(/[‘’ʼ]/g, "'");
  return ES_RULE_IDS.filter((id) => ES_RULE_PATTERNS.get(id)?.test(plain) === true);
}
