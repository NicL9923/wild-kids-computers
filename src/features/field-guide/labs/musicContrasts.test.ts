import { describe, expect, it } from 'vitest';
import { MAX_PEAK } from '../../../audio/sfx/synth.ts';
import { FakeAudioContext } from '../../../audio/testing/fakeAudioContext.ts';
import { BANDS } from '../../../core/bands.ts';
import { buildContrastRounds, melodyPitchesFor, playContrastPart, playContrastSound } from './musicContrasts.ts';

describe('melodyPitchesFor', () => {
  it('uses wide C-G-high C spacing for ages 3 to 5 and five notes for older bands', () => {
    const young = melodyPitchesFor('band-3-5');
    const [c4 = 0, g4 = 0, c5 = 0] = young;
    expect(young).toEqual([261.63, 392, 523.25]);
    expect(g4 / c4).toBeGreaterThan(1.4);
    expect(c5 / g4).toBeGreaterThan(1.3);

    expect(melodyPitchesFor('band-6-8')).toHaveLength(5);
    expect(melodyPitchesFor('band-9-12')).toHaveLength(5);
    expect(melodyPitchesFor('band-13-17')).toHaveLength(5);
  });
});

describe('buildContrastRounds', () => {
  it('covers all four contrasts for ages 3-5 and adds instruments for ages 6+', () => {
    for (const band of BANDS) {
      for (let seed = 0; seed < 30; seed += 1) {
        const rounds = buildContrastRounds(band, seed);
        const kinds = new Set(rounds.map((r) => r.kind));
        expect(kinds.has('pitch')).toBe(true);
        expect(kinds.has('volume')).toBe(true);
        expect(kinds.has('tempo')).toBe(true);
        expect(kinds.has('same-diff')).toBe(true);
        expect(kinds.has('instrument')).toBe(band !== 'band-3-5');

        const violations: string[] = [];
        for (let i = 0; i < rounds.length; i += 1) {
          const round = rounds[i];
          if (!round) continue;
          if (i > 0 && round.id === rounds[i - 1]?.id) violations.push(`repeat ${round.id}`);
          const optionIds = round.options.map((o) => o.id);
          if (new Set(optionIds).size !== optionIds.length) violations.push(`dup options ${round.id}`);
          if (optionIds.filter((id) => id === round.answer).length !== 1) violations.push(`missing answer ${round.id}`);
          if (round.options.length !== (round.kind === 'instrument' ? 3 : 2)) violations.push(`bad count ${round.id}`);

          const { sound } = round;
          const matchesTruth =
            sound.kind === 'pitch'
              ? sound.secondHz > sound.firstHz === (round.answer === 'higher')
              : sound.kind === 'volume'
                ? sound.secondGain > sound.firstGain === (round.answer === 'louder')
                : sound.kind === 'tempo'
                  ? sound.secondMs < sound.firstMs === (round.answer === 'faster')
                  : sound.kind === 'same-diff'
                    ? (sound.firstNotes.length === sound.secondNotes.length &&
                        sound.firstNotes.every((hz, idx) => hz === sound.secondNotes[idx])) ===
                      (round.answer === 'same')
                    : sound.voice === round.answer;
          if (!matchesTruth) violations.push(`untruthful sound ${round.id}`);
        }
        expect(violations).toEqual([]);
      }
    }
  });

  it('uses clearly distinct ear-relevant ratios for pitch, loudness, and tempo', () => {
    const violations: string[] = [];
    for (const band of BANDS) {
      const rounds = buildContrastRounds(band, 7);
      for (const round of rounds) {
        const { sound } = round;
        if (sound.kind === 'pitch') {
          const ratio = Math.max(sound.firstHz, sound.secondHz) / Math.min(sound.firstHz, sound.secondHz);
          const minRatio = band === 'band-3-5' ? 1.9 : 1.5;
          if (ratio < minRatio) violations.push(`${band} ${round.id} pitch ratio ${ratio}`);
        } else if (sound.kind === 'volume') {
          const loud = Math.max(sound.firstGain, sound.secondGain);
          const soft = Math.min(sound.firstGain, sound.secondGain);
          const dbDiff = 20 * Math.log10(loud / soft);
          if (loud > MAX_PEAK || soft <= 0.02 || dbDiff < 14) {
            violations.push(`${band} ${round.id} volume ${soft}->${loud} (${dbDiff.toFixed(1)} dB)`);
          }
        } else if (sound.kind === 'tempo') {
          const ratio = Math.max(sound.firstMs, sound.secondMs) / Math.min(sound.firstMs, sound.secondMs);
          if (ratio < 2.2) violations.push(`${band} ${round.id} tempo ratio ${ratio}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('synthesizes full pairs and individual parts cleanly and stops when disconnected', () => {
    const rounds = buildContrastRounds('band-6-8', 42);
    for (const round of rounds) {
      const fake = new FakeAudioContext();
      const handle = playContrastSound(fake.asAudioContext(), round.sound, 0.8);
      expect(handle.durationMs).toBeGreaterThan(500);
      expect(handle.secondStartMs === null).toBe(round.sound.kind === 'instrument');
      expect(fake.oscillators.length).toBeGreaterThan(0);
      handle.stop();
      expect(fake.gains[0]?.output).toBeUndefined();

      const partFake = new FakeAudioContext();
      const firstPart = playContrastPart(partFake.asAudioContext(), round.sound, 'first', 0.8);
      expect(firstPart.durationMs).toBeGreaterThan(300);
      expect(partFake.oscillators.length).toBeGreaterThan(0);
      firstPart.stop();
    }
  });
});
