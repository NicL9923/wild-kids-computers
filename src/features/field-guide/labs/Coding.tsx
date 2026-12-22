import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eraser,
  Flower2,
  Mountain,
  Play,
  Plus,
  Square,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCarry } from '../../../activityShell/carry/useCarry.ts';
import { useScope } from '../../../activityShell/useScope.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { useSpeakControl } from '../useSpeakControl.ts';
import type { LabProps } from './Lab.tsx';
import { LabFrame } from './LabFrame.tsx';
import { strings } from './strings.ts';

const arrows = { right: ArrowRight, up: ArrowUp, left: ArrowLeft, down: ArrowDown };
type Move = keyof typeof arrows;
interface Garden {
  width: number;
  height: number;
  rocks: readonly number[];
  limit: number;
  moves: readonly Move[];
}
const gardens: Record<LabProps['band'], Garden> = {
  'band-3-5': { width: 3, height: 2, rocks: [], limit: 4, moves: ['right', 'up'] },
  'band-6-8': { width: 4, height: 3, rocks: [5, 6], limit: 8, moves: ['left', 'up', 'down', 'right'] },
  'band-9-12': { width: 5, height: 4, rocks: [1, 6, 8, 13, 16], limit: 12, moves: ['left', 'up', 'down', 'right'] },
};

function trace(garden: Garden, program: readonly Move[]) {
  const { width, height, rocks } = garden;
  let at = width * (height - 1);
  const path = [at];
  for (const move of program) {
    const x = (at % width) + (move === 'left' ? -1 : move === 'right' ? 1 : 0);
    const y = Math.floor(at / width) + (move === 'up' ? -1 : move === 'down' ? 1 : 0);
    const next = y * width + x;
    if (x < 0 || x >= width || y < 0 || y >= height || rocks.includes(next)) break;
    at = next;
    path.push(at);
  }
  return path;
}

function Bee() {
  return (
    <svg
      className='wk-lab-bee'
      viewBox='0 0 80 76'
      role='img'
      aria-label={t(strings.bee)}
      stroke='var(--wk-color-text)'
      strokeWidth='3.5'
      strokeLinecap='round'
    >
      <path d='M33 34C0 26 11 1 25 8Q36 13 36 28C39 -2 69 2 56 23L44 34' fill='var(--wk-color-surface)' />
      <path d='M16 41L4 46L16 51M59 30Q56 20 67 15' fill='none' />
      <ellipse cx='41' cy='46' rx='29' ry='21' fill='var(--wk-color-accent)' />
      <path d='M30 28Q20 45 30 64M43 27Q35 46 43 65' strokeWidth='7' fill='none' />
      <circle cx='56' cy='42' r='2' />
      <path d='M54 52Q59 58 65 51' fill='none' />
    </svg>
  );
}

export function Coding(props: LabProps) {
  const garden = gardens[props.band];
  const { width, height, rocks, limit } = garden;
  const scope = useScope();
  const sayControl = useSpeakControl(props.speakLabel, props.muted);
  const [program, setProgram] = useState<readonly Move[]>([]);
  const [step, setStep] = useState<number | null>(null);
  const path = trace(garden, program);
  const blocked = path.length <= program.length;
  const end = blocked ? path.length : program.length;
  const running = step !== null && step < end;
  const finished = step === end;
  const at = path[Math.min(step ?? 0, path.length - 1)];
  const full = program.length === limit;
  const intro = rocks.length ? strings.codingRocks : strings.coding;
  const result = blocked ? strings.blocked : at === width - 1 ? strings.reached : strings.short;
  const prompt = finished ? result : full && !running ? strings.full : intro;

  useEffect(() => {
    if (step !== null && running) return scope.setTimeout(() => setStep(step + 1), 600);
    return undefined;
  }, [scope, step, running]);

  function edit(next: readonly Move[]) {
    setStep(null);
    setProgram(next);
  }

  function append(move: Move) {
    if (!running && !full) edit([...program, move]);
    return true;
  }

  const carry = useCarry<Move, 'program'>(
    { scope, play: () => undefined },
    {
      kind: 'targets',
      accepts: () => !running && !full,
      onClick: append,
      onDrop: append,
    },
  );

  return (
    <LabFrame {...props} finished={finished} running={running} prompt={prompt}>
      <div className='wk-lab-pair'>
        <div className='wk-lab-garden' style={{ gridTemplateColumns: `repeat(${width}, 1fr)` }}>
          {Array.from({ length: width * height }, (_, cell) => (
            <div key={cell} data-flower={cell === width - 1} data-visited={path.slice(0, step ?? 0).includes(cell)}>
              {rocks.includes(cell) && <Mountain aria-label={t(strings.rock)} />}
              {cell === width - 1 && <Flower2 className='wk-lab-flower' aria-label={t(strings.flower)} />}
              {cell === at && <Bee />}
            </div>
          ))}
        </div>
        <div className='wk-lab-stack'>
          <div className='wk-lab-row'>
            {garden.moves.map((move) => {
              const Icon = arrows[move];
              const itemProps = carry.item(move);
              const speechProps = sayControl(strings[move]);
              return (
                <button
                  type='button'
                  key={move}
                  {...itemProps}
                  {...speechProps}
                  onBlur={(event) => {
                    itemProps.onBlur();
                    speechProps.onBlur(event);
                  }}
                  disabled={full || running}
                  aria-label={t(strings[move])}
                  onClick={(event) => {
                    if (event.detail === 0) append(move);
                  }}
                >
                  <Icon aria-hidden />
                </button>
              );
            })}
          </div>
          <fieldset className='wk-lab-program' aria-label={t(strings.steps)} {...carry.target('program')}>
            {program.map((move, index) => {
              const Icon = arrows[move];
              return (
                <button
                  key={index}
                  type='button'
                  disabled={running}
                  aria-current={running && index === step ? 'step' : undefined}
                  data-blocked={finished && blocked && index === end - 1}
                  aria-label={[t(strings.remove), index + 1, t(strings[move])].join(' ')}
                  {...sayControl(strings.remove)}
                  onClick={() => edit(program.filter((_, i) => i !== index))}
                >
                  <Icon aria-hidden />
                  <X aria-hidden />
                </button>
              );
            })}
            {!full && (
              <span aria-hidden>
                <Plus />
              </span>
            )}
          </fieldset>
          <div className='wk-lab-row'>
            <button
              type='button'
              className='wk-lab-main'
              disabled={!program.length}
              {...sayControl(running ? strings.stop : strings.run)}
              onClick={() => setStep(running ? null : 0)}
            >
              {running ? <Square aria-hidden /> : <Play aria-hidden />}
              {t(running ? strings.stop : strings.run)}
            </button>
            <button
              type='button'
              disabled={running || !program.length}
              {...sayControl(strings.clear)}
              onClick={() => edit([])}
            >
              <Eraser aria-hidden />
              {t(strings.clear)}
            </button>
          </div>
        </div>
      </div>
    </LabFrame>
  );
}
