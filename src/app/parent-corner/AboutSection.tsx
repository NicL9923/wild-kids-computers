import { useEffect, useId, useState } from 'react';
import { t } from '../../core/strings/defineStrings.ts';
import { usePlatform, useShellPlatform } from '../shell/shellPlatform.tsx';
import { QrCode } from './QrCode.tsx';
import { BUILD_DATE, monthsOld, RELEASES_ADDRESS } from './release.ts';
import { formatPracticeDay } from './skills.ts';
import { strings } from './strings.ts';

/**
 * Which version this is and where newer ones are listed. The app has no network, so the address
 * is text and a QR code, never a link, and the age comes from the computer's own clock.
 */
export function AboutSection() {
  const platform = useShellPlatform();
  const { host } = usePlatform();
  const headingId = useId();
  const [version, setVersion] = useState('');
  const [now] = useState(() => new Date());
  const age = monthsOld(BUILD_DATE, now);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const info = await platform.info();
        if (live) setVersion(info.appVersion);
      } catch {
        // The version stays blank; the rest still reads.
      }
    })();
    return () => {
      live = false;
    };
  }, [platform]);

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.about)}</h2>
      <dl className='wk-parent-facts'>
        <div>
          <dt>{t(strings.version)}</dt>
          <dd>{version}</dd>
        </div>
        <div>
          <dt>{t(strings.built)}</dt>
          <dd>{formatPracticeDay(BUILD_DATE)}</dd>
        </div>
      </dl>
      {age !== null && (
        <p className='wk-parent-about'>
          {t(strings.oldBefore)} {age} {t(strings.oldAfter)}
        </p>
      )}
      <p>{t(host === 'ios' ? strings.newerAtIos : strings.newerAt)}</p>
      <code className='wk-parent-folder'>{RELEASES_ADDRESS}</code>
      <div className='wk-parent-row'>
        <QrCode text={RELEASES_ADDRESS} label={t(strings.qrName)} />
        <p className='wk-parent-about'>{t(strings.qrAbout)}</p>
      </div>
    </section>
  );
}

/** Plain summary of what access help exists today and what is still missing. */
export function AccessSection() {
  const headingId = useId();
  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.accessHelp)}</h2>
      <p>{t(strings.accessHelpSummary)}</p>
      <p className='wk-parent-about'>{t(strings.accessHelpMore)}</p>
      <p className='wk-parent-about'>{t(strings.accessHelpMissing)}</p>
    </section>
  );
}
