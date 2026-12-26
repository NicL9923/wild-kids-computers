// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { supportsOneButtonPlay } from '../../core/activityKit/inputAccess.ts';
import { settingsDocument } from '../../core/storage/schemas.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { OneButtonSection } from './OneButtonSection.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('OneButtonSection', () => {
  it('shows the speed choices only when turned on and lists every supported game from the definitions', () => {
    const onChange = vi.fn<() => void>();
    const { rerender } = render(<OneButtonSection settings={settingsDocument.defaults()} onChange={onChange} />);

    expect(screen.queryByRole('group', { name: strings.oneButtonSpeed.text })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: strings.oneButtonPlay.text }));
    expect(onChange).toHaveBeenCalledWith({ oneButtonPlay: true });

    rerender(
      <OneButtonSection settings={{ ...settingsDocument.defaults(), oneButtonPlay: true }} onChange={onChange} />,
    );
    expect(screen.getByRole('group', { name: strings.oneButtonSpeed.text })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: strings['one-button-speed-slow'].text }));
    expect(onChange).toHaveBeenCalledWith({ oneButtonSpeed: 'slow' });

    const details = document.querySelector('details[data-one-button-games]');
    if (details === null) throw new Error('Missing one-button games details');
    const listed = [...details.querySelectorAll('li')].map((item) => item.textContent);
    const expected = allActivityModules
      .map((module) => module.definition)
      .filter((definition) => supportsOneButtonPlay(definition))
      .map((definition) => definition.title.text);
    expect(listed.toSorted()).toEqual(expected.toSorted());
    expect(listed).toContain('Count the flowers');
    expect(listed).toContain('Pop the seed pods');
    expect(listed).not.toContain('Typing course');
    expect(listed).not.toContain('Press and hold');
  });
});
