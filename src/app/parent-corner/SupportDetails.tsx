import { ClipboardCopy } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { t } from '../../core/strings/defineStrings.ts';
import { useShellPlatform } from '../shell/shellPlatform.tsx';
import { strings } from './strings.ts';

/**
 * Copies the app's own support log, so an adult can send it to whoever helps. The bridge writes
 * only that text to the clipboard. The text also shows, to read out when copying fails.
 */
export function SupportDetails() {
  const platform = useShellPlatform();
  const headingId = useId();
  const [shown, setShown] = useState<{ copied: boolean; details: string } | null>(null);

  /** Copies first and straight from the tap: a browser allows the clipboard only then. */
  const copy = () => {
    const copying = platform.support.copyDetails().catch(() => 'failed' as const);
    void (async () => {
      const [result, details] = await Promise.all([copying, platform.support.details().catch(() => '')]);
      setShown({ copied: result === 'copied', details });
    })();
  };

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.support)}</h2>
      <p className='wk-parent-about'>{t(strings.supportAbout)}</p>
      <div className='wk-parent-row'>
        <Button icon={<ClipboardCopy className='wk-lucide' aria-hidden='true' />} onClick={copy}>
          {t(strings.copyDetails)}
        </Button>
      </div>
      <output className='wk-parent-report'>
        {shown === null ? '' : t(shown.copied ? strings.detailsCopied : strings.detailsNotCopied)}
      </output>
      {shown !== null && (
        <pre
          className='wk-parent-notices'
          aria-label={t(strings.detailsLabel)}
          // The box takes focus so the arrow and page keys scroll a long log.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- see the comment above.
          tabIndex={0}
        >
          {shown.details}
        </pre>
      )}
    </section>
  );
}
