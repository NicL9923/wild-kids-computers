// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KeyboardPicture } from './KeyboardPicture.tsx';

afterEach(cleanup);

const PUNCTUATION_FACES = [
  ['Semicolon', ';'],
  ['Quote', "'"],
  ['Comma', ','],
  ['Period', '.'],
  ['Slash', '/'],
  ['Minus', '-'],
  ['Equal', '='],
] as const;

describe('KeyboardPicture punctuation faces', () => {
  it.each(PUNCTUATION_FACES)('renders %s with visible glyph %s', (code, glyph) => {
    const view = render(<KeyboardPicture label='keyboard' />);
    const key = view.container.querySelector(`[data-key="${code}"]`);
    const label = key?.querySelector('text.keypic-label');
    expect(label?.textContent).toBe(glyph);
  });
});
