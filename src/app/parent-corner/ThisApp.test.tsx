// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLocaleOverlay, setActiveLocale } from '../../core/strings/defineStrings.ts';
import { BridgeError } from '../../core/platform/bridge.ts';
import { describeDevice } from '../../core/platform/device.ts';
import { strings as platformStrings } from '../../platform/strings.ts';
import { BUILD_DATE, RELEASES_ADDRESS } from './release.ts';
import { strings } from './strings.ts';
import { lookAt, openCorner, openTab, OWL_CHOICE, region } from './testing/openCorner.tsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setActiveLocale('en');
  clearLocaleOverlay('es');
  document.documentElement.lang = 'en';
});

const ios = describeDevice({
  host: 'ios',
  touchPrimary: true,
  anyFinePointer: false,
  screenShortSide: 820,
  typedOnKeys: false,
});

/** A date this many months after the build. */
function monthsAfterBuild(months: number): Date {
  const [year = 0, month = 1, day = 1] = BUILD_DATE.split('-').map(Number);
  return new Date(year, month - 1 + months, day, 12);
}

describe('about this app', () => {
  it('shows the version, and the releases address as text and as a code, never as a link', async () => {
    await openCorner();
    openTab('app');
    const about = region(strings.about);
    expect(await about.findByText('0.0.0-test')).toBeTruthy();
    expect(about.getByText(RELEASES_ADDRESS)).toBeTruthy();
    expect(about.getByRole('img', { name: strings.qrName.text })).toBeTruthy();
    expect(about.getByText(strings.newerAt.text)).toBeTruthy();
    expect(screen.queryAllByRole('link')).toEqual([]);
    expect(about.queryByText(new RegExp(`^${strings.oldBefore.text}`))).toBeNull();
  });

  it('says how old the version is once that is more than six months', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(monthsAfterBuild(9));
    await openCorner();
    openTab('app');
    expect(region(strings.about).getByText(`${strings.oldBefore.text} 9 ${strings.oldAfter.text}`)).toBeTruthy();
  });

  it('words updating for an iPhone or iPad, and describes Guided Access there', async () => {
    await openCorner({ traits: ios });
    openTab('app');
    expect(region(strings.about).getByText(strings.newerAtIos.text)).toBeTruthy();
    expect(screen.getByText(platformStrings.guidedSteps.text)).toBeTruthy();
    expect(screen.queryByRole('switch', { name: strings.kiosk.text })).toBeNull();
  });

  it('states what stays on the device and what access help exists', async () => {
    await openCorner();
    openTab('app');
    expect(region(platformStrings.privacyTitle).getByText(platformStrings.privacyStatement.text)).toBeTruthy();
    const access = region(strings.accessHelp);
    expect(access.getByText(strings.accessHelpSummary.text)).toBeTruthy();
    expect(access.getByText(strings.accessHelpMissing.text)).toBeTruthy();
  });
});

const support = () => region(strings.support);
const copy = () => fireEvent.click(support().getByRole('button', { name: strings.copyDetails.text }));

describe('copying details for support', () => {
  it('copies straight from the tap and shows the same text', async () => {
    let copies = 0;
    const harness = await openCorner();
    harness.fake.bridge.support.copyDetails = async () => {
      copies += 1;
      return 'copied';
    };
    harness.fake.bridge.support.details = async () => 'Wild Kids 1.2.3 on Linux';
    openTab('app');
    expect(support().queryByText('Wild Kids 1.2.3 on Linux')).toBeNull();
    copy();
    expect(copies).toBe(1);
    await support().findByText(strings.detailsCopied.text);
    expect(support().getByLabelText(strings.detailsLabel.text).textContent).toBe('Wild Kids 1.2.3 on Linux');
  });

  it('shows the text to read out when it cannot be copied', async () => {
    const harness = await openCorner();
    harness.fake.bridge.support.copyDetails = () => Promise.reject(new BridgeError('io', 'no clipboard'));
    harness.fake.bridge.support.details = async () => 'Wild Kids 1.2.3 on Linux';
    openTab('app');
    copy();
    await support().findByText(strings.detailsNotCopied.text);
    await waitFor(() =>
      expect(support().getByLabelText(strings.detailsLabel.text).textContent).toBe('Wild Kids 1.2.3 on Linux'),
    );
  });
});

describe('switching languages in the parent corner', () => {
  it('keeps the viewed child, active tab, and focus on the language choice', async () => {
    await openCorner();
    lookAt(OWL_CHOICE);
    openTab('app');

    const spanish = screen.getByRole('radio', { name: 'Español' });
    spanish.focus();
    fireEvent.click(spanish);

    await waitFor(() => expect(document.documentElement.lang).toBe('es-419'));
    // Focus stays on the chosen radio instead of jumping back to the heading.
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Español' }));
    // This app tab remains active.
    expect(screen.getByRole('tab', { name: 'Esta app' }).getAttribute('aria-selected')).toBe('true');

    // Going back to a child tab shows Owl (Ada), not the active profile Fox.
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Resumen' }));
    const group = screen.getByRole('group', { name: 'Viendo a' });
    expect(within(group).getByRole<HTMLInputElement>('radio', { name: OWL_CHOICE }).checked).toBe(true);

    // Skills tab updates its goals in Spanish without needing a remount.
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Habilidades' }));
    await screen.findByRole('heading', { level: 2, name: 'Habilidades practicadas' });
    expect(screen.getByText('Habilidades de computadora')).toBeTruthy();
  });
});
