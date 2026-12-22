import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  HandHeart,
  Paintbrush,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParentGate } from '../../app/parent-gate/ParentGate.tsx';
import { useActivityState, useStorageProblems } from '../../app/session/sessionHooks.ts';
import { useSpeakOnShow } from '../../app/shell/Instruction.tsx';
import { useAudio, useMute } from '../../audio/AudioProvider.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { modules, type Lesson, type Topic } from '../../core/curriculum/catalog/index.ts';
import { journalDocument } from '../../core/curriculum/sync.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { useGuideSync } from './useGuideSync.ts';
import { CatalogIcon } from './CatalogIcon.tsx';
import { ColorPage } from './ColorPage.tsx';
import { GuideArt } from './GuideArt.tsx';
import { Lab } from './labs/Lab.tsx';
import { ParentNotes } from './ParentNotes.tsx';
import { strings } from './strings.ts';
import { useSpeakControl } from './useSpeakControl.ts';
import './guide.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../../core/strings/shared/controls.ts';

type View =
  | { kind: 'shelf' }
  | { kind: 'topic' | 'paint' | 'lab'; topic: Topic }
  | { kind: 'demo' | 'check' | 'practice'; topic: Topic; lesson: Lesson }
  | { kind: 'notes' };
const labTopics = new Set(['coding', 'motion', 'music', 'time']);
function intro(view: View): SpokenHandle[] {
  switch (view.kind) {
    case 'shelf':
      return [strings.welcome];
    case 'topic':
      return [view.topic.title, strings.choose];
    case 'paint':
      return [strings.drawing];
    case 'demo':
      return [view.lesson.title, view.lesson.demo];
    case 'check':
      return [view.lesson.question, ...view.lesson.choices.map((c) => c.label)];
    case 'practice':
      return [strings.practice, view.lesson.practice];
    case 'lab':
    case 'notes':
      return [];
  }
}

interface Props {
  profile: Profile;
  exit: () => void;
  closeIfLimitReached?: () => boolean;
}
export function FieldGuide({ profile, exit, closeIfLimitReached }: Props) {
  const [view, setView] = useState<View>({ kind: 'shelf' });
  const [retry, setRetry] = useState(false);
  const { state, update, loaded, unreadable, reopen } = useActivityState('field-guide', journalDocument);
  const { request, message } = useGuideSync(profile.id, update);
  const { saveProblem } = useStorageProblems();
  const { band } = profile;
  const audio = useAudio();
  const [muted, toggle] = useMute();
  const gate = useParentGate();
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
  const handles = useMemo(
    () => (unreadable ? [strings.trouble] : loaded ? intro(view) : []),
    [view, loaded, unreadable],
  );
  useSpeakOnShow(handles);
  const go = (next: View) => {
    if (closeIfLimitReached?.()) return;
    setRetry(false);
    setView(next);
  };
  const back = () => {
    if (view.kind === 'shelf') exit();
    else if (view.kind === 'topic' || view.kind === 'notes') go({ kind: 'shelf' });
    else go({ kind: 'topic', topic: view.topic });
  };
  const swipe = useRef<number | null>(null);
  const sayControl = useSpeakControl(speakLabel, muted);
  const ask = async () => {
    if (await gate('field-guide')) go({ kind: 'notes' });
  };
  const headingLabel =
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
        {picture}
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
          <div className='fg-tiles'>
            {modules.map((topic) => (
              <div key={topic.id} data-topic={topic.id}>
                {tile(
                  topic.title,
                  <svg aria-hidden='true' viewBox='0 0 800 500'>
                    <GuideArt topic={topic.id} preview />
                  </svg>,
                  () => go({ kind: 'topic', topic }),
                )}
              </div>
            ))}
          </div>
        );
      case 'notes':
        return <ParentNotes onSync={request} message={message} journal={state} update={update} />;
      case 'topic': {
        const { topic } = view;
        return (
          <div className='fg-tiles'>
            {topic.lessons
              .filter((lesson) => lesson.band === band)
              .map((lesson) => (
                <div key={lesson.id} data-lesson={lesson.id}>
                  {tile(
                    lesson.title,
                    <span className='fg-icon-row' aria-hidden='true'>
                      {lesson.choices.map((c) => (
                        <CatalogIcon key={c.label.id} id={c.icon} />
                      ))}
                    </span>,
                    () => go({ kind: 'demo', topic, lesson }),
                  )}
                </div>
              ))}
            {labTopics.has(topic.id) &&
              tile(strings.lab, <Play aria-hidden='true' />, () => go({ kind: 'lab', topic }))}
            {tile(strings.paint, <Paintbrush aria-hidden='true' />, () => go({ kind: 'paint', topic }))}
          </div>
        );
      }
      case 'lab':
        return (
          <Lab
            band={band}
            topic={view.topic.id}
            speak={speak}
            speakLabel={speakLabel}
            muted={muted}
            effects={audio.volume.effects}
            checkpoint={closeIfLimitReached}
          />
        );
      case 'paint': {
        const key = view.topic.id;
        return (
          <ColorPage
            topic={key}
            page={state.pages[key]}
            checkpoint={closeIfLimitReached}
            save={(page) => update((prev) => ({ ...prev, pages: { ...prev.pages, [key]: page } }))}
          />
        );
      }
      case 'demo': {
        return (
          <div className='fg-center'>
            <div className='fg-example' aria-hidden='true'>
              <CatalogIcon id={view.lesson.demoIcon ?? view.topic.icon} />
            </div>
            <Button variant='primary' {...sayControl(strings.check)} onClick={() => go({ ...view, kind: 'check' })}>
              {t(strings.check)}
              <ArrowRight />
            </Button>
          </div>
        );
      }
      case 'check': {
        const { lesson } = view;
        return (
          <div>
            <div className='fg-tiles'>
              {lesson.choices.map(({ label, icon }, i) => (
                <div key={label.id}>
                  {tile(label, <CatalogIcon id={icon} />, () => {
                    if (lesson.answer !== i) {
                      setRetry(true);
                      void audio.speakSequence([strings.retry, lesson.demo, lesson.question]);
                      return;
                    }
                    update((prev) => ({ ...prev, completed: [...new Set([...prev.completed, lesson.id])] }));
                    go({ ...view, kind: 'practice' });
                  })}
                </div>
              ))}
            </div>
            {retry && (
              <output>
                {t(strings.retry)} {t(lesson.demo)}
              </output>
            )}
          </div>
        );
      }
      case 'practice':
        return (
          <div className='fg-center'>
            <HandHeart className='fg-example' aria-hidden='true' />
            <Button variant='primary' {...sayControl(view.topic.title)} onClick={back}>
              <BookOpen />
              {t(view.topic.title)}
            </Button>
            <Button {...sayControl(strings.parents)} onClick={() => void ask()}>
              <Users />
              {t(strings.parents)}
            </Button>
          </div>
        );
    }
  }

  return (
    <main
      className='fg'
      key={view.kind}
      onTouchStart={(e) => {
        swipe.current =
          e.touches.length === 1 && view.kind !== 'lab' && view.kind !== 'paint'
            ? (e.touches[0]?.clientX ?? null)
            : null;
      }}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0]?.clientX;
        if (swipe.current !== null && swipe.current < 40 && end !== undefined && end - swipe.current > 100) back();
        swipe.current = null;
      }}
    >
      <div className='fg-body'>
        <header className='fg-bar'>
          <Button aria-label={t(controls.goBack)} {...sayControl(controls.goBack)} onClick={back}>
            <ArrowLeft />
          </Button>
          <ScreenHeading key={`${view.kind} ${headingLabel.id}`}>{t(headingLabel)}</ScreenHeading>
          {view.kind === 'shelf' && (
            <Button aria-label={t(strings.parents)} {...sayControl(strings.parents)} onClick={() => void ask()}>
              <Users />
            </Button>
          )}
          <Button
            aria-label={t(controls.soundOff)}
            aria-pressed={muted}
            {...sayControl(controls.soundOff)}
            onClick={toggle}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
        </header>
        {saveProblem && <p role='alert'>{t(strings.trouble)}</p>}
        <div className={'lesson' in view ? 'fg-split' : 'fg-stack'}>
          {handles.length > 0 && (
            <div className='fg-guide'>
              <Avatar avatarId='fox' size='var(--wk-target-min)' />
              <p>
                {view.kind === 'check'
                  ? t(view.lesson.question)
                  : handles
                      .filter((handle) => handle !== headingLabel)
                      .map((handle) => <span key={handle.id}>{t(handle)}</span>)}
              </p>
              <Button
                aria-label={t(controls.replay)}
                {...sayControl(controls.replay)}
                onClick={() => void audio.speakSequence(handles)}
              >
                <RotateCcw />
              </Button>
            </div>
          )}
          {content()}
        </div>
      </div>
    </main>
  );
}
