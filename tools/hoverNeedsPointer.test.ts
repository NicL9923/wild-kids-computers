import { preprocessCSS, resolveConfig } from 'vite';
import { describe, expect, it, vi } from 'vitest';

const CSS = `
.choice:hover:not(:disabled) { background: blue; }
.key:hover, .key:focus-visible { color: red; }
@media (hover: hover) { .tile:hover { scale: 1.1; } }
`;

/** The CSS as the named build of vite.config.ts would ship it, on one line. */
async function built(mode: string): Promise<string> {
  // Load the config as `vite build` does. Under Vitest it reads the mode as a time zone.
  vi.stubEnv('VITEST', undefined);
  const config = await resolveConfig({ mode, logLevel: 'silent' }, 'build');
  const { code } = await preprocessCSS(CSS, `${process.cwd()}/src/hover.css`, config);
  return code.replaceAll(/\s+/g, ' ').trim();
}

describe('hover styles', () => {
  it('apply in the touch build only where a pointer can hover', async () => {
    const css = await built('touch');

    expect(css).toContain('@media (hover: hover) { .choice:hover:not(:disabled) { background: blue; } }');
    // Keyboard focus still shows on a tablet.
    expect(css).toContain('.key:focus-visible { color: red; }');
    expect(css).toContain('@media (hover: hover) { .key:hover { color: red; } }');
    // A rule that was already gated is left alone.
    expect(css.match(/@media \(hover: hover\)/g)).toHaveLength(3);
  }, 30_000);

  it('are untouched in the desktop build', async () => {
    expect(await built('production')).not.toContain('@media (hover: hover) { .choice');
  }, 30_000);
});
