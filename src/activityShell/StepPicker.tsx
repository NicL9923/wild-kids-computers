import { createElement, useEffect, useState, type ComponentType } from 'react';
import { useLocale, useT } from '../app/i18n/LocaleProvider.tsx';
import { useBand } from '../app/session/sessionHooks.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { ActivityDefinition, ActivityStep } from '../core/activityKit/defineActivity.ts';
import { asLookBand, isBandAtLeast, type LookBand } from '../core/bands.ts';
import { t } from '../core/strings/defineStrings.ts';
import { numberHandle } from '../core/strings/shared/index.ts';
import { Screen } from '../components/ui/Screen.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { ChoicePages } from './ChoicePages.tsx';
import './place.css';
import { AREA_PATH } from './paths.ts';
import { ExitControl, InstructionControl, MuteControl } from './ShellControls.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';
import { ScreenHeading } from '../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

type LoadedStepPicture = ComponentType<{
  readonly step: ActivityStep;
  readonly index: number;
  readonly band: LookBand;
}>;

const loadedPictures = new WeakMap<ActivityDefinition, LoadedStepPicture>();

function isStepPicture(value: unknown): value is LoadedStepPicture {
  return typeof value === 'function';
}

function useStepPicture(definition: Extract<ActivityDefinition, { kind: 'sequence' }>): LoadedStepPicture | null {
  const loader = definition.loadStepPicture;
  const cached = loadedPictures.get(definition) ?? null;
  const [loaded, setLoaded] = useState<{
    readonly forDefinition: ActivityDefinition;
    readonly component: LoadedStepPicture;
  } | null>(null);
  useEffect(() => {
    if (loader === undefined || loadedPictures.has(definition)) return;
    let active = true;
    const load = async (): Promise<void> => {
      try {
        const module = await loader();
        const component: unknown = module.default;
        if (!isStepPicture(component)) return;
        loadedPictures.set(definition, component);
        if (active) setLoaded({ forDefinition: definition, component });
      } catch {
        // Keep showing the step number when an optional preview fails to load.
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [definition, loader]);
  if (loader === undefined) return null;
  if (cached !== null) return cached;
  return loaded?.forDefinition === definition ? loaded.component : null;
}

/**
 * The step picker of a sequence activity. It shows every step the child has reached, numbered
 * from one, in pages that open on the furthest, so a child can go back to any of them. Steps not reached yet are not shown at all,
 * so nothing looks locked. A sequence may also supply a short `stepLabel` or a lazy
 * `loadStepPicture` preview for each step.
 */
export function StepPicker({
  definition,
  reachable,
  onPick,
}: {
  definition: Extract<ActivityDefinition, { kind: 'sequence' }>;
  reachable: number;
  onPick: (step: number) => void;
}) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  const band = useBand();
  const prompt = isBandAtLeast(band, 'band-9-12') ? strings.chooseLesson : strings.pickAStep;
  const steps = definition.steps.slice(0, Math.max(1, reachable));
  const [anchor, setAnchor] = useState(() => steps.at(-1)?.id ?? null);
  const Picture = useStepPicture(definition);
  useEffect(() => {
    void audio.speak(prompt, { locale });
  }, [audio, locale, prompt]);

  return (
    <div
      className='wk-activity-screen wk-place'
      data-activity={definition.id}
      data-area={definition.area}
      data-screen='steps'
    >
      <Screen
        exit={<ExitControl to={AREA_PATH(definition.area)} label={controls.goBack} />}
        instruction={
          <InstructionControl instruction={[prompt]} onReplay={() => void audio.speak(prompt, { locale })} />
        }
        end={<MuteControl />}
      >
        <div className='wk-area'>
          <ScreenHeading className='wk-visually-hidden'>{tr(definition.title)}</ScreenHeading>
          <ChoicePages
            anchor={anchor}
            onAnchorChange={setAnchor}
            items={steps.map((step, index) => ({
              key: step.id,
              content: (
                <StepTile
                  step={step}
                  index={index}
                  band={asLookBand(band)}
                  stepLabel={definition.stepLabel?.(step, index)}
                  Picture={Picture}
                  onPick={onPick}
                />
              ),
            }))}
          />
        </div>
      </Screen>
    </div>
  );
}

function StepTile({
  step,
  index,
  band,
  stepLabel,
  Picture,
  onPick,
}: {
  step: ActivityStep;
  index: number;
  band: LookBand;
  stepLabel: string | undefined;
  Picture: LoadedStepPicture | null;
  onPick: (step: number) => void;
}) {
  const number = numberHandle(index + 1);
  const spoken = useSpokenLabel(number);
  const hasLabel = stepLabel !== undefined && stepLabel.trim() !== '';
  const accessibleName = hasLabel ? `${t(number)}: ${stepLabel}` : t(number);
  return (
    <Tile
      picture={
        Picture === null ? (
          <span className='wk-step-number' aria-hidden='true'>
            {t(number)}
          </span>
        ) : (
          <span className='wk-step-picture' aria-hidden='true'>
            {createElement(Picture, { step, index, band })}
            <span className='wk-step-badge'>{t(number)}</span>
          </span>
        )
      }
      label={hasLabel ? stepLabel : t(number)}
      labelHidden={!hasLabel}
      aria-label={accessibleName}
      data-step={index}
      onClick={() => onPick(index)}
      {...spoken}
    />
  );
}
