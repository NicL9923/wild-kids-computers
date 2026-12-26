import { useMemo } from 'react';
import { strings as labels } from '../../app/profiles/strings.ts';
import { useActiveProfile, useProfiles, useSettings } from '../../app/session/sessionHooks.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { ensureVisibleForBand } from '../../core/activityKit/visibility.ts';
import { BANDS } from '../../core/bands.ts';
import { Button } from '../../components/ui/Button.tsx';
import { modules } from '../../core/curriculum/catalog/index.ts';
import type { Journal } from '../../core/curriculum/journal.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { strings } from './strings.ts';

interface Props {
  journal: Journal;
  update: (change: (current: Journal) => Journal) => void;
}

export function ParentNotes({ journal, update }: Props) {
  const profile = useActiveProfile();
  const { updateProfile } = useProfiles();
  const { updateSettings } = useSettings();
  const allDefinitions = useMemo(() => allActivityModules.map((module) => module.definition), []);
  if (!profile) return null;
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
            onClick={() => {
              if (band !== profile.band) {
                updateSettings((current) => ({
                  ...current,
                  ...ensureVisibleForBand(allDefinitions, band, current).next,
                }));
              }
              updateProfile(profile.id, { band });
            }}
          >
            {t(labels[`band-${band}`])}
          </Button>
        ))}
      </div>
      {!journal.completed.length && <p>{t(strings.empty)}</p>}
      {modules.map((topic) => {
        const lessons = topic.lessons.filter((l) => journal.completed.includes(l.id));
        if (!lessons.length) return null;
        return (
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
        );
      })}
    </section>
  );
}
