import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, CircleAlert, RotateCcw } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import type { OsFamily } from '../../core/platform/bridge.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { strings as gateStrings } from '../parent-gate/strings.ts';
import { useLocale } from '../i18n/LocaleProvider.tsx';
import { HOME_PATH } from '../paths.ts';
import {
  useActiveProfile,
  useChildInView,
  useProfiles,
  useSessionStore,
  useStorageProblems,
} from '../session/sessionHooks.ts';
import type { ChildInView } from '../session/sessionStore.ts';
import { useShellPlatform } from '../shell/shellPlatform.tsx';
import { AboutSection, AccessSection } from './AboutSection.tsx';
import { AdoptSection } from './AdoptSection.tsx';
import { AppSettings, PrivacySection } from './AppSettings.tsx';
import { BackupSection } from './BackupSection.tsx';
import { ChildPicker } from './ChildPicker.tsx';
import { ChildSettings } from './ChildSettings.tsx';
import { Overview } from './Overview.tsx';
import { PicturesSection } from './PicturesSection.tsx';
import { ProfileBadge, ProfilesSection } from './ProfilesSection.tsx';
import { SkillsPracticed } from './SkillsPracticed.tsx';
import { strings } from './strings.ts';
import { SupportDetails } from './SupportDetails.tsx';
import { ThirdPartyNotices } from './ThirdPartyNotices.tsx';

/** The pages about one child come first, then the family's and the app's. */
const CHILD_TABS = ['overview', 'skills', 'pictures', 'settings'] as const;
const TABS = [...CHILD_TABS, 'family', 'app'] as const;
export type Tab = (typeof TABS)[number];

const isTab = (value: string): value is Tab => (TABS as readonly string[]).includes(value);
const isChildTab = (tab: Tab) => (CHILD_TABS as readonly string[]).includes(tab);

/**
 * The parent corner: an overview of one child, their skills, pictures, and settings, then the
 * family's children and backup, and the app itself. Looking at a child never changes who is
 * playing.
 */
export function ParentCorner({
  tab: controlledTab,
  onTabChange,
}: {
  tab?: Tab;
  onTabChange?: (tab: Tab) => void;
} = {}) {
  const navigate = useNavigate();
  // Subscribe so switching languages updates every section in place without remounting.
  useLocale();
  const { profiles } = useProfiles();
  const active = useActiveProfile();
  const store = useSessionStore();
  const inView = useChildInView();
  const [localTab, setLocalTab] = useState<Tab>('overview');
  const tab = controlledTab ?? localTab;
  const setTab = onTabChange ?? setLocalTab;
  const [picked, setPicked] = useState<string | null>(null);
  const child = profiles.find((profile) => profile.id === picked) ?? active ?? profiles[0] ?? null;
  const childId = child?.id ?? null;

  useEffect(() => store.viewProfile(childId), [store, childId]);
  useEffect(() => () => store.viewProfile(null), [store]);

  const page = (value: Tab, content: ReactNode) => (
    <Tabs.Content value={value} className='wk-parent-page'>
      {content}
    </Tabs.Content>
  );
  const childPage = (value: Tab, content: (shown: Profile, view: ChildInView) => ReactNode) =>
    page(
      value,
      child !== null && (
        <ChildPage key={child.id} profile={child} inView={inView}>
          {(view) => content(child, view)}
        </ChildPage>
      ),
    );

  return (
    <Tabs.Root
      className='wk-parent'
      value={tab}
      onValueChange={(value) => {
        if (isTab(value)) setTab(value);
      }}
    >
      <header className='wk-parent-head'>
        <Button
          icon={<ArrowLeft className='wk-lucide' aria-hidden='true' />}
          onClick={() => void navigate({ to: HOME_PATH })}
        >
          {t(controls.backToMeadow)}
        </Button>
        <ScreenHeading className='wk-parent-title'>{t(strings.title)}</ScreenHeading>
        {isChildTab(tab) && child !== null && profiles.length > 1 && (
          <ChildPicker profiles={profiles} value={child.id} onValueChange={setPicked} />
        )}
      </header>
      <Tabs.List className='wk-parent-tabs' aria-label={t(strings.tabs)}>
        {TABS.map((value) => (
          <Tabs.Trigger key={value} value={value} className='wk-parent-tab'>
            {t(strings[`tab-${value}`])}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <main className='wk-parent-main'>
        <Alerts />
        {childPage('overview', (shown, view) => (
          <Overview profile={shown} view={view} />
        ))}
        {childPage('skills', (shown, view) => (
          <SkillsPracticed profile={shown} progress={view.progress} settings={view.settings} />
        ))}
        {childPage('pictures', (shown) => (
          <PicturesSection profile={shown} />
        ))}
        {childPage('settings', (shown, view) => (
          <ChildSettings profile={shown} settings={view.settings} />
        ))}
        {page(
          'family',
          <>
            <ProfilesSection />
            <AdoptSection />
            <BackupSection />
          </>,
        )}
        {page(
          'app',
          <>
            <AppSettings />
            <PrivacySection />
            <AboutSection />
            <AccessSection />
            <SupportDetails />
            <ThirdPartyNotices />
          </>,
        )}
      </main>
    </Tabs.Root>
  );
}

/** A page about one child, once their saved things are read. */
function ChildPage({
  profile,
  inView,
  children,
}: {
  profile: Profile;
  inView: ChildInView | null;
  children: (view: ChildInView) => ReactNode;
}) {
  const store = useSessionStore();
  if (inView?.profileId !== profile.id) return <p className='wk-parent-empty'>{t(strings.childOpening)}</p>;
  if (inView.unreadable) {
    return (
      <div className='wk-parent-section'>
        <p role='alert' className='wk-parent-problem-text'>
          {t(strings.childUnreadable)}
        </p>
        <ProfileBadge profile={profile} />
        <div className='wk-parent-row'>
          <Button
            icon={<RotateCcw className='wk-lucide' aria-hidden='true' />}
            onClick={() => store.viewProfile(profile.id)}
          >
            {t(strings.tryAgain)}
          </Button>
        </div>
      </div>
    );
  }
  if (!inView.loaded) return <p className='wk-parent-empty'>{t(strings.childOpening)}</p>;
  return children(inView);
}

/** What went wrong with saved data, above every page. */
function Alerts() {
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
