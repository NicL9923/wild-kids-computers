import { describe, expect, it } from 'vitest';
import { canonicalPairKey, checkDone, createFindEveryWayState, tryWay } from './findEveryWay.ts';

describe('findEveryWay', () => {
  it('rejects empty or duplicate expected ids', () => {
    expect(() => createFindEveryWayState([])).toThrow('at least one expected way');
    expect(() => createFindEveryWayState(['a', 'a'])).toThrow('unique');
  });

  it('tracks found ways without auto-completing until the child says they are done', () => {
    let state = createFindEveryWayState(['1+4', '2+3']);
    const first = tryWay(state, '1+4');
    expect(first.result).toBe('found');
    state = first.state;
    expect(state.foundIds).toEqual(['1+4']);
    expect(state.completed).toBe(false);

    const dup = tryWay(state, '1+4');
    expect(dup.result).toBe('already-found');
    expect(dup.state).toEqual(state);

    const wrong = tryWay(state, '1+3');
    expect(wrong.result).toBe('not-valid');
    expect(wrong.state).toEqual(state);

    const second = tryWay(state, '2+3');
    expect(second.result).toBe('found');
    state = second.state;
    expect(state.completed).toBe(false);

    const done = checkDone(state);
    expect(done.result).toBe('complete');
    expect(done.state.completed).toBe(true);

    expect(tryWay(done.state, '1+4').result).toBe('already-complete');
  });

  it('gives one gentle hint on an early check, then reveals that way on a second check', () => {
    let state = createFindEveryWayState(['1+5', '2+4', '3+3']);
    state = tryWay(state, '1+5').state;

    const firstCheck = checkDone(state);
    expect(firstCheck.result).toBe('hint');
    if (firstCheck.result !== 'hint') throw new Error('Expected hint');
    expect(firstCheck.missingId).toBe('2+4');
    expect(firstCheck.state.hintedId).toBe('2+4');
    expect(firstCheck.state.revealedId).toBeNull();

    const secondCheck = checkDone(firstCheck.state);
    expect(secondCheck.result).toBe('reveal');
    if (secondCheck.result !== 'reveal') throw new Error('Expected reveal');
    expect(secondCheck.missingId).toBe('2+4');
    expect(secondCheck.state.revealedId).toBe('2+4');

    // Finding the hinted way clears the hint and moves cleanly to the next unfound way if checked early.
    const foundHinted = tryWay(secondCheck.state, '2+4');
    expect(foundHinted.result).toBe('found');
    expect(foundHinted.state.hintedId).toBeNull();
    expect(foundHinted.state.revealedId).toBeNull();

    const nextHint = checkDone(foundHinted.state);
    expect(nextHint.result).toBe('hint');
    if (nextHint.result !== 'hint') throw new Error('Expected hint');
    expect(nextHint.missingId).toBe('3+3');

    const finish = checkDone(tryWay(nextHint.state, '3+3').state);
    expect(finish.result).toBe('complete');
  });

  it('canonicalizes commutative pairs identically regardless of order', () => {
    expect(canonicalPairKey(3, 7)).toBe('3+7');
    expect(canonicalPairKey(7, 3)).toBe('3+7');
    expect(canonicalPairKey(5, 5)).toBe('5+5');
  });
});
