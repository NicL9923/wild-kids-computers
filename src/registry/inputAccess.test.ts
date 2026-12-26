import { describe, expect, it } from 'vitest';
import { isExemptFromExtraClicks, supportsOneButtonPlay } from '../core/activityKit/inputAccess.ts';
import { allActivityModules } from './activities.ts';

describe('activity input access across the registry', () => {
  const byId = new Map(allActivityModules.map((module) => [module.definition.id, module.definition]));

  it('exempts typing and double-click activities from extra-click filtering automatically', () => {
    for (const id of [
      'knock-knock',
      'one-click-or-two',
      'any-key-party',
      'find-the-key',
      'arrow-key-maze',
      'space-and-enter',
      'number-row',
      'type-the-word',
      'type-your-name',
      'big-letters',
      'put-the-cursor-there',
      'fix-the-sentence',
      'typing-course',
      'shortcut-workshop',
    ]) {
      const def = byId.get(id);
      expect(def, id).toBeDefined();
      expect(def && isExemptFromExtraClicks(def), id).toBe(true);
    }
    for (const id of ['pop-the-seed-pods', 'count-the-flowers', 'two-buttons', 'pack-the-picnic']) {
      const def = byId.get(id);
      expect(def, id).toBeDefined();
      expect(def && isExemptFromExtraClicks(def), id).toBe(false);
    }
  });

  it('excludes activities marked oneButtonPlay: false and includes button-only pick-one games', () => {
    for (const id of ['count-the-flowers', 'pop-the-seed-pods', 'shell-buttons', 'fractions', 'open-and-close']) {
      const def = byId.get(id);
      expect(def, id).toBeDefined();
      expect(def && supportsOneButtonPlay(def), id).toBe(true);
    }
    for (const id of [
      'press-and-hold',
      'catch-the-fireflies',
      'robot-events',
      'copy-and-paste',
      'undo-and-redo',
      'typing-course',
      'pack-the-picnic',
      'robot-free-draw',
    ]) {
      const def = byId.get(id);
      expect(def, id).toBeDefined();
      expect(def && supportsOneButtonPlay(def), id).toBe(false);
    }
  });
});
