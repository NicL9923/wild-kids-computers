import { useRef, useState } from 'react';
import { strings as parentStrings } from '../../app/parent-corner/strings.ts';
import { saveProfileWithBand } from '../../app/profiles/saveProfileWithBand.ts';
import { strings as labels } from '../../app/profiles/strings.ts';
import { useActiveProfile, useSessionStore } from '../../app/session/sessionHooks.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { BANDS, type Band } from '../../core/bands.ts';
import { Button } from '../../components/ui/Button.tsx';
import { modules } from '../../core/curriculum/catalog/index.ts';
import type { Journal } from '../../core/curriculum/journal.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';

interface Props {
  journal: Journal;
  update: (change: (current: Journal) => Journal) => void;
}

export function ParentNotes({ journal, update }: Props) {
  const profile = useActiveProfile();
  const store = useSessionStore();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!profile) return null;

  const chooseBand = async (band: Band) => {
    if (busyRef.current || band === profile.band) return;
    busyRef.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const saved = await saveProfileWithBand(store, profile.id, { band });
      if (!saved.ok) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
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
            disabled={busy}
            onClick={() => void chooseBand(band)}
          >
            {t(labels[`band-${band}`])}
          </Button>
        ))}
      </div>
      {failed && <p role='alert'>{t(parentStrings.saveProblem)}</p>}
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
