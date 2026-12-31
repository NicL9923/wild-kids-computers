import { useEffect, useId, useState, type ReactNode } from 'react';
import { activityIconUrl } from '../../activityShell/activityIcon.ts';
import { playedLately } from '../../activityShell/playedLately.ts';
import { Button } from '../../components/ui/Button.tsx';
import { hasGrownIn, subjectForActivity } from '../../core/activityKit/reach.ts';
import { isAgeRestricted } from '../../core/activityKit/visibility.ts';
import { finishedLessons, journalDocument, type FinishedLesson } from '../../core/curriculum/journal.ts';
import { localDateKey } from '../../core/storage/progress.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { lessonAccessFromSettings } from '../../features/field-guide/lessonAccess.ts';
import { PictureThumbnail } from '../../features/paint-studio/gallery/PictureThumbnail.tsx';
import { WorkThumbnail } from '../../features/paint-studio/gallery/WorkThumbnail.tsx';
import { activityById, allActivityModules } from '../../registry/activities.ts';
import { strings as home } from '../home/strings.ts';
import { useSessionStore } from '../session/sessionHooks.ts';
import { isEntryOf, type ChildInView } from '../session/sessionStore.ts';
import { formatDate, pictureName } from './dates.ts';
import {
  formatTitleList,
  howItGoes,
  suggestTogether,
  summarizeOverview,
  type HowItGoes,
  type Together,
} from './overview.ts';
import { strings } from './strings.ts';
import { togetherLineFor } from './togetherLines.ts';
import { useChildPictures, useChildWorks, useListing, useWorkListing } from './useChildPictures.ts';

const GAMES_SHOWN = 3;
const PICTURES_SHOWN = 4;
/** Two keeps the overview on one screen; the rest are one press away. */
const LESSONS_SHOWN = 2;

const ACTIVITY_IDS = allActivityModules.map((module) => module.definition.id);

/** The child's Field guide lessons: undefined while they load, null when they cannot be read. */
function useFinishedLessons(profile: Profile, view: ChildInView): readonly FinishedLesson[] | null | undefined {
  const store = useSessionStore();
  // The page is remounted for each child, so this opens the journal of the child shown.
  useEffect(() => store.openViewedActivityState('field-guide', journalDocument), [store]);
  const entry = view.activityStates['field-guide'];
  if (entry === undefined || !isEntryOf(entry, journalDocument)) return undefined;
  if (entry.unreadable) return null;
  return entry.loaded ? finishedLessons(entry.state, lessonAccessFromSettings(profile.band, view.settings)) : undefined;
}

/**
 * One child at a glance: what to try together, the games and pictures of late, and the lessons
 * finished. Facts, never scores.
 */
export function Overview({ profile, view }: { profile: Profile; view: ChildInView }) {
  const pictures = useChildPictures(profile.id);
  const works = useChildWorks(profile.id);
  const gallery = useListing(pictures, 'gallery');
  const savedWorks = useWorkListing(works, 'saved');
  const lessons = useFinishedLessons(profile, view);
  const [allLessons, setAllLessons] = useState(false);

  const practicedAll = playedLately(ACTIVITY_IDS, view.progress.activities, ACTIVITY_IDS.length).flatMap((id) => {
    const definition = activityById(id);
    const activity = view.progress.activities[id];
    const day = activity?.daysPracticed.at(-1);
    if (definition === undefined || activity === undefined || day === undefined) return [];
    if (isAgeRestricted(definition, profile.band)) return [];
    const subject = subjectForActivity(definition);
    const grewPastBand =
      definition.kind === 'rounds' &&
      view.settings.reach[subject] !== 'age' &&
      hasGrownIn(definition, profile.band, activity);
    return [{ id, day, going: howItGoes(activity), grewPastBand, definition }];
  });
  const games = practicedAll.slice(0, GAMES_SHOWN);
  const summary = summarizeOverview(
    practicedAll.map(({ id, day, going, grewPastBand, definition }) => ({
      id,
      title: t(definition.title),
      day,
      going,
      grewPastBand,
    })),
    (lessons ?? []).map((done) => done.lessonTitle),
  );

  const recentMedia = [
    ...(gallery.items ?? []).map((item) => ({ tag: 'picture' as const, updatedAt: item.updatedAt, item })),
    ...(savedWorks.items ?? []).map((item) => ({ tag: 'work' as const, updatedAt: item.updatedAt, item })),
  ].toSorted((a, b) => b.updatedAt - a.updatedAt);

  // The suggestion waits for everything it can rest on, so it does not change under the reader.
  const settled =
    lessons !== undefined &&
    (gallery.items !== null || gallery.failed) &&
    (savedWorks.items !== null || savedWorks.failed);
  const newest = recentMedia[0];
  const lesson = lessons?.[0];
  const together = settled
    ? suggestTogether({
        games,
        pictureDay: newest === undefined ? null : localDateKey(new Date(newest.updatedAt)),
        lesson: lesson === undefined ? null : { title: lesson.lessonTitle, day: lesson.lastDay },
      })
    : null;

  return (
    <div className='wk-overview'>
      <Card title={t(strings.overviewSummary)} area='summary'>
        {summary.workedOn.length === 0 ? (
          <p className='wk-parent-empty'>{t(strings.overviewNothingYet)}</p>
        ) : (
          <div className='wk-overview-sentences'>
            <SummarySentence lead={t(strings.overviewWorkedOn)} titles={summary.workedOn} />
            {summary.cameEasily.length > 0 && (
              <SummarySentence lead={t(strings.overviewCameEasily)} titles={summary.cameEasily} />
            )}
            {summary.grewPast.length > 0 && (
              <SummarySentence lead={t(strings.overviewGrewPast)} titles={summary.grewPast} />
            )}
            {summary.stillHard.length > 0 && (
              <SummarySentence lead={t(strings.overviewStillHard)} titles={summary.stillHard} />
            )}
          </div>
        )}
      </Card>
      <Card title={t(strings.tryTogether)} area='together'>
        {together !== null && <Suggestion together={together} />}
      </Card>
      <Card title={t(strings.gamesLately)} area='games'>
        {games.length === 0 ? (
          <p className='wk-parent-empty'>{t(strings.gamesEmpty)}</p>
        ) : (
          <ul className='wk-overview-list'>
            {games.map(({ id, going, definition }) => (
              <li key={id} className='wk-overview-game'>
                <img src={activityIconUrl(definition.icon)} alt='' className='wk-overview-icon' />
                <div>
                  <p className='wk-overview-name'>
                    {t(definition.title)}
                    <span className='wk-overview-place'>{t(home[`place-${definition.area}`])}</span>
                  </p>
                  <p className='wk-overview-goal'>
                    <span>{t(strings.practicing)}</span> {t(definition.goal)}
                  </p>
                  <Going going={going} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={t(strings.picturesLately)} area='pictures'>
        {gallery.failed ? (
          <p role='alert' className='wk-parent-problem-text'>
            {t(strings.picturesLoadProblem)}
          </p>
        ) : gallery.items === null ? (
          <p className='wk-parent-empty'>{t(strings.picturesLoading)}</p>
        ) : recentMedia.length === 0 ? (
          <p className='wk-parent-empty'>{t(strings.picturesEmpty)}</p>
        ) : (
          <ul className='wk-overview-pictures'>
            {recentMedia.slice(0, PICTURES_SHOWN).map((entry) => {
              const workAlt =
                entry.tag === 'work'
                  ? `${t(strings[`work-${entry.item.kind}`])}, ${formatDate(entry.item.updatedAt)}`
                  : '';
              return (
                <li key={`${entry.tag}:${entry.item.id}`}>
                  {entry.tag === 'picture' ? (
                    <PictureThumbnail
                      pictures={pictures}
                      summary={entry.item}
                      alt={pictureName(entry.item.updatedAt)}
                      className='wk-parent-picture-img'
                    />
                  ) : (
                    <WorkThumbnail works={works} summary={entry.item} alt={workAlt} className='wk-parent-picture-img' />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card
        title={t(strings.lessons)}
        area='lessons'
        action={
          (lessons?.length ?? 0) > LESSONS_SHOWN && (
            <Button aria-expanded={allLessons} onClick={() => setAllLessons(!allLessons)}>
              {t(allLessons ? strings.lessonsFewer : strings.lessonsAll)}
            </Button>
          )
        }
      >
        {lessons === null ? (
          <p role='alert' className='wk-parent-problem-text'>
            {t(strings.lessonsUnreadable)}
          </p>
        ) : lessons === undefined ? null : lessons.length === 0 ? (
          <p className='wk-parent-empty'>{t(strings.lessonsEmpty)}</p>
        ) : (
          <ul className='wk-overview-list'>
            {(allLessons ? lessons : lessons.slice(0, LESSONS_SHOWN)).map((done) => (
              <li key={`${done.topicTitle}/${done.lessonTitle}`}>
                <p className='wk-overview-name'>
                  {done.lessonTitle}
                  <span className='wk-overview-place'>
                    {done.lastDay === null ? done.topicTitle : formatDate(Date.parse(`${done.lastDay}T12:00:00`))}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Card({
  title,
  area,
  action,
  children,
}: {
  title: string;
  area: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section className='wk-parent-section wk-overview-card' data-area={area} aria-labelledby={headingId}>
      <div className='wk-overview-head'>
        <h2 id={headingId}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function SummarySentence({ lead, titles }: { lead: string; titles: readonly string[] }) {
  const leadWithSpace = `${lead} `;
  const tail = `${formatTitleList(titles)}.`;
  return (
    <p className='wk-overview-sentence'>
      <span className='wk-overview-sentence-lead'>{leadWithSpace}</span>
      {tail}
    </p>
  );
}

function Going({ going }: { going: HowItGoes }) {
  return going === null ? null : <p className='wk-overview-going'>{t(strings[going])}</p>;
}

/** What to do, then what it rests on. */
function Suggestion({ together }: { together: Together }) {
  const [line, why] = wording(together);
  return (
    <>
      <p className='wk-overview-line'>{line}</p>
      {why !== null && <p className='wk-parent-about'>{why}</p>}
    </>
  );
}

function wording(together: Together): readonly [string, string | null] {
  if (together.kind === 'picture') return [t(strings.togetherPicture), t(strings.fromPicture)];
  if (together.kind === 'lesson') {
    return [t(strings.togetherLesson), `${t(strings.fromLesson)} ${together.title}.`];
  }
  if (together.kind === 'first') return [t(strings.togetherFirst), null];
  const definition = activityById(together.id);
  const title = definition?.title;
  const reason = t(together.needsHelp ? strings.fromStillHelped : strings.fromPlayed);
  return [
    t(togetherLineFor(definition ?? together.id) ?? strings.togetherGame),
    title === undefined ? null : `${reason} ${t(title)}.`,
  ];
}
