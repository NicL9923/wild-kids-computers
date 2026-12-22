import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import type { OsFamily } from '../../core/platform/bridge.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings as gateStrings } from '../parent-gate/strings.ts';
import { HOME_PATH } from '../paths.ts';
import { useProfiles, useStorageProblems } from '../session/sessionHooks.ts';
import { useShellPlatform } from '../shell/shellPlatform.tsx';
import { AppSettings } from './AppSettings.tsx';
import { ChildSettings } from './ChildSettings.tsx';
import { PicturesSection } from './PicturesSection.tsx';
import { ProfileBadge, ProfilesSection } from './ProfilesSection.tsx';
import { SkillsPracticed } from './SkillsPracticed.tsx';
import { ThirdPartyNotices } from './ThirdPartyNotices.tsx';
import { strings } from './strings.ts';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../../core/strings/shared/controls.ts';

/** The parent corner: children, one child's settings, skills, pictures, whole-app settings, and licenses. */
export function ParentCorner() {
  const navigate = useNavigate();
  const platform = useShellPlatform();
  const { saveProblem, loadProblems } = useStorageProblems();
  const { profiles, notOpened } = useProfiles();
  const [place, setPlace] = useState<{ os: OsFamily; isElectron: boolean } | null>(null);
  const unopenedProfile = notOpened === null ? undefined : profiles.find((choice) => choice.id === notOpened);

  useEffect(() => {
    if (loadProblems.length === 0) return undefined;
    let live = true;
    void (async () => {
      try {
        const info = await platform.info();
        if (live) setPlace({ os: info.os, isElectron: info.isElectron });
      } catch {
        // Leave the OS hint blank when platform info cannot be read.
      }
    })();
    return () => {
      live = false;
    };
  }, [loadProblems.length, platform]);

  const affectedDocuments = loadProblems.map((problem) => problem.document).join(', ');

  return (
    <div className='wk-parent'>
      <header className='wk-parent-head'>
        <Button
          icon={<ArrowLeft className='wk-lucide' aria-hidden='true' />}
          onClick={() => void navigate({ to: HOME_PATH })}
        >
          {t(controls.backToMeadow)}
        </Button>
        <ScreenHeading className='wk-parent-title'>{t(strings.title)}</ScreenHeading>
      </header>
      <main className='wk-parent-main'>
        <div role='alert' className='wk-parent-alerts'>
          {notOpened !== null && (
            <div className='wk-parent-problem-detail'>
              <Problem text={t(strings.profileNotOpened)} />
              {unopenedProfile !== undefined && <ProfileBadge profile={unopenedProfile} />}
            </div>
          )}
          {saveProblem !== null && (
            <Problem text={t(saveProblem.code === 'storage-full' ? strings.saveProblemFull : strings.saveProblem)} />
          )}
          {loadProblems.length > 0 && (
            <div className='wk-parent-problem-detail'>
              <Problem text={t(strings.loadProblem)} />
              <p className='wk-parent-about'>
                {t(strings.loadProblemFiles)} {affectedDocuments}
              </p>
              {place?.isElectron && <code className='wk-parent-folder'>{t(gateStrings[`folder-${place.os}`])}</code>}
            </div>
          )}
        </div>
        <ProfilesSection />
        <ChildSettings />
        <SkillsPracticed />
        <PicturesSection />
        <AppSettings />
        <ThirdPartyNotices />
      </main>
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <p className='wk-parent-problem'>
      <CircleAlert className='wk-lucide' aria-hidden='true' />
      {text}
    </p>
  );
}
