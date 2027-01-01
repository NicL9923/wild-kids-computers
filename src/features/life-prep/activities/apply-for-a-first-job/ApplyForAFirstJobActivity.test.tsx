// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import ApplyForAFirstJobActivity from './ApplyForAFirstJobActivity.tsx';
import { generateLevel, isBuildBadKey, type FirstJobLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

/** The first level that has the teen build the résumé line by line. */
function buildLevel(): FirstJobLevel {
  for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
    const level = generateLevel(3, difficulty);
    if (level.resumeStepKind === 'build') return level;
  }
  throw new Error('No level builds a résumé');
}

function open() {
  const level = buildLevel();
  const fake = createFakeKit({ lookBand: 'band-9-12' });
  const { container } = render(
    <ApplyForAFirstJobActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />,
  );
  const press = (selector: string) => {
    const button = container.querySelector(selector);
    if (button === null) throw new Error(`Missing ${selector}`);
    fireEvent.click(button);
  };
  const toggle = (key: string) => press(`[data-build-line="${key}"]`);
  const calls = (name: string) => fake.calls.filter(({ call }) => call === name);
  return { level, container, calls, press, toggle };
}

describe('ApplyForAFirstJobActivity', () => {
  it('writes each picked line on the résumé, and a second press takes it off', () => {
    const { level, container, toggle } = open();
    const [line] = level.buildGood;
    if (line === undefined) throw new Error('No line to pick');
    toggle(line);
    expect(container.querySelector(`[data-resume-line="${line}"]`)?.textContent).toBe(strings[line].text);
    toggle(line);
    expect(container.querySelector('[data-resume-line]')).toBeNull();
  });

  it('explains a weak line, then shows the strong ones after a second miss', () => {
    const { level, container, calls, press, toggle } = open();
    const weak = level.buildCandidates.find(isBuildBadKey);
    if (weak === undefined) throw new Error('No weak line');
    toggle(weak);
    press('[data-action="check-resume"]');
    expect(calls('wrong')).toHaveLength(1);
    expect(container.querySelector('[data-why-note="true"]')?.textContent).not.toBe('');
    expect(container.querySelector('[data-hint="true"]')).toBeNull();

    press('[data-action="check-resume"]');
    expect(calls('hint')).toHaveLength(1);
    const hinted = [...container.querySelectorAll('[data-hint="true"]')].map((line) =>
      line.getAttribute('data-build-line'),
    );
    expect(new Set(hinted)).toEqual(new Set(level.buildGood));
    expect(container.querySelector('[data-resume-ready="true"]')).toBeNull();
  });

  it('asks for more when the résumé is short, and accepts it once every strong line is there', () => {
    const { level, container, calls, press, toggle } = open();
    const [line, ...rest] = level.buildGood;
    if (line === undefined) throw new Error('No line to pick');
    toggle(line);
    press('[data-action="check-resume"]');
    expect(container.querySelector('[data-why-note="true"]')?.textContent).toBe(strings.whyBuildCount.text);

    for (const other of rest) toggle(other);
    press('[data-action="check-resume"]');
    expect(calls('correct')).toHaveLength(1);
    expect(container.querySelector('[data-resume-ready="true"]')).not.toBeNull();
  });
});
