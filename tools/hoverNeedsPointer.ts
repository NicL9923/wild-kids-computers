/**
 * For the iPhone and iPad build. WebKit keeps `:hover` on whatever is under the last tap, so the
 * next round's answer in that spot looks already chosen. Every hover style therefore applies only
 * where a pointer can really hover, such as an iPad with a trackpad.
 */
import type { AtRule, Node, Plugin } from 'postcss';

const QUERY = '(hover: hover)';

const isAtRule = (node: Node): node is AtRule => node.type === 'atrule';

function alreadyGated({ parent }: Node): boolean {
  if (parent === undefined) return false;
  if (isAtRule(parent) && parent.params.includes(QUERY)) return true;
  return alreadyGated(parent);
}

export function hoverNeedsPointer(): Plugin {
  return {
    postcssPlugin: 'wkc-hover-needs-pointer',
    Rule(rule, { AtRule }) {
      const hovered = rule.selectors.filter((selector) => selector.includes(':hover'));
      if (hovered.length === 0 || alreadyGated(rule)) return;
      const rest = rule.selectors.filter((selector) => !selector.includes(':hover'));
      const media = new AtRule({ name: 'media', params: QUERY });
      media.append(rule.clone({ selectors: hovered }));
      rule.after(media);
      if (rest.length === 0) rule.remove();
      else rule.selectors = rest;
    },
  };
}
