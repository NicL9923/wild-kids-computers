import { ArrowRight, BookOpen, Check, FileText, Paintbrush, Play, Users } from 'lucide-react';
import { useCallback, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { InstructionControl, MuteControl } from '../../activityShell/ShellControls.tsx';
import '../../activityShell/activityShell.css';
import { useParentGate } from '../../app/parent-gate/ParentGate.tsx';
import { useActivityState, useSettings, useStorageProblems, useTestInfo } from '../../app/session/sessionHooks.ts';
import { useSpeakOnShow } from '../../app/shell/Instruction.tsx';
import { useAudio, useMute } from '../../audio/AudioProvider.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { IconButton } from '../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { Screen } from '../../components/ui/Screen.tsx';
import { isActivityVisible } from '../../core/activityKit/visibility.ts';
import { servesBand } from '../../core/bands.ts';
import {
  lessonPreviewIcons,
  lessonResultIcon,
  modules,
  type Lesson,
  type Topic,
} from '../../core/curriculum/catalog/index.ts';
import type { PaintGuide } from '../../core/curriculum/catalog/schema.ts';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { completeLesson, journalDocument } from '../../core/curriculum/journal.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings as controls } from '../../core/strings/shared/controls.ts';
import { strings as feedback } from '../../core/strings/shared/feedback.ts';
import { activityById } from '../../registry/activities.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { ColoringScreen } from './ColoringScreen.tsx';
import { DoItStep } from './DoItStep.tsx';
import { GuideArt, PAGE_HEIGHT, PAGE_WIDTH } from './GuideArt.tsx';
import { hasLab, Lab } from './labs/Lab.tsx';
import { PagedGrid } from './PagedGrid.tsx';
import { ParentNotes } from './ParentNotes.tsx';
import { strings } from './strings.ts';
import type { KeepColoring } from './useColoringKeeper.ts';
import { useSpeakControl } from './useSpeakControl.ts';
import './guide.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';

type View =
  | { kind: 'shelf' }
  | { kind: 'topic' | 'paint' | 'lab'; topic: Topic }
  | { kind: 'demo' | 'check' | 'practice'; topic: Topic; lesson: Lesson }
  | { kind: 'notes' };

const same = (...handles: SpokenHandle[]) => ({ shown: handles, spoken: handles });

/** What a view says when it opens, and replay says again, and which part the instruction line shows. */
function instruction(view: View, seed: number): { shown: SpokenHandle[]; spoken: SpokenHandle[] } {
  switch (view.kind) {
    case 'shelf':
      return same(strings.welcome);
    case 'topic':
      return { shown: [strings.choose], spoken: [view.topic.title, strings.choose] };
    case 'paint':
      return same(strings.drawing);
    case 'demo':
      return { shown: [view.lesson.title], spoken: [view.lesson.title, view.lesson.demo] };
    case 'check': {
      if (view.lesson.doIt !== undefined) {
        return same(view.lesson.doIt.prompt);
      }
      const { question, choices, id } = view.lesson;
      const labels = choiceOrder(id, seed, choices.length).flatMap((i) => choices[i]?.label ?? []);
      return { shown: [question], spoken: [question, ...labels] };
    }
    case 'practice':
      return {
        shown: [strings.practice],
        spoken: [feedback.yes, view.lesson.because, strings.practice, view.lesson.practice],
      };
    case 'lab':
    case 'notes':
      return same();
  }
}

function freshSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

interface Props {
  profile: Profile;
  exit: () => void;
  openPaint?: (guide: PaintGuide) => void;
  openActivity?: (activityId: string) => void;
  closeIfLimitReached?: () => boolean;
  /** Set while there is work to save. Whoever leaves the guide calls it and stays if it says so. */
  keepRef: RefObject<KeepColoring | null>;
}
export function FieldGuide({ profile, exit, openPaint, openActivity, closeIfLimitReached, keepRef }: Props) {
  const [view, setView] = useState<View>({ kind: 'shelf' });
  const [misses, setMisses] = useState(0);
  const [paperChosen, setPaperChosen] = useState(false);
  const [shelfPage, setShelfPage] = useState(0);
  const [lessonPage, setLessonPage] = useState(0);
  const [labPrompt, setLabPrompt] = useState<SpokenHandle | null>(null);
  const { state, update, loaded, unreadable, reopen } = useActivityState('field-guide', journalDocument);
  const { settings } = useSettings();
  const { saveProblem } = useStorageProblems();
  const { band } = profile;
  const audio = useAudio();
  const [muted] = useMute();
  const gate = useParentGate();
  const test = useTestInfo();
  const [fresh] = useState(freshSeed);
  const seed = test?.seed ?? fresh;
  const speak = useCallback(
    (handle: SpokenHandle) => {
      void audio.speak(handle);
    },
    [audio],
  );
  const speakLabel = useCallback(
    (handle: SpokenHandle) => {
      void audio.speakLabel(handle);
    },
    [audio],
  );
  const current = useMemo(() => instruction(view, seed), [view, seed]);
  const handles = useMemo(
    () => (unreadable ? [strings.trouble] : loaded ? current.spoken : []),
    [current, loaded, unreadable],
  );
  useSpeakOnShow(handles);
  const shown = unreadable ? [strings.trouble] : view.kind === 'lab' && labPrompt ? [labPrompt] : current.shown;
  const replay = view.kind === 'lab' && labPrompt ? [labPrompt] : handles;
  const go = (next: View) => {
    if (closeIfLimitReached?.()) return;
    setMisses(0);
    setPaperChosen(false);
    setLabPrompt(null);
    if (view.kind === 'shelf') setLessonPage(0);
    setView(next);
  };
  const leaving = useRef(false);
  const back = async () => {
    if (leaving.current) return;
    // A coloring page is let go only once the gallery has it.
    leaving.current = true;
    const kept = (await keepRef.current?.()) ?? true;
    leaving.current = false;
    if (!kept) return;
    if (view.kind === 'shelf') exit();
    else if (view.kind === 'topic' || view.kind === 'notes') go({ kind: 'shelf' });
    else go({ kind: 'topic', topic: view.topic });
  };
  const swipe = useRef<number | null>(null);
  const sayControl = useSpeakControl(speakLabel, muted);
  const ask = async () => {
    if (await gate('field-guide')) go({ kind: 'notes' });
  };
  const heading =
    'lesson' in view
      ? view.lesson.title
      : 'topic' in view
        ? view.topic.title
        : view.kind === 'notes'
          ? strings.overview
          : strings.title;

  function tile(label: SpokenHandle, picture: ReactNode, onClick: () => void) {
    return (
      <Button className='fg-tile' {...sayControl(label)} onClick={onClick}>
        <span className='fg-picture' aria-hidden='true'>
          {picture}
        </span>
        {t(label)}
      </Button>
    );
  }
  function content() {
    if (unreadable) return <Button onClick={reopen}>{t(strings.reopen)}</Button>;
    if (!loaded) return null;
    switch (view.kind) {
      case 'shelf':
        return (
          <PagedGrid
            page={shelfPage}
            onPage={setShelfPage}
            sayControl={sayControl}
            items={modules.map((topic) => ({
              key: topic.id,
              node: tile(
                topic.title,
                <svg viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}>
                  <GuideArt topic={topic.id} preview />
                </svg>,
                () => go({ kind: 'topic', topic }),
              ),
            }))}
          />
        );
      case 'notes':
        return <ParentNotes journal={state} update={update} />;
      case 'topic': {
        const { topic } = view;
        const lessons = topic.lessons
          .filter((lesson) => servesBand([lesson.band], band))
          .map((lesson) => ({
            key: lesson.id,
            node: tile(
              lesson.title,
              lessonPreviewIcons(lesson).map((iconId, index) => <CatalogIcon key={`${iconId}-${index}`} id={iconId} />),
              () => go({ kind: 'demo', topic, lesson }),
            ),
          }));
        const play = hasLab(topic.id)
          ? [{ key: 'lab', node: tile(strings.lab, <Play className='wk-lucide' />, () => go({ kind: 'lab', topic })) }]
          : [];
        const savedPage = state.pages[topic.id];
        const hasSavedArt =
          savedPage !== undefined && (savedPage.fills.some((fill) => fill !== null) || savedPage.lines.length > 0);
        const paint = {
          key: 'paint',
          node: tile(
            strings.paint,
            <svg viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}>
              <GuideArt topic={topic.id} page={savedPage} preview={!hasSavedArt} />
            </svg>,
            () => go({ kind: 'paint', topic }),
          ),
        };
        return (
          <PagedGrid
            page={lessonPage}
            onPage={setLessonPage}
            sayControl={sayControl}
            items={[...lessons, ...play, paint]}
          />
        );
      }
      case 'lab':
        return (
          hasLab(view.topic.id) && (
            <Lab
              band={band}
              seed={seed}
              topic={view.topic.id}
              speak={speak}
              speakLabel={speakLabel}
              play={(name) => audio.play(name)}
              show={setLabPrompt}
              muted={muted}
              effects={audio.volume.effects}
              checkpoint={closeIfLimitReached}
            />
          )
        );
      case 'paint': {
        const key = view.topic.id;
        return (
          <ColoringScreen
            key={key}
            topic={key}
            page={state.pages[key]}
            checkpoint={closeIfLimitReached}
            keepRef={keepRef}
            save={(page) => update((prev) => ({ ...prev, pages: { ...prev.pages, [key]: page } }))}
          />
        );
      }
      case 'demo':
        return (
          <div className='fg-center'>
            <div className='fg-example' aria-hidden='true'>
              <CatalogIcon id={view.lesson.demoIcon} />
            </div>
            <p className='fg-lesson-text'>{t(view.lesson.demo)}</p>
            <Button variant='primary' {...sayControl(strings.check)} onClick={() => go({ ...view, kind: 'check' })}>
              {t(strings.check)}
              <ArrowRight />
            </Button>
          </div>
        );
      case 'check': {
        const { lesson } = view;
        const onWrong = () => {
          const next = misses + 1;
          setMisses(next);
          if (next === 1) void audio.speakSequence([strings.retry, lesson.demo]);
          else void audio.speakSequence([strings.retry, lesson.demo, lesson.because]);
        };
        const onComplete = () => {
          audio.play('chime');
          update((prev) => completeLesson(prev, lesson.id, new Date()));
          go({ ...view, kind: 'practice' });
        };
        if (lesson.doIt !== undefined) {
          return (
            <DoItStep
              lesson={lesson}
              band={band}
              seed={seed}
              misses={misses}
              speak={speak}
              speakLabel={speakLabel}
              play={(name) => audio.play(name)}
              sayControl={sayControl}
              onWrong={onWrong}
              onComplete={onComplete}
              checkpoint={closeIfLimitReached}
            />
          );
        }
        const choose = (index: number) => {
          if (lesson.answer !== index) {
            onWrong();
            return;
          }
          onComplete();
        };
        return (
          <>
            <PagedGrid
              page={0}
              onPage={() => undefined}
              sayControl={sayControl}
              items={choiceOrder(lesson.id, seed, lesson.choices.length).flatMap((index) => {
                const choice = lesson.choices[index];
                if (!choice) return [];
                const node = tile(choice.label, <CatalogIcon id={choice.icon} />, () => choose(index));
                return [{ key: choice.label.id, node }];
              })}
            />
            <output className='fg-clue'>
              {misses === 1 && (
                <>
                  <span>{t(strings.retry)}</span> <span>{t(lesson.demo)}</span>
                </>
              )}
              {misses >= 2 && (
                <>
                  <span>{t(strings.retry)}</span> <span>{t(lesson.because)}</span>
                </>
              )}
            </output>
          </>
        );
      }
      case 'practice': {
        const { lesson } = view;
        const answerIcon = lessonResultIcon(lesson);
        const linkedActivity = lesson.activityId ? activityById(lesson.activityId) : undefined;
        const canOpenLinkedActivity =
          linkedActivity !== undefined &&
          openActivity !== undefined &&
          isActivityVisible(linkedActivity, resolvedVisibilityFor(band, settings));
        const canPaint = lesson.paint !== undefined && openPaint !== undefined;
        return (
          <div className='fg-center'>
            <div className='fg-example fg-practice-art' aria-hidden='true'>
              <CatalogIcon id={answerIcon} />
              <span className='fg-practice-check'>
                <Check />
              </span>
            </div>
            <p className='fg-lesson-text'>{t(lesson.because)}</p>
            <p className='fg-lesson-text'>{t(lesson.practice)}</p>
            {canPaint && (
              <div className='fg-row'>
                <Button
                  {...sayControl(strings.paintIt)}
                  onClick={() => {
                    if (lesson.paint !== undefined) openPaint(lesson.paint);
                  }}
                >
                  <Paintbrush />
                  {t(strings.paintIt)}
                </Button>
                <Button
                  aria-pressed={paperChosen}
                  {...sayControl(strings.onPaper)}
                  onClick={() => {
                    setPaperChosen(true);
                    void audio.speak(strings.onPaperSay);
                  }}
                >
                  <FileText />
                  {t(strings.onPaper)}
                </Button>
              </div>
            )}
            {paperChosen && <output className='fg-paper-note'>{t(strings.onPaperSay)}</output>}
            {canOpenLinkedActivity && (
              <div className='fg-row'>
                <Button {...sayControl(linkedActivity.title)} onClick={() => openActivity(linkedActivity.id)}>
                  <Play />
                  <span>{t(strings.tryInApp)}</span>
                  <span className='fg-link-name'>{t(linkedActivity.title)}</span>
                </Button>
              </div>
            )}
            <div className='fg-row'>
              <Button variant='primary' {...sayControl(view.topic.title)} onClick={() => void back()}>
                <BookOpen />
                {t(view.topic.title)}
              </Button>
              <Button {...sayControl(strings.parents)} onClick={() => void ask()}>
                <Users />
                {t(strings.parents)}
              </Button>
            </div>
          </div>
        );
      }
    }
  }

  return (
    <div
      className='fg'
      data-view={view.kind}
      onTouchStart={(e) => {
        swipe.current =
          e.touches.length === 1 && view.kind !== 'lab' && view.kind !== 'paint'
            ? (e.touches[0]?.clientX ?? null)
            : null;
      }}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0]?.clientX;
        if (swipe.current !== null && swipe.current < 40 && end !== undefined && end - swipe.current > 100) {
          // It went back, so it is not also a tap on what it slid across.
          e.preventDefault();
          void back();
        }
        swipe.current = null;
      }}
    >
      <Screen
        exit={
          <IconButton
            label={t(view.kind === 'shelf' ? controls.backToMeadow : controls.goBack)}
            icon={<InterfaceIcon name='exit' />}
            data-control='exit'
            onClick={() => void back()}
          />
        }
        instruction={
          shown.length > 0 && (
            <>
              {view.kind === 'shelf' && <Avatar avatarId='fox' size='var(--wk-target-min)' />}
              <InstructionControl instruction={shown} onReplay={() => void audio.speakSequence(replay)} />
            </>
          )
        }
        end={
          <>
            {view.kind === 'shelf' && (
              <IconButton
                label={t(strings.parents)}
                icon={<InterfaceIcon name='parent-corner' />}
                {...sayControl(strings.parents)}
                onClick={() => void ask()}
              />
            )}
            <MuteControl />
          </>
        }
      >
        <ScreenHeading
          className={
            view.kind === 'shelf' ||
            view.kind === 'check' ||
            view.kind === 'paint' ||
            view.kind === 'lab' ||
            (view.kind === 'demo' && band !== 'band-3-5')
              ? 'wk-visually-hidden'
              : 'fg-title'
          }
          key={`${view.kind} ${heading.id}`}
        >
          {t(heading)}
        </ScreenHeading>
        {/* A picture that would not save says so itself, on the coloring screen. */}
        {saveProblem && saveProblem.operation !== 'save-picture' && <p role='alert'>{t(strings.trouble)}</p>}
        <div className='fg-stage' key={view.kind}>
          {content()}
        </div>
      </Screen>
    </div>
  );
}
