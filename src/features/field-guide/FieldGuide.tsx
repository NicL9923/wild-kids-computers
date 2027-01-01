import { ArrowRight, BookOpen, Check, FileText, Paintbrush, Play, SkipForward, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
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
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import { isActivityVisible } from '../../core/activityKit/visibility.ts';
import {
  isFieldGuideHidden,
  resolveDirectLesson,
  resolveDirectTopic,
  visibleLessonsForTopic,
  visibleTopics,
} from '../../core/curriculum/access.ts';
import {
  lessonPreviewIcons,
  lessonResultIcon,
  type Lesson,
  type SteppedLesson,
  type Topic,
} from '../../core/curriculum/catalog/buildTopic.ts';
import { getCachedCatalog, loadCatalog } from '../../core/curriculum/catalog/loader.ts';
import type { PaintGuide, ProjectTool } from '../../core/curriculum/catalog/schema.ts';
import { choiceOrder } from '../../core/curriculum/checks.ts';
import { completeLesson, journalDocument, recordWarmupReview, type Journal } from '../../core/curriculum/journal.ts';
import { pickWarmup, type WarmupCandidate } from '../../core/curriculum/warmup.ts';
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
import { lessonAccessFromSettings } from './lessonAccess.ts';
import { PagedGrid } from './PagedGrid.tsx';
import { ParentNotes } from './ParentNotes.tsx';
import { ProjectStep, type OpenProjectOptions } from './ProjectStep.tsx';
import { stepInstruction, StepPlayer } from './StepPlayer.tsx';
import { strings } from './strings.ts';
import type { KeepColoring } from './useColoringKeeper.ts';
import { useSpeakControl } from './useSpeakControl.ts';
import './guide.css';

type View =
  | { kind: 'shelf' }
  | { kind: 'warmup'; candidate: WarmupCandidate; solved: boolean }
  | { kind: 'topic' | 'paint' | 'lab'; topic: Topic }
  | { kind: 'demo' | 'check' | 'practice'; topic: Topic; lesson: Lesson }
  | { kind: 'step'; topic: Topic; lesson: SteppedLesson; stepIndex: number; solvedBecause: SpokenHandle | null }
  | { kind: 'notes' };

const same = (...handles: SpokenHandle[]) => ({ shown: handles, spoken: handles });

function isTryAtHomeLesson(topic: Topic, lesson: Lesson): boolean {
  return topic.id === 'capstones' && lesson.project === undefined;
}

/** What a view says when it opens, and replay says again, and which part the instruction line shows. */
function instruction(
  view: View,
  seed: number,
  projectLink?: Journal['projects'][string],
): { shown: SpokenHandle[]; spoken: SpokenHandle[] } {
  switch (view.kind) {
    case 'shelf':
      return same(strings.welcome);
    case 'warmup': {
      const { question } = view.candidate;
      if (view.solved) {
        return { shown: [question.because], spoken: [feedback.yes, question.because] };
      }
      const labels = choiceOrder(`${view.candidate.lesson.id}:warmup`, seed, question.choices.length).flatMap(
        (i) => question.choices[i]?.label ?? [],
      );
      return {
        shown: [question.prompt],
        spoken: [strings.warmupIntro, question.prompt, ...labels],
      };
    }
    case 'topic':
      return { shown: [strings.choose], spoken: [view.topic.title, strings.choose] };
    case 'paint':
      return same(strings.drawing);
    case 'demo':
      if (view.lesson.steps !== undefined) return same(view.lesson.title);
      return { shown: [view.lesson.title], spoken: [view.lesson.title, view.lesson.demo] };
    case 'check': {
      if (view.lesson.steps !== undefined) return same(view.lesson.title);
      if (view.lesson.doIt !== undefined) {
        return same(view.lesson.doIt.prompt);
      }
      const { question, choices, id } = view.lesson;
      const labels = choiceOrder(id, seed, choices.length).flatMap((i) => choices[i]?.label ?? []);
      return { shown: [question], spoken: [question, ...labels] };
    }
    case 'step': {
      if (view.solvedBecause !== null) {
        return { shown: [view.solvedBecause], spoken: [feedback.yes, view.solvedBecause] };
      }
      const currentStep = view.lesson.steps[view.stepIndex];
      if (currentStep === undefined || currentStep.kind === 'try') return same(strings.practice);
      return stepInstruction(view.lesson.id, view.stepIndex, currentStep, seed, view.lesson.title);
    }
    case 'practice': {
      if (view.lesson.project !== undefined) {
        const project = view.lesson.project;
        const doneSet = new Set(projectLink?.sittingsDone ?? []);
        const currentSitting = project.sittings.find((sitting) => !doneSet.has(sitting.id)) ?? project.sittings.at(-1);
        const returning = doneSet.size > 0 || projectLink?.workId !== undefined;
        if (project.sittings.every((sitting) => doneSet.has(sitting.id))) {
          return { shown: [strings.projectLabel], spoken: [strings.projectAllDone, project.improve] };
        }
        if (returning && currentSitting !== undefined) {
          return { shown: [strings.projectReturn], spoken: [currentSitting.prompt, project.improve] };
        }
        if (currentSitting !== undefined) {
          return {
            shown: [strings.projectStart],
            spoken: [feedback.yes, view.lesson.because, currentSitting.prompt],
          };
        }
      }
      const headingHandle = isTryAtHomeLesson(view.topic, view.lesson) ? strings.tryAtHome : strings.practice;
      return {
        shown: [headingHandle],
        spoken: [feedback.yes, view.lesson.because, headingHandle, view.lesson.practice],
      };
    }
    case 'lab':
    case 'notes':
      return same();
  }
}

function freshSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

const defaultNow = (): Date => new Date();

interface Props {
  profile: Profile;
  exit: () => void;
  openPaint?: (guide: PaintGuide) => void;
  openActivity?: (activityId: string) => void;
  openProjectTool?: (tool: ProjectTool, options?: OpenProjectOptions) => void;
  /** Whether the place a project tool lives in is open to this child. */
  canOpenProjectTool?: (tool: ProjectTool) => boolean;
  closeIfLimitReached?: () => boolean;
  /** Set while there is work to save. Whoever leaves the guide calls it and stays if it says so. */
  keepRef: RefObject<KeepColoring | null>;
  /** Optional direct-address target topic ID from the URL. */
  initialTopicId?: string | undefined;
  /** Optional direct-address target lesson ID from the URL. */
  initialLessonId?: string | undefined;
  /** Optional preloaded catalog (for tests). */
  catalog?: readonly Topic[] | undefined;
  /** Optional clock override (for warm-up and journal tests). */
  now?: (() => Date) | undefined;
}

export function FieldGuide({
  profile,
  exit,
  openPaint,
  openActivity,
  openProjectTool,
  canOpenProjectTool,
  closeIfLimitReached,
  keepRef,
  initialTopicId,
  initialLessonId,
  catalog: providedCatalog,
  now = defaultNow,
}: Props) {
  const [loadedCatalog, setLoadedCatalog] = useState<readonly Topic[] | null>(
    () => providedCatalog ?? getCachedCatalog(),
  );
  const catalog = providedCatalog ?? loadedCatalog;

  useEffect(() => {
    if (providedCatalog !== undefined || loadedCatalog !== null) return;
    let active = true;
    const load = async () => {
      const items = await loadCatalog();
      if (active) setLoadedCatalog(items);
    };
    void load();
    return () => {
      active = false;
    };
  }, [providedCatalog, loadedCatalog]);

  const [explicitView, setView] = useState<View | null>(null);
  const [misses, setMisses] = useState(0);
  const [stepLessonMisses, setStepLessonMisses] = useState(0);
  const [triedChoices, setTriedChoices] = useState<ReadonlySet<number>>(() => new Set());
  const [lastWrongReason, setLastWrongReason] = useState<SpokenHandle | null>(null);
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

  const access = useMemo(() => lessonAccessFromSettings(band, settings), [band, settings]);
  const allTopicsHidden = isFieldGuideHidden(access.hiddenModules);

  // Derive the opening view once catalog and journal are ready (direct address or one-per-visit warm-up).
  const [visitNow] = useState(() => now());
  const initialView = useMemo<View>(() => {
    if (!loaded || unreadable || catalog === null || allTopicsHidden) return { kind: 'shelf' };
    if (initialTopicId !== undefined) {
      if (initialLessonId !== undefined) {
        const direct = resolveDirectLesson(catalog, initialTopicId, initialLessonId, access, state.completed);
        if (direct !== null) {
          return direct.lesson.steps !== undefined
            ? { kind: 'step', topic: direct.topic, lesson: direct.lesson, stepIndex: 0, solvedBecause: null }
            : { kind: 'demo', topic: direct.topic, lesson: direct.lesson };
        }
      }
      const topic = resolveDirectTopic(catalog, initialTopicId, access);
      return topic !== null ? { kind: 'topic', topic } : { kind: 'shelf' };
    }
    const candidate = pickWarmup(catalog, state, access, visitNow, seed);
    return candidate !== null ? { kind: 'warmup', candidate, solved: false } : { kind: 'shelf' };
  }, [loaded, unreadable, catalog, allTopicsHidden, initialTopicId, initialLessonId, access, state, visitNow, seed]);

  const view = explicitView ?? initialView;

  const speak = useCallback(
    (handle: SpokenHandle) => {
      void audio.speak(handle);
    },
    [audio],
  );
  const speakSequence = useCallback(
    (handles: readonly SpokenHandle[]) => {
      void audio.speakSequence(handles);
    },
    [audio],
  );
  const speakLabel = useCallback(
    (handle: SpokenHandle) => {
      void audio.speakLabel(handle);
    },
    [audio],
  );

  const activeProjectLink = view.kind === 'practice' ? state.projects[view.lesson.id] : undefined;
  const current = useMemo(() => instruction(view, seed, activeProjectLink), [view, seed, activeProjectLink]);
  const handles = useMemo(
    () =>
      unreadable
        ? [strings.trouble]
        : allTopicsHidden
          ? [strings.allHidden]
          : loaded && catalog !== null
            ? current.spoken
            : [],
    [current, loaded, unreadable, allTopicsHidden, catalog],
  );
  useSpeakOnShow(handles);
  const shown = unreadable
    ? [strings.trouble]
    : allTopicsHidden
      ? [strings.allHidden]
      : view.kind === 'lab' && labPrompt
        ? [labPrompt]
        : current.shown;
  const replay = view.kind === 'lab' && labPrompt ? [labPrompt] : handles;

  const resetAttempt = () => {
    setMisses(0);
    setTriedChoices(new Set());
    setLastWrongReason(null);
  };

  const go = (next: View) => {
    if (closeIfLimitReached?.()) return;
    resetAttempt();
    if (next.kind !== 'step') setStepLessonMisses(0);
    setPaperChosen(false);
    setLabPrompt(null);
    if (view.kind === 'shelf') setLessonPage(0);
    setView(next);
  };

  const openLesson = (topic: Topic, lesson: Lesson) => {
    if (lesson.project !== undefined && state.projects[lesson.id] !== undefined) {
      go({ kind: 'practice', topic, lesson });
      return;
    }
    if (lesson.steps !== undefined) {
      go({ kind: 'step', topic, lesson, stepIndex: 0, solvedBecause: null });
    } else {
      go({ kind: 'demo', topic, lesson });
    }
  };

  const leaving = useRef(false);
  const back = async () => {
    if (leaving.current) return;
    // A coloring page is let go only once the gallery has it.
    leaving.current = true;
    const kept = (await keepRef.current?.()) ?? true;
    leaving.current = false;
    if (!kept) return;
    if (view.kind === 'shelf' || view.kind === 'warmup') exit();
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
      : view.kind === 'warmup'
        ? strings.warmupIntro
        : 'topic' in view
          ? view.topic.title
          : view.kind === 'notes'
            ? strings.overview
            : strings.title;

  function tile(
    label: SpokenHandle,
    picture: ReactNode,
    onClick: () => void,
    extra?: { readonly tried?: boolean; readonly hint?: boolean; readonly badge?: SpokenHandle },
  ) {
    return (
      <Button
        className='fg-tile'
        data-tried={extra?.tried === true ? 'true' : undefined}
        data-hint={extra?.hint === true ? 'true' : undefined}
        {...sayControl(label)}
        onClick={onClick}
      >
        <span className='fg-picture' aria-hidden='true'>
          {picture}
        </span>
        {t(label)}
        {extra?.badge !== undefined && (
          <span className='fg-tile-kind' aria-hidden='true'>
            {t(extra.badge)}
          </span>
        )}
      </Button>
    );
  }

  function content() {
    if (unreadable) return <Button onClick={reopen}>{t(strings.reopen)}</Button>;
    if (allTopicsHidden) {
      return (
        <div className='fg-center'>
          <p className='fg-lesson-text'>{t(strings.allHidden)}</p>
          <Button variant='primary' {...sayControl(controls.backToMeadow)} onClick={exit}>
            {t(controls.backToMeadow)}
          </Button>
        </div>
      );
    }
    if (!loaded || catalog === null) return null;

    switch (view.kind) {
      case 'shelf': {
        const shownTopics = visibleTopics(catalog, access);
        return (
          <PagedGrid
            page={shelfPage}
            onPage={setShelfPage}
            sayControl={sayControl}
            items={shownTopics.map((topic) => ({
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
      }

      case 'warmup': {
        const { candidate, solved } = view;
        const { question } = candidate;
        if (solved) {
          const answerIcon = question.choices[question.answer]?.icon ?? candidate.lesson.demoIcon;
          return (
            <div className='fg-center' data-warmup='solved'>
              <div className='fg-example fg-practice-art' aria-hidden='true'>
                <CatalogIcon id={answerIcon} />
                <span className='fg-practice-check'>
                  <Check />
                </span>
              </div>
              <p className='fg-lesson-text'>{t(question.because)}</p>
              <Button variant='primary' {...sayControl(strings.toTopics)} onClick={() => go({ kind: 'shelf' })}>
                {t(strings.toTopics)}
                <ArrowRight />
              </Button>
            </div>
          );
        }
        const chooseWarmup = (index: number) => {
          if (index !== question.answer) {
            const next = misses + 1;
            const reason = question.choices[index]?.whyWrong ?? null;
            setMisses(next);
            setTriedChoices((prev) => new Set(prev).add(index));
            setLastWrongReason(reason);
            if (next === 1) void audio.speakSequence([strings.retry, reason ?? question.clue]);
            else void audio.speakSequence([strings.retry, question.because]);
            return;
          }
          audio.play('chime');
          update((prev) => recordWarmupReview(prev, candidate.lesson.id, now(), { clean: misses === 0 }));
          setView({ kind: 'warmup', candidate, solved: true });
        };
        return (
          <div className='fg-paged' data-warmup='active'>
            <PagedGrid
              page={0}
              onPage={() => undefined}
              sayControl={sayControl}
              items={choiceOrder(`${candidate.lesson.id}:warmup`, seed, question.choices.length).flatMap((index) => {
                const choice = question.choices[index];
                if (!choice) return [];
                const node = tile(choice.label, <CatalogIcon id={choice.icon} />, () => chooseWarmup(index), {
                  tried: triedChoices.has(index),
                  hint: misses >= 2 && question.answer === index,
                });
                return [{ key: choice.label.id, node }];
              })}
            />
            <output className='fg-clue'>
              {misses === 1 && (
                <>
                  <span>{t(strings.retry)}</span> <span>{t(lastWrongReason ?? question.clue)}</span>
                </>
              )}
              {misses >= 2 && (
                <>
                  <span>{t(strings.retry)}</span> <span>{t(question.because)}</span>
                </>
              )}
            </output>
            <div className='fg-warmup-bar'>
              <Button {...sayControl(strings.skipWarmup)} onClick={() => go({ kind: 'shelf' })}>
                <SkipForward />
                {t(strings.skipWarmup)}
              </Button>
            </div>
          </div>
        );
      }

      case 'notes':
        return <ParentNotes journal={state} update={update} catalog={catalog} access={access} />;

      case 'topic': {
        const { topic } = view;
        const allowedLessons = visibleLessonsForTopic(topic, access, state.completed);
        const lessons = allowedLessons.map((lesson) => ({
          key: lesson.id,
          node: tile(
            lesson.title,
            lessonPreviewIcons(lesson).map((iconId, index) => <CatalogIcon key={`${iconId}-${index}`} id={iconId} />),
            () => openLesson(topic, lesson),
            topic.id === 'capstones'
              ? { badge: lesson.project !== undefined ? strings.projectLabel : strings.tryAtHome }
              : undefined,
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
              speechSettled={() => audio.speechSettled()}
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

      case 'step': {
        const { topic, lesson, stepIndex, solvedBecause } = view;
        const step = lesson.steps[stepIndex];
        if (step === undefined || step.kind === 'try') {
          return renderPracticeView(topic, lesson);
        }
        if (solvedBecause !== null) {
          const nextIndex = stepIndex + 1;
          const nextStep = lesson.steps[nextIndex];
          return (
            <div className='fg-center' data-step-solved='true'>
              <div className='fg-example fg-practice-art' aria-hidden='true'>
                <CatalogIcon id={lesson.demoIcon} />
                <span className='fg-practice-check'>
                  <Check />
                </span>
              </div>
              <p className='fg-lesson-text'>{t(solvedBecause)}</p>
              <Button
                variant='primary'
                {...sayControl(strings.next)}
                onClick={() => {
                  if (nextStep === undefined || nextStep.kind === 'try') {
                    go({ kind: 'practice', topic, lesson });
                  } else {
                    resetAttempt();
                    setView({ kind: 'step', topic, lesson, stepIndex: nextIndex, solvedBecause: null });
                  }
                }}
              >
                {t(strings.next)}
                <ArrowRight />
              </Button>
            </div>
          );
        }
        const handleStepWrong = (reason?: SpokenHandle, fallbackBecause?: SpokenHandle) => {
          const next = misses + 1;
          setMisses(next);
          setStepLessonMisses((total) => total + 1);
          setLastWrongReason(reason ?? null);
          const becauseLine = fallbackBecause ?? lesson.because;
          if (next === 1) {
            const firstLine = reason ?? ('prompt' in step ? step.prompt : becauseLine);
            void audio.speakSequence([strings.retry, firstLine]);
          } else {
            void audio.speakSequence([strings.retry, becauseLine]);
          }
        };
        const handleStepAdvance = (becauseLine?: SpokenHandle) => {
          const nextIndex = stepIndex + 1;
          const nextStep = lesson.steps[nextIndex];
          const isLast = nextStep === undefined || nextStep.kind === 'try';
          // Saved as the last step is solved, so leaving during its reason still counts. A project
          // is finished by its sittings instead.
          if (isLast && lesson.project === undefined) {
            update((prev) => completeLesson(prev, lesson.id, now(), { hard: stepLessonMisses >= 2 }));
          }
          // The practice screen says the lesson's own reason, so the same words are not said twice.
          const saidNext = isLast && becauseLine !== undefined && t(becauseLine) === t(lesson.because);
          if (becauseLine !== undefined && !saidNext) {
            resetAttempt();
            setView({ kind: 'step', topic, lesson, stepIndex, solvedBecause: becauseLine });
            return;
          }
          if (isLast) {
            go({ kind: 'practice', topic, lesson });
            return;
          }
          resetAttempt();
          setView({ kind: 'step', topic, lesson, stepIndex: nextIndex, solvedBecause: null });
        };
        return (
          <StepPlayer
            key={`${lesson.id}-${stepIndex}`}
            lessonId={lesson.id}
            stepIndex={stepIndex}
            step={step}
            band={band}
            seed={seed}
            misses={misses}
            lastWrongReason={lastWrongReason}
            speak={speak}
            speakSequence={speakSequence}
            speakLabel={speakLabel}
            play={(name) => audio.play(name)}
            sayControl={sayControl}
            onWrong={handleStepWrong}
            onAdvance={handleStepAdvance}
            checkpoint={closeIfLimitReached}
          />
        );
      }

      case 'demo': {
        if (view.lesson.steps !== undefined) {
          return null;
        }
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
      }

      case 'check': {
        const { lesson } = view;
        if (lesson.steps !== undefined) return null;
        const onWrong = (reason?: SpokenHandle) => {
          const next = misses + 1;
          setMisses(next);
          setLastWrongReason(reason ?? null);
          if (next === 1) void audio.speakSequence([strings.retry, reason ?? lesson.demo]);
          else void audio.speakSequence([strings.retry, lesson.demo, lesson.because]);
        };
        const onComplete = () => {
          audio.play('chime');
          if (lesson.project === undefined) {
            update((prev) => completeLesson(prev, lesson.id, now(), { hard: misses >= 2 }));
          }
          go({ ...view, kind: 'practice' });
        };
        if (lesson.doIt !== undefined) {
          return (
            <DoItStep
              lesson={lesson}
              band={band}
              seed={seed}
              misses={misses}
              lastWrongReason={lastWrongReason}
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
            setTriedChoices((prev) => new Set(prev).add(index));
            onWrong(lesson.choices[index]?.whyWrong);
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
                const node = tile(choice.label, <CatalogIcon id={choice.icon} />, () => choose(index), {
                  tried: triedChoices.has(index),
                  hint: misses >= 2 && lesson.answer === index,
                });
                return [{ key: choice.label.id, node }];
              })}
            />
            <output className='fg-clue'>
              {misses === 1 && (
                <>
                  <span>{t(strings.retry)}</span> <span>{t(lastWrongReason ?? lesson.demo)}</span>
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

      case 'practice':
        return renderPracticeView(view.topic, view.lesson);
    }
  }

  function renderPracticeView(topic: Topic, lesson: Lesson) {
    if (lesson.project !== undefined) {
      return (
        <ProjectStep
          lessonId={lesson.id}
          project={lesson.project}
          journal={state}
          now={now}
          update={update}
          openProjectTool={openProjectTool}
          canOpenProjectTool={canOpenProjectTool}
          speak={speak}
          backToTopic={() => void back()}
          topicTitle={topic.title}
          sayControl={sayControl}
        />
      );
    }
    const tryAtHome = isTryAtHomeLesson(topic, lesson);
    const answerIcon = lessonResultIcon(lesson);
    const linkedActivity = lesson.activityId ? activityById(lesson.activityId) : undefined;
    const canOpenLinkedActivity =
      linkedActivity !== undefined &&
      openActivity !== undefined &&
      isActivityVisible(linkedActivity, resolvedVisibilityFor(band, settings));
    const canPaint = lesson.paint !== undefined && openPaint !== undefined;
    return (
      <div className='fg-center' data-try-at-home={tryAtHome ? 'true' : undefined}>
        {tryAtHome && <p className='fg-practice-tag'>{t(strings.tryAtHome)}</p>}
        <div className='fg-example fg-practice-art' aria-hidden='true'>
          <CatalogIcon id={answerIcon} />
          <span className='fg-practice-check'>
            <Check />
          </span>
        </div>
        <p className='fg-lesson-text'>{t(lesson.because)}</p>
        <p className='fg-lesson-text'>{t(lesson.practice)}</p>
        {paperChosen && <output className='fg-paper-note'>{t(strings.onPaperSay)}</output>}
        <div className='fg-practice-actions'>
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
            <Button variant='primary' {...sayControl(topic.title)} onClick={() => void back()}>
              <BookOpen />
              {t(topic.title)}
            </Button>
            <Button {...sayControl(strings.parents)} onClick={() => void ask()}>
              <Users />
              {t(strings.parents)}
            </Button>
          </div>
        </div>
      </div>
    );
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
            label={t(view.kind === 'shelf' || view.kind === 'warmup' ? controls.backToMeadow : controls.goBack)}
            icon={<InterfaceIcon name='exit' />}
            data-control='exit'
            onClick={() => void back()}
          />
        }
        instruction={
          shown.length > 0 && (
            <>
              {(view.kind === 'shelf' || view.kind === 'warmup') && (
                <Avatar avatarId='fox' size='var(--wk-target-min)' />
              )}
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
            view.kind === 'warmup' ||
            view.kind === 'check' ||
            view.kind === 'step' ||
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
        <div
          className='fg-stage'
          key={view.kind === 'step' ? `step-${view.stepIndex}-${String(view.solvedBecause !== null)}` : view.kind}
        >
          {content()}
        </div>
      </Screen>
    </div>
  );
}
