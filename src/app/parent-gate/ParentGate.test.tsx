// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '../../core/activityKit/random.ts';
import { hashParentPin } from '../../core/storage/parentPin.ts';
import { strings as parentCornerStrings } from '../parent-corner/strings.ts';
import { renderShell, savedProfiles, wordGateAnswer } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';

// The gate draws its digits from the platform's random source. Seeded, so that a test which
// expects new digits cannot meet the same three twice by chance.
beforeEach(() => {
  const random = createRandom(20_261_222);
  vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((array) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let i = 0; i < bytes.length; i++) bytes[i] = random.int(0, 255);
    return array;
  });
});

afterEach(cleanup);

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;

const gate = () => screen.findByRole('dialog', { name: strings['title-parent-corner'].text });
const answerField = (label: string) => screen.getByLabelText(label);
const submit = () => fireEvent.click(screen.getByRole('button', { name: strings.continue.text }));

function type(label: string, text: string) {
  fireEvent.change(answerField(label), { target: { value: text } });
}

describe('word gate', () => {
  it('refuses a wrong answer with a neutral message and a short wait, then opens on the right one', async () => {
    const { spoken } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    await gate();
    const answer = wordGateAnswer();
    expect(answer).toMatch(/^\d{3}$/);

    type(strings.wordLabel.text, answer === '000' ? '111' : '000');
    submit();
    await screen.findByText(strings.waiting.text, { selector: 'p' });
    // The message is announced, the field is marked, and the answer is cleared for a new try.
    expect(screen.getByRole('status').textContent).toBe(strings.waiting.text);
    expect(answerField(strings.wordLabel.text).getAttribute('aria-invalid')).toBe('true');
    expect(answerField(strings.wordLabel.text)).toHaveProperty('value', '');
    expect(screen.getByRole('button', { name: strings.continue.text })).toHaveProperty('disabled', true);

    // The same digits stay through a wrong answer, so a typo does not cost a new puzzle.
    expect(wordGateAnswer()).toBe(answer);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(strings.noMatch.text), { timeout: 2_000 });
    type(strings.wordLabel.text, answer.split('').join(' '));
    submit();
    await screen.findByRole('heading', { level: 1, name: parentCornerStrings.title.text });
    // The app never speaks anything while the gate is open, so a child never hears the answer.
    expect(spoken().filter((id) => id.startsWith('parent-gate.'))).toEqual([]);
  });

  it('asks new digits each time it opens', async () => {
    const { router } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      await gate();
      seen.add(wordGateAnswer());
      fireEvent.click(screen.getByRole('button', { name: strings.cancel.text }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/home'));
      await act(() => router.navigate({ to: '/parent' }));
    }
    expect(seen.size).toBe(4);
  });

  it('keeps the wait after a wrong answer when the gate is closed and opened again', async () => {
    const { router } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    await gate();
    type(strings.wordLabel.text, wordGateAnswer() === '000' ? '111' : '000');
    submit();
    await screen.findByText(strings.waiting.text, { selector: 'p' });
    fireEvent.click(screen.getByRole('button', { name: strings.cancel.text }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/home'));

    await act(() => router.navigate({ to: '/parent' }));
    await gate();
    expect(screen.getByRole('button', { name: strings.continue.text })).toHaveProperty('disabled', true);
    expect(screen.getByRole('status').textContent).toBe(strings.waiting.text);
    await waitFor(
      () => expect(screen.getByRole('button', { name: strings.continue.text })).toHaveProperty('disabled', false),
      {
        timeout: 2_000,
      },
    );
  });

  it('closes when the screen that asked goes away, and lets the next request through', async () => {
    const { router, requestClose, windowCalls } = await renderShell('/parent', {
      documents: savedProfiles([FOX], FOX.id),
    });
    await gate();
    act(() => requestClose());
    // The back button, while the parent corner's gate is up and a quit waits behind it.
    await act(() => router.navigate({ to: '/home' }));

    await screen.findByRole('dialog', { name: strings['title-quit'].text });
    expect(screen.queryByRole('dialog', { name: strings['title-parent-corner'].text })).toBeNull();
    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'quit']));
  });

  it('goes back to the meadow when the adult cancels', async () => {
    const { router } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    await gate();
    fireEvent.keyDown(answerField(strings.wordLabel.text), { key: 'Escape' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/home'));
    expect(screen.queryByRole('heading', { name: parentCornerStrings.title.text })).toBeNull();
  });
});

describe('PIN gate', () => {
  it('asks for the PIN instead of words, refuses a wrong one, and opens on the right one', async () => {
    // The lowest iteration count the schema accepts keeps the test quick.
    const parentPin = await hashParentPin('2468', 100_000);
    await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id, {}, { parentPin }) });
    await gate();
    expect(screen.queryByTestId('gate-words')).toBeNull();
    expect(answerField(strings.pinLabel.text).getAttribute('type')).toBe('password');

    type(strings.pinLabel.text, '1357');
    submit();
    await screen.findByText(strings.waiting.text, { selector: 'p' });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(strings.noMatch.text), { timeout: 2_000 });
    type(strings.pinLabel.text, '2468');
    submit();
    await screen.findByRole('heading', { level: 1, name: parentCornerStrings.title.text }, { timeout: 5_000 });
  });

  it('tells an adult who forgot the PIN how to remove it', async () => {
    const parentPin = await hashParentPin('2468', 100_000);
    await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id, {}, { parentPin }) });
    await gate();
    fireEvent.click(screen.getByText(strings.forgotPin.text));
    expect(screen.getByText(strings.forgotPinSteps.text)).toBeTruthy();
  });
});

describe('a PIN record the gate cannot use', () => {
  it('sets a corrupt record aside and asks for the words, so the adult can still quit', async () => {
    // Once accepted by the schema, this record made the PIN check throw and the gate hang.
    const parentPin = { algorithm: 'PBKDF2-SHA256', iterations: 100_000, salt: 'a', hash: 'a' } as const;
    const { fake, requestClose, windowCalls } = await renderShell('/home', {
      documents: savedProfiles([FOX], FOX.id, {}, { parentPin, kioskLock: true }),
    });
    expect(fake.setAside).toEqual(['app']);
    act(() => requestClose());
    await screen.findByRole('dialog', { name: strings['title-quit'].text });
    expect(wordGateAnswer()).toMatch(/^\d{3}$/);
    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'quit']));
  });

  it('falls back to the words when checking the PIN fails', async () => {
    const parentPin = await hashParentPin('2468', 100_000);
    await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id, {}, { parentPin }) });
    await gate();
    // Web Crypto is the platform edge the PIN check depends on.
    vi.spyOn(globalThis.crypto.subtle, 'deriveBits').mockRejectedValue(new DOMException('failed', 'OperationError'));
    type(strings.pinLabel.text, '2468');
    submit();
    await screen.findByTestId('gate-words');
    expect(screen.getByRole('status').textContent).toBe(strings.pinUnusable.text);
    expect(screen.getByRole('button', { name: strings.continue.text })).toHaveProperty('disabled', false);
    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await screen.findByRole('heading', { level: 1, name: parentCornerStrings.title.text });
  });
});

describe('kiosk close request', () => {
  it('shows the gate, stays open on cancel, and quits after saving when the gate passes', async () => {
    const { requestClose, windowCalls } = await renderShell('/home', { documents: savedProfiles([FOX], FOX.id) });
    await screen.findByRole('navigation');

    act(() => requestClose());
    await screen.findByRole('dialog', { name: strings['title-quit'].text });
    expect(windowCalls).toEqual(['acknowledge']);
    fireEvent.click(screen.getByRole('button', { name: strings.cancel.text }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(windowCalls).toEqual(['acknowledge']);

    act(() => requestClose());
    await screen.findByRole('dialog', { name: strings['title-quit'].text });
    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'acknowledge', 'quit']));
  });

  it('queues a quit request behind a different open gate reason instead of authorizing quit under its title', async () => {
    const { requestClose, windowCalls } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    await gate();

    act(() => requestClose());
    expect(windowCalls).toEqual(['acknowledge']);
    // The parent corner gate stays on screen; quit must not share its approval.
    expect(screen.getByRole('dialog', { name: strings['title-parent-corner'].text })).toBeTruthy();

    type(strings.wordLabel.text, wordGateAnswer());
    submit();

    // The queued quit prompt opens next (hiding the background heading behind its modal),
    // and quit has not resolved yet under parent-corner's approval.
    const quitDialog = await screen.findByRole('dialog', { name: strings['title-quit'].text });
    expect(quitDialog).toBeTruthy();
    expect(windowCalls).toEqual(['acknowledge']);
    // The queued quit prompt starts fresh with an empty answer field.
    expect(answerField(strings.wordLabel.text)).toHaveProperty('value', '');

    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'quit']));
    // The parent corner itself did resolve true and is now reachable once the modal closes.
    await screen.findByRole('heading', { level: 1, name: parentCornerStrings.title.text });
  });

  it('deduplicates concurrent requests with the same reason while active or queued', async () => {
    const { requestClose, windowCalls } = await renderShell('/parent', { documents: savedProfiles([FOX], FOX.id) });
    await gate();

    act(() => {
      requestClose();
      requestClose();
    });
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'acknowledge']));

    type(strings.wordLabel.text, wordGateAnswer());
    submit();

    await screen.findByRole('dialog', { name: strings['title-quit'].text });
    expect(windowCalls).toEqual(['acknowledge', 'acknowledge']);
    type(strings.wordLabel.text, wordGateAnswer());
    submit();
    await waitFor(() => expect(windowCalls).toEqual(['acknowledge', 'acknowledge', 'quit']));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
