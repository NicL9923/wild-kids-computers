import { describe, expect, it } from 'vitest';
import { spanishContentRulesMatched } from './contentRules.ts';
import { defineStrings } from './defineStrings.ts';
import { defineTranslations } from './defineTranslations.ts';
import { joinSpoken } from './joinSpoken.ts';
import { detectPreferredLocale, orderedLocales } from './locale.ts';
import { VOICE_PROFILE, VOICE_PROFILE_ES, voiceClipName, voiceProfileFor } from './voice.ts';

describe('locale detection', () => {
  it('picks the first supported language from the device list', () => {
    expect(detectPreferredLocale(['es-MX', 'en-US'])).toBe('es');
    expect(detectPreferredLocale(['es_419'])).toBe('es');
    expect(detectPreferredLocale(['fr-FR', 'es-CO'])).toBe('es');
    expect(detectPreferredLocale(['en-GB', 'es-MX'])).toBe('en');
    expect(detectPreferredLocale(['fr-FR'])).toBe('en');
    expect(detectPreferredLocale(undefined)).toBe('en');
  });

  it('orders choices with the preferred language first', () => {
    expect(orderedLocales('es')).toEqual(['es', 'en']);
    expect(orderedLocales('en')).toEqual(['en', 'es']);
  });
});

function callUnsafe(english: unknown, entries: unknown): unknown {
  return Reflect.apply(defineTranslations, undefined, ['es', english, entries]);
}

describe('defineTranslations', () => {
  const sample = defineStrings('sample-ns', {
    hello: { text: 'Hello' },
    label: { text: 'Label', silent: 'parent' },
  });

  it('rejects missing keys, extra keys, empty text, placeholders, and speech on silent strings', () => {
    expect(() => callUnsafe(sample, { hello: { text: 'Hola' } })).toThrow('missing');
    expect(() =>
      callUnsafe(sample, {
        hello: { text: 'Hola' },
        label: { text: 'Etiqueta' },
        extra: { text: 'Extra' },
      }),
    ).toThrow('extra');
    expect(() =>
      defineTranslations('es', sample, {
        hello: { text: '   ' },
        label: { text: 'Etiqueta' },
      }),
    ).toThrow('empty');
    expect(() =>
      defineTranslations('es', sample, {
        hello: { text: 'Hola {name}' },
        label: { text: 'Etiqueta' },
      }),
    ).toThrow('placeholders');
    expect(() =>
      callUnsafe(sample, {
        hello: { text: 'Hola' },
        label: { text: 'Etiqueta', speech: 'Etiqueta' },
      }),
    ).toThrow('silent');
  });
});

describe('joinSpoken in Spanish', () => {
  it('keeps opening inverted punctuation and adds period when missing', () => {
    expect(joinSpoken(['¿Qué es esto?'], 'es')).toBe('¿Qué es esto?');
    expect(joinSpoken(['¡Hola! ¿Me escuchas?'], 'es')).toBe('¡Hola! ¿Me escuchas?');
    expect(joinSpoken(['Elige un juego'], 'es')).toBe('Elige un juego.');
    expect(joinSpoken(['Habilidades de computadora', 'Elige un juego.'], 'es')).toBe(
      'Habilidades de computadora. Elige un juego.',
    );
  });
});

describe('Spanish voice profile and content rules', () => {
  it('uses ef_dora for Spanish and leaves English profile untouched', () => {
    expect(voiceProfileFor('en')).toBe(VOICE_PROFILE);
    expect(voiceProfileFor('es')).toBe(VOICE_PROFILE_ES);
    expect(VOICE_PROFILE_ES.voice).toBe('ef_dora');
    expect(voiceClipName('Hola.', VOICE_PROFILE_ES)).not.toBe(voiceClipName('Hola.', VOICE_PROFILE));
  });

  it('catches reward, pressure, scolding, and reference-app words in Spanish', () => {
    expect(spanishContentRulesMatched('¡Ganaste una estrella!')).toEqual(expect.arrayContaining(['winning', 'star']));
    expect(spanishContentRulesMatched('Apúrate, se acabó el tiempo.')).toContain('countdown');
    expect(spanishContentRulesMatched('Incorrecto, qué lástima.')).toEqual(
      expect.arrayContaining(['wrong', 'disappointment']),
    );
    expect(spanishContentRulesMatched('Efectos de magia')).toContain('reference-tool');
    expect(spanishContentRulesMatched('Toca una cápsula de semillas para reventarla.')).toEqual([]);
  });
});
