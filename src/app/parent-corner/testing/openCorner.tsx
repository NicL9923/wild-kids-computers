import { fireEvent, screen, within } from '@testing-library/react';
// The corner is a lazy screen. Loading it with the test file keeps that cost, which grows on a
// busy machine, out of the first test's time.
import { strings as gateStrings } from '../../parent-gate/strings.ts';
import { PARENT_CORNER_PATH } from '../../paths.ts';
import { strings as profileStrings } from '../../profiles/strings.ts';
import {
  renderShell,
  savedProfiles,
  wordGateAnswer,
  type ShellHarness,
  type ShellOptions,
} from '../../testing/shellHarness.tsx';
import { strings } from '../strings.ts';

// The corner is a lazy screen. Loading it with the test file keeps that cost, which grows on a
// busy machine, out of the first test's time.
await import('../ParentCornerRoute.tsx');

export const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
export const OWL = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-6-8', name: 'Ada' } as const;

/** The names the child picker gives the two. */
export const FOX_CHOICE = [profileStrings['avatar-fox'].text, profileStrings['color-sky'].text].join(' ');
export const OWL_CHOICE = OWL.name;

/** Passes the word gate and waits for the corner. */
export async function passGate(): Promise<void> {
  await screen.findByRole('dialog', { name: gateStrings['title-parent-corner'].text });
  fireEvent.change(screen.getByLabelText(gateStrings.wordLabel.text), { target: { value: wordGateAnswer() } });
  fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
  await screen.findByRole('heading', { level: 1, name: strings.title.text });
}

export async function openCorner(options: ShellOptions = {}): Promise<ShellHarness> {
  const harness = await renderShell(PARENT_CORNER_PATH, { documents: savedProfiles([FOX, OWL], FOX.id), ...options });
  await passGate();
  return harness;
}

type TabName = 'overview' | 'skills' | 'pictures' | 'settings' | 'family' | 'app';

export function openTab(name: TabName): void {
  // Radix tabs answer the press, not the click.
  fireEvent.mouseDown(screen.getByRole('tab', { name: strings[`tab-${name}`].text }));
}

/** Looks at another child. */
export function lookAt(choice: string | RegExp): void {
  fireEvent.click(
    within(screen.getByRole('group', { name: strings.lookingAt.text })).getByRole('radio', { name: choice }),
  );
}

export const region = (name: { text: string }) => within(screen.getByRole('region', { name: name.text }));
