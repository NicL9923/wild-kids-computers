// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ObjectGroup } from './ObjectGroup.tsx';

describe('ObjectGroup', () => {
  it('points at the first things as they are counted, with the mark the choice styles draw', () => {
    const { container } = render(<ObjectGroup kind='apple' count={5} lit={2} />);
    const marks = [...container.querySelectorAll('img')].map((thing) => thing.getAttribute('data-lit'));
    expect(marks).toEqual(['true', 'true', 'false', 'false', 'false']);
  });
});
