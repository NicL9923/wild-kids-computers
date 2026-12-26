import type { CaptionSpan } from '../../core/strings/defineStrings.ts';
import { LOCALE_TAGS, type Locale } from '../../core/strings/locale.ts';

export interface ResolvedLine {
  readonly text: string;
  readonly locale: Locale;
  readonly spans: readonly CaptionSpan[];
}

/**
 * Renders text from `resolveLine` or the caption strip, adding `lang` on any run whose language
 * differs from the parent element's `lang`.
 */
export function LocaleSpans({ line }: { line: ResolvedLine }) {
  const hasMixed = line.spans.some((span) => span.locale !== line.locale);
  if (!hasMixed) return line.text;
  return line.spans.map((span, index) => (
    <span
      key={`${span.locale}-${String(index)}`}
      lang={span.locale === line.locale ? undefined : LOCALE_TAGS[span.locale]}
    >
      {index > 0 ? ` ${span.text}` : span.text}
    </span>
  ));
}
