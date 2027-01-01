// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Color } from '../../../core/paint/color.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { PAINT_SWATCHES, buildPredictMixRounds, buildWarmCoolDeck } from './paintMixing.ts';
import { PaintMixPanel } from './PaintMixPanel.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('PaintMixPanel', () => {
  it('lets a child predict a real paint mix, lights up the answer after two misses, and applies the mixed color', () => {
    const say = vi.fn<(handle: SpokenHandle) => void>();
    const onUseColor = vi.fn<(color: Color, name: SpokenHandle) => void>();
    const onClose = vi.fn<() => void>();

    render(<PaintMixPanel band='band-3-5' seed={5} onUseColor={onUseColor} onClose={onClose} say={say} />);
    const firstRound = buildPredictMixRounds('band-3-5', 5)[0];
    if (!firstRound) throw new Error('Missing first round');
    const wrongId = firstRound.choices.find((id) => id !== firstRound.answer);
    if (!wrongId) throw new Error('Missing wrong choice');

    const wrongBtn = screen.getByRole('button', { name: PAINT_SWATCHES[wrongId].name.text });
    fireEvent.click(wrongBtn);
    expect(wrongBtn.dataset.tried).toBe('true');

    fireEvent.click(wrongBtn);
    const answerBtn = screen.getByRole('button', { name: PAINT_SWATCHES[firstRound.answer].name.text });
    expect(answerBtn.dataset.hint).toBe('true');

    fireEvent.click(answerBtn);
    expect(say).toHaveBeenLastCalledWith(firstRound.explain);

    fireEvent.click(screen.getByRole('button', { name: strings.paintWithColor.text }));
    expect(onUseColor).toHaveBeenCalledWith(
      PAINT_SWATCHES[firstRound.answer].color,
      PAINT_SWATCHES[firstRound.answer].name,
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('mixes blue and yellow into green in free-mix mode and sorts all six warm and cool colors', () => {
    const say = vi.fn<(handle: SpokenHandle) => void>();
    const onUseColor = vi.fn<(color: Color, name: SpokenHandle) => void>();
    const onClose = vi.fn<() => void>();

    const { container } = render(
      <PaintMixPanel band='band-6-8' seed={3} onUseColor={onUseColor} onClose={onClose} say={say} />,
    );

    // Free mix: default blue + yellow -> green.
    fireEvent.click(screen.getByRole('button', { name: strings.freeMixMode.text }));
    expect(container.querySelector('[data-free-mix-result="green"]')).not.toBeNull();
    // Pick red + yellow -> orange.
    fireEvent.click(container.querySelector('[data-first-paint="red"]') ?? document.body);
    expect(container.querySelector('[data-free-mix-result="orange"]')).not.toBeNull();

    // Switch to Warm and cool sort.
    fireEvent.click(screen.getByRole('button', { name: strings.warmCoolTab.text }));
    const deck = buildWarmCoolDeck(10);
    for (const item of deck) {
      const target = screen.getByRole('button', {
        name: item.temperature === 'warm' ? strings.warm.text : strings.cool.text,
      });
      fireEvent.click(target);
    }
    expect(container.querySelector('[data-warm-cool-done="true"]')).not.toBeNull();
    expect(say).toHaveBeenLastCalledWith(strings.allSorted);
  });
});
