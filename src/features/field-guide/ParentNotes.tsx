import { strings as labels } from '../../app/profiles/strings.ts';
import { useActiveProfile, useSessionStore, useSettings } from '../../app/session/sessionHooks.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { BANDS, type Band } from '../../core/bands.ts';
import { visibleCompletedLessons, type GuideAccess } from '../../core/curriculum/access.ts';
import type { Topic } from '../../core/curriculum/catalog/buildTopic.ts';
import { modules } from '../../core/curriculum/catalog/index.ts';
import type { Journal } from '../../core/curriculum/journal.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { lessonAccessFromSettings } from './lessonAccess.ts';
import { strings } from './strings.ts';

interface Props {
  journal: Journal;
  update: (change: (current: Journal) => Journal) => void;
  /** Optional loaded catalog (defaults to the discovered catalog). */
  catalog?: readonly Topic[];
  /** Optional precomputed access gate (defaults to reading from active profile + settings). */
  access?: GuideAccess;
}

export function ParentNotes({ journal, update, catalog = modules, access }: Props) {
  const profile = useActiveProfile();
  const store = useSessionStore();
  const { settings } = useSettings();
  if (!profile) return null;

  const effectiveAccess = access ?? lessonAccessFromSettings(profile.band, settings);
  const allowedCompleted = visibleCompletedLessons(catalog, journal.completed, effectiveAccess);
  const byTopic = new Map<string, { topic: Topic; lessons: Topic['lessons'][number][] }>();
  for (const { topic, lesson } of allowedCompleted) {
    const group = byTopic.get(topic.id) ?? { topic, lessons: [] };
    group.lessons.push(lesson);
    byTopic.set(topic.id, group);
  }

  const chooseBand = (band: Band) => {
    if (band === profile.band) return;
    store.updateProfile(profile.id, { band });
  };

  return (
    <section className='fg-notes'>
      <div className='fg-row'>
        <Avatar avatarId={profile.avatarId} size='var(--wk-target-min)' />
        {profile.name && <strong>{profile.name}</strong>}
        {BANDS.map((band) => (
          <Button
            key={band}
            variant={band === profile.band ? 'primary' : 'secondary'}
            aria-pressed={profile.band === band}
            onClick={() => chooseBand(band)}
          >
            {t(labels[`band-${band}`])}
          </Button>
        ))}
      </div>
      {allowedCompleted.length === 0 && <p>{t(strings.empty)}</p>}
      {[...byTopic.values()].map(({ topic, lessons }) => (
        <section key={topic.id}>
          <h2>{t(topic.title)}</h2>
          {lessons.map((lesson) => (
            <article key={lesson.id}>
              <strong>{t(lesson.title)}</strong>
              <p>{t(lesson.practice)}</p>
              {journal.confirmed.includes(lesson.id) ? (
                <p>{t(strings.finished)}</p>
              ) : (
                <Button
                  onClick={() =>
                    update((prev) => ({ ...prev, confirmed: [...new Set([...prev.confirmed, lesson.id])] }))
                  }
                >
                  {t(strings.sign)}
                </Button>
              )}
            </article>
          ))}
        </section>
      ))}
    </section>
  );
}
