import { useEffect, useState } from 'react';
import { useBand } from '../app/session/sessionHooks.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import type { ActivityDefinition } from '../core/activityKit/defineActivity.ts';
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

/**
 * The step picker of a sequence activity. It shows every step the child has reached, numbered
 * from one, in pages that open on the furthest, so a child can go back to any of them. Steps not reached yet are not shown at all,
 * so nothing looks locked.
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
  const prompt = useBand() === 'band-9-12' ? strings.chooseLesson : strings.pickAStep;
  const steps = definition.steps.slice(0, Math.max(1, reachable));
  const [anchor, setAnchor] = useState(() => steps.at(-1)?.id ?? null);
  useEffect(() => {
    void audio.speak(prompt);
  }, [audio, prompt]);

  return (
    <div
      className='wk-activity-screen wk-place'
      data-activity={definition.id}
      data-area={definition.area}
      data-screen='steps'
    >
      <Screen
        exit={<ExitControl to={AREA_PATH(definition.area)} label={controls.goBack} />}
        instruction={<InstructionControl instruction={[prompt]} onReplay={() => void audio.speak(prompt)} />}
        end={<MuteControl />}
      >
        <div className='wk-area'>
          <ScreenHeading className='wk-visually-hidden'>{t(definition.title)}</ScreenHeading>
          <ChoicePages
            anchor={anchor}
            onAnchorChange={setAnchor}
            items={steps.map((step, index) => ({ key: step.id, content: <StepTile index={index} onPick={onPick} /> }))}
          />
        </div>
      </Screen>
    </div>
  );
}

function StepTile({ index, onPick }: { index: number; onPick: (step: number) => void }) {
  const number = numberHandle(index + 1);
  const spoken = useSpokenLabel(number);
  return (
    <Tile
      picture={
        <span className='wk-step-number' aria-hidden='true'>
          {t(number)}
        </span>
      }
      label={t(number)}
      labelHidden
      data-step={index}
      onClick={() => onPick(index)}
      {...spoken}
    />
  );
}
