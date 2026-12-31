// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { offerScreenKeys, resetInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { screenKit } from '../harness/screenKit.ts';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';
import WakeChargeSleepActivity from './WakeChargeSleepActivity.tsx';

afterEach(() => {
  cleanup();
  resetInputKind();
});

function plugIn(plug: HTMLElement): void {
  fireEvent.keyDown(plug, { key: 'Enter' });
  fireEvent.keyDown(plug, { key: 'Enter' });
}

describe('Wake, charge, and sleep on tablet', () => {
  it('names Sleep and its icon when Sleep and Shut down replace the top button (band-6-8, d2, seed 1)', async () => {
    offerScreenKeys();
    const level = generateLevel(1, 2, 'band-6-8');
    expect(level.offerShutDown).toBe(true);
    expect(level.finalAction).toBe('sleep');
    const made = screenKit('wake-charge-sleep');
    const view = render(<WakeChargeSleepActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
    const find = (selector: string) => view.container.querySelector<HTMLButtonElement>(selector);

    // Wake the tablet using its top edge button.
    const wakeBtn = find('[data-wake-button]');
    if (wakeBtn === null) throw new Error('no wake button');
    fireEvent.click(wakeBtn);

    // Plug in the charger with the keyboard (Enter picks up, Enter drops on the socket).
    const plug = find('[data-plug]');
    if (plug === null) throw new Error('no charger controls');
    plugIn(plug);
    await act(async () => {
      made.scheduler.advance(900);
      await Promise.resolve();
      await Promise.resolve();
    });

    // In finish phase with Sleep and Shut down shown, the edge button is gone.
    expect(find('.wcs-edge-button')).toBeNull();
    expect(find('[data-sleep-button]')).not.toBeNull();
    expect(find('[data-shutdown-button]')).not.toBeNull();
    expect(made.heard.instruction).not.toEqual([strings.sleepTablet.id]);
    const instructionText = made.heard.instruction.map((id) => {
      const entry = Object.values(strings).find((each) => each.id === id);
      return entry?.text ?? id;
    });
    expect(instructionText.join(' ').toLowerCase()).toContain('sleep');
    expect(instructionText.join(' ').toLowerCase()).toContain('moon');

    // Tapping Shut down nudges toward Sleep and its icon, never the missing top button.
    const shutDown = find('[data-shutdown-button]');
    if (shutDown === null) throw new Error('no shut down button');
    fireEvent.click(shutDown);
    const lastSaid = made.heard.said.at(-1);
    expect(lastSaid).not.toBe(strings.nudgeSleepTablet.id);
    const nudgeText = Object.values(strings).find((each) => each.id === lastSaid)?.text ?? lastSaid ?? '';
    expect(nudgeText.toLowerCase()).toContain('sleep');
    expect(nudgeText.toLowerCase()).toContain('moon');
  });

  it('keeps the top button prompt for tablet rounds without Shut down (band-3-5, d1)', async () => {
    offerScreenKeys();
    const level = generateLevel(1, 1, 'band-3-5');
    expect(level.offerShutDown).toBe(false);
    const made = screenKit('wake-charge-sleep');
    const view = render(<WakeChargeSleepActivity level={level} band={asLookBand('band-3-5')} kit={made.kit} />);
    const find = (selector: string) => view.container.querySelector<HTMLButtonElement>(selector);

    const wakeBtn = find('[data-wake-button]');
    if (wakeBtn === null) throw new Error('no wake button');
    fireEvent.click(wakeBtn);
    const plug = find('[data-plug]');
    if (plug === null) throw new Error('no charger plug');
    plugIn(plug);
    await act(async () => {
      made.scheduler.advance(900);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(find('.wcs-edge-button')).not.toBeNull();
    expect(made.heard.instruction).toEqual([strings.sleepTablet.id]);
  });
});
