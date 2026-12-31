import { forgetTiles } from '../../activityShell/lastTile.ts';
import { BookOpen } from 'lucide-react';
import { Button } from '../../components/ui/Button.tsx';
import { GUIDE_PATH } from '../../features/field-guide/paths.ts';
import { strings as guide } from '../../features/field-guide/strings.ts';
import { Navigate, useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { useAudio, useMute } from '../../audio/AudioProvider.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { HomeMap, type HomeMapPlace } from '../../components/ui/HomeMap.tsx';
import { areaPicture, HOME_PLACE_IDS, type HomePlaceId } from '../../components/ui/homePlaces.ts';
import { AREAS, isArea, isAreaForBand, type AreaId } from '../../core/activityKit/defineActivity.ts';
import { systemScheduler } from '../../core/activityKit/scheduler.ts';
import { isBandAtLeast, type Band } from '../../core/bands.ts';
import { areaHasDefinedActivities } from '../../registry/areaPresence.ts';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { useSessionLimit } from '../closing/useSessionLimit.ts';
import { resolvePlaceLocale, useLocale, useT } from '../i18n/LocaleProvider.tsx';
import { FIELD_GUIDE_SPOKEN_ES, IN_ENGLISH_SPOKEN_ES } from '../i18n/spanishMarks.ts';
import { strings as i18nStrings } from '../i18n/strings.ts';
import { PARENT_CORNER_PATH, placePath, START_PATH } from '../paths.ts';
import { useActiveProfile, useBand, useProfiles, useSessionStatus, useSettings } from '../session/sessionHooks.ts';
import { ReplayButton, useSpeakOnShow } from '../shell/Instruction.tsx';
import { strings as shellStrings } from '../shell/strings.ts';
import { strings } from './strings.ts';
import '../shell/shell.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../../core/strings/shared/controls.ts';

const INSTRUCTION = [strings.instruction];
const OLDER_INSTRUCTION = [strings.choosePlace];
const PRELOAD_DELAY_MS = 200;

function isPlaceId(value: string | undefined): value is HomePlaceId {
  return (HOME_PLACE_IDS as readonly (string | undefined)[]).includes(value);
}

/**
 * Loads the area screen's code once the meadow has painted and the app is idle, so the first
 * place opens at once. WebKit has no idle callback, so it waits a moment there instead.
 */
function useAreaScreenPreload(band: Band): void {
  const router = useRouter();
  useEffect(() => {
    const firstArea = AREAS.find((area) => isAreaForBand(area, band) && areaHasDefinedActivities(area)) ?? AREAS[0];
    const preload = () => void router.preloadRoute({ to: placePath(firstArea) });
    if (!('requestIdleCallback' in globalThis)) return systemScheduler().setTimeout(preload, PRELOAD_DELAY_MS);
    const id = globalThis.requestIdleCallback(preload, { timeout: PRELOAD_DELAY_MS * 10 });
    return () => globalThis.cancelIdleCallback(id);
  }, [band, router]);
}

/**
 * Checks whether an optional area (such as `life-prep`) has at least one open game for this child.
 * Skips loading the activity registry altogether while no activities exist in the area or the
 * child's band is too young, keeping startup within its script budget.
 */
const NO_OPEN_AREAS: ReadonlySet<AreaId> = new Set();

function useOpenOptionalAreas(band: Band): ReadonlySet<AreaId> {
  const { settings } = useSettings();
  const candidates = useMemo(
    () => AREAS.filter((area) => area === 'life-prep' && isAreaForBand(area, band) && areaHasDefinedActivities(area)),
    [band],
  );
  const [open, setOpen] = useState<ReadonlySet<AreaId>>(NO_OPEN_AREAS);
  useEffect(() => {
    if (candidates.length === 0) return;
    let live = true;
    async function load() {
      const [visibility, activities, resolved] = await Promise.all([
        import('../../core/activityKit/visibility.ts'),
        import('../../registry/activities.ts'),
        import('../../registry/activityVisibility.ts'),
      ]);
      if (!live) return;
      const definitions = activities.allActivityModules.map((module) => module.definition);
      const active = resolved.resolvedVisibilityFor(band, settings);
      setOpen(
        new Set(candidates.filter((area) => visibility.visibleActivitiesFor(definitions, area, active).length > 0)),
      );
    }
    void load();
    return () => {
      live = false;
    };
  }, [band, candidates, settings]);
  return candidates.length === 0 ? NO_OPEN_AREAS : open;
}

/** The home map for the active child. Without one ready, the start screen decides what comes first. */
export default function HomeScreen() {
  const status = useSessionStatus();
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  return <Meadow />;
}

function Meadow() {
  useEffect(forgetTiles, []);
  const navigate = useNavigate();
  const audio = useAudio();
  const [muted, toggleMute] = useMute();
  const { profiles } = useProfiles();
  const profile = useActiveProfile();
  const band = useBand();
  const { appLocale, translatedNamespaces } = useLocale();
  const tr = useT();
  const instruction = isBandAtLeast(band, 'band-9-12') ? OLDER_INSTRUCTION : INSTRUCTION;
  const { closeIfLimitReached } = useSessionLimit();
  const spokenPlace = useRef<HomePlaceId | null>(null);
  const spokenGuide = useRef(false);
  useSpeakOnShow(instruction);
  useAreaScreenPreload(band);
  const openOptionalAreas = useOpenOptionalAreas(band);

  const go = (to: string) => {
    if (closeIfLimitReached()) return;
    void navigate({ to });
  };

  const placeIsEnglish = (id: HomePlaceId | 'field-guide') =>
    appLocale === 'es' && resolvePlaceLocale(id, band, appLocale, translatedNamespaces) === 'en';
  const placeLabel = (id: HomePlaceId) =>
    id === 'early-learning' && isBandAtLeast(band, 'band-9-12')
      ? strings['place-early-learning-older']
      : strings[`place-${id}`];
  const place = (id: HomePlaceId): HomeMapPlace => ({
    id,
    label: tr(placeLabel(id)),
    picture: areaPicture(id, band),
    ...(placeIsEnglish(id) ? { badge: tr(i18nStrings.inEnglish) } : {}),
    onSelect: () => go(placePath(id)),
  });
  const places: HomeMapPlace[] = HOME_PLACE_IDS.filter((id) => {
    if (!isArea(id)) return true;
    if (!isAreaForBand(id, band)) return false;
    if (id === 'life-prep') return openOptionalAreas.has(id);
    return true;
  }).map(place);

  // Each place says its name once when the pointer or the keyboard reaches it. HomeMap renders
  // the buttons, so the names come from events that bubble up to this wrapper.
  const speakPlace = (target: EventTarget) => {
    const reached = target instanceof Element ? target.closest<HTMLElement>('[data-place]')?.dataset.place : undefined;
    if (!isPlaceId(reached) || reached === spokenPlace.current) return;
    spokenPlace.current = reached;
    const label = placeLabel(reached);
    void audio.speakLabel(placeIsEnglish(reached) ? [label, IN_ENGLISH_SPOKEN_ES] : label, { locale: appLocale });
  };
  const forgetPlace = (event: PointerEvent | FocusEvent) => {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest('[data-place]') : null;
    if (next === null) spokenPlace.current = null;
  };
  const guideIsEnglish = placeIsEnglish('field-guide');
  const speakGuide = () => {
    if (spokenGuide.current) return;
    spokenGuide.current = true;
    const label = appLocale === 'es' ? FIELD_GUIDE_SPOKEN_ES : guide.title;
    void audio.speakLabel(guideIsEnglish ? [label, IN_ENGLISH_SPOKEN_ES] : label, { locale: appLocale });
  };
  const forgetGuide = () => {
    spokenGuide.current = false;
  };

  return (
    <div className='wk-home'>
      <ScreenHeading className='wk-visually-hidden'>{tr(strings.title)}</ScreenHeading>
      {/* The top bar comes first so Tab reaches it first, as the eye does; CSS lays it over the map. */}
      <header className='wk-screen-bar wk-home-bar'>
        <div className='wk-screen-slot' data-slot='exit'>
          {profiles.length > 1 && profile !== null && (
            <IconButton
              label={tr(strings.changePlayer)}
              icon={<Avatar avatarId={profile.avatarId} size='var(--wk-icon-size)' />}
              onClick={() => void navigate({ to: START_PATH })}
            />
          )}
          {/* In the top bar, which no place reaches, so it can never cover a place's name. */}
          <Button
            className='wk-guide-launch'
            icon={
              <span className='wk-guide-launch-icons' aria-hidden='true'>
                <Avatar avatarId='fox' size='var(--wk-guide-fox-size)' />
                <BookOpen className='wk-lucide wk-guide-book' />
              </span>
            }
            onClick={() => go(GUIDE_PATH)}
            onFocus={speakGuide}
            onBlur={forgetGuide}
            onPointerEnter={speakGuide}
            onPointerLeave={forgetGuide}
          >
            <span className='wk-reading-text'>
              {tr(appLocale === 'es' ? i18nStrings.fieldGuideTitle : guide.title)}
            </span>
            {guideIsEnglish && <span className='wk-lang-badge'>{tr(i18nStrings.inEnglish)}</span>}
          </Button>
        </div>
        <div className='wk-screen-slot' data-slot='instruction'>
          <ReplayButton handles={instruction} />
        </div>
        <div className='wk-screen-slot' data-slot='end'>
          <IconButton
            label={tr(controls.soundOff)}
            icon={<InterfaceIcon name={muted ? 'sound-off' : 'sound-on'} />}
            pressed={muted}
            onClick={toggleMute}
          />
        </div>
      </header>
      <main>
        <div
          className='wk-home-map-frame'
          onPointerOver={(event) => speakPlace(event.target)}
          onFocus={(event) => speakPlace(event.target)}
          onPointerOut={forgetPlace}
          onBlur={forgetPlace}
        >
          <HomeMap label={tr(strings.title)} places={places} />
        </div>
      </main>
      <div className='wk-corner-control'>
        <IconButton
          label={tr(shellStrings.grownUps)}
          icon={<InterfaceIcon name='parent-corner' />}
          onClick={() => void navigate({ to: PARENT_CORNER_PATH })}
        />
      </div>
    </div>
  );
}
