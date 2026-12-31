// @vitest-environment jsdom
/**
 * Fix 13: speech for hovering/focusing controls in ToyDesktop and the six screen lessons must
 * always follow the child's own LookBand, never the game's ContentBand. A 7-year-old opening a
 * 9-to-12 game (such as Find it) still hears control names.
 */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import FindItActivity from '../find-it/FindItActivity.tsx';
import { generateLevel as findItLevel } from '../find-it/level.ts';
import IsItRealActivity from '../is-it-real/IsItRealActivity.tsx';
import { generateLevel as isItRealLevel } from '../is-it-real/level.ts';
import MessagesAndStrangersActivity from '../messages-and-strangers/MessagesAndStrangersActivity.tsx';
import { generateLevel as messagesLevel } from '../messages-and-strangers/level.ts';
import MineYoursAskFirstActivity from '../mine-yours-ask-first/MineYoursAskFirstActivity.tsx';
import { generateLevel as mineYoursLevel } from '../mine-yours-ask-first/level.ts';
import PersonOrComputerActivity from '../person-or-computer/PersonOrComputerActivity.tsx';
import { generateLevel as personLevel } from '../person-or-computer/level.ts';
import PopUpsAndTricksActivity from '../pop-ups-and-tricks/PopUpsAndTricksActivity.tsx';
import { generateLevel as popUpsLevel } from '../pop-ups-and-tricks/level.ts';
import SecretsStaySecretActivity from '../secrets-stay-secret/SecretsStaySecretActivity.tsx';
import { generateLevel as secretsLevel } from '../secrets-stay-secret/level.ts';
import { screenKit } from './screenKit.ts';
import { isTalkative } from './talkative.ts';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('LookBand speech in ToyDesktop and screen lessons (fix 13)', () => {
  it('isTalkative follows LookBand', () => {
    expect(isTalkative(asLookBand('band-3-5'))).toBe(true);
    expect(isTalkative(asLookBand('band-6-8'))).toBe(true);
    expect(isTalkative(asLookBand('band-9-12'))).toBe(false);
    expect(isTalkative(asLookBand('band-13-17'))).toBe(false);
  });

  it('speaks desktop control names in an opened 9-12 game (find-it) for a 6-8 child', () => {
    const level = findItLevel(7, 1, asContentBand('band-9-12'));
    const { kit, heard } = screenKit('find-it', { lookBand: 'band-6-8', contentBand: 'band-9-12' });
    const view = render(
      <FindItActivity level={level} band={asLookBand('band-6-8')} contentBand={asContentBand('band-9-12')} kit={kit} />,
    );
    const control = view.container.querySelector('.td-screen button');
    if (control === null) throw new Error('Expected a desktop button in find-it.');
    fireEvent.pointerEnter(control);
    expect(heard.labels.length).toBeGreaterThan(0);
  });

  it('stays quiet on hover for a 9-12 child in find-it', () => {
    const level = findItLevel(7, 1, asContentBand('band-9-12'));
    const { kit, heard } = screenKit('find-it', { lookBand: 'band-9-12', contentBand: 'band-9-12' });
    const view = render(
      <FindItActivity
        level={level}
        band={asLookBand('band-9-12')}
        contentBand={asContentBand('band-9-12')}
        kit={kit}
      />,
    );
    const control = view.container.querySelector('.td-screen button');
    if (control === null) throw new Error('Expected a desktop button in find-it.');
    fireEvent.pointerEnter(control);
    expect(heard.labels).toEqual([]);
  });

  it.each([
    [
      'is-it-real',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('is-it-real', { lookBand: look, contentBand: 'band-9-12' });
        const level = isItRealLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <IsItRealActivity level={level} band={asLookBand(look)} contentBand={asContentBand('band-9-12')} kit={kit} />,
        );
        return { view, heard, selector: '[data-clue="sender"]' };
      },
    ],
    [
      'messages-and-strangers',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('messages-and-strangers', { lookBand: look, contentBand: 'band-9-12' });
        const level = messagesLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <MessagesAndStrangersActivity
            level={level}
            band={asLookBand(look)}
            contentBand={asContentBand('band-9-12')}
            kit={kit}
          />,
        );
        return { view, heard, selector: '.sl-button' };
      },
    ],
    [
      'mine-yours-ask-first',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('mine-yours-ask-first', { lookBand: look, contentBand: 'band-9-12' });
        const level = mineYoursLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <MineYoursAskFirstActivity
            level={level}
            band={asLookBand(look)}
            contentBand={asContentBand('band-9-12')}
            kit={kit}
          />,
        );
        return { view, heard, selector: '.sl-button' };
      },
    ],
    [
      'person-or-computer',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('person-or-computer', { lookBand: look, contentBand: 'band-9-12' });
        const level = personLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <PersonOrComputerActivity
            level={level}
            band={asLookBand(look)}
            contentBand={asContentBand('band-9-12')}
            kit={kit}
          />,
        );
        return { view, heard, selector: '.sl-button' };
      },
    ],
    [
      'pop-ups-and-tricks',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('pop-ups-and-tricks', { lookBand: look, contentBand: 'band-9-12' });
        const level = popUpsLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <PopUpsAndTricksActivity
            level={level}
            band={asLookBand(look)}
            contentBand={asContentBand('band-9-12')}
            kit={kit}
          />,
        );
        return { view, heard, selector: '.sl-button' };
      },
    ],
    [
      'secrets-stay-secret',
      (look: 'band-6-8' | 'band-9-12') => {
        const { kit, heard } = screenKit('secrets-stay-secret', { lookBand: look, contentBand: 'band-9-12' });
        const level = secretsLevel(11, 3, asContentBand('band-9-12'));
        const view = render(
          <SecretsStaySecretActivity
            level={level}
            band={asLookBand(look)}
            contentBand={asContentBand('band-9-12')}
            kit={kit}
          />,
        );
        return { view, heard, selector: '.sss-take-off' };
      },
    ],
  ])('%s speaks control names for a 6-8 look band even at 9-12 content', (_name, mount) => {
    const young = mount('band-6-8');
    const youngBtn = young.view.container.querySelector(young.selector);
    if (youngBtn === null) throw new Error(`Expected ${young.selector}`);
    fireEvent.pointerEnter(youngBtn);
    expect(young.heard.labels.length).toBeGreaterThan(0);
    cleanup();

    const older = mount('band-9-12');
    const olderBtn = older.view.container.querySelector(older.selector);
    if (olderBtn === null) throw new Error(`Expected ${older.selector}`);
    fireEvent.pointerEnter(olderBtn);
    expect(older.heard.labels).toEqual([]);
  });
});
