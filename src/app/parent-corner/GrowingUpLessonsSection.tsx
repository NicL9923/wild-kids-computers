import { useId, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { modules as catalogTopics, type Topic } from '../../core/curriculum/catalog/index.ts';
import type { Profile, Settings } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { bandName } from '../profiles/profileChoices.tsx';
import {
  isEligibleForRestrictedLesson,
  parentOpenedLessons,
  toggleRestrictedLesson,
  youngestOpeningBand,
  type RestrictedLessonItem,
} from './restrictedLessons.ts';
import { strings } from './strings.ts';

/**
 * Growing up lessons: Field Guide lessons marked `parentOpens: true` (and `restrictedTo`).
 * - Off by default, one child at a time.
 * - Below the lesson's opening age band, explains from which age it opens and shows no switch.
 * - At or above the opening age band, turning a lesson on requires opening and reading its full
 *   text first; turning a lesson off works immediately.
 */
export function GrowingUpLessonsSection({
  profile,
  settings,
  onChange,
  topics = catalogTopics,
}: {
  profile: Profile;
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
  /** Optional catalog override for unit tests before real growing-up lessons are added. */
  topics?: readonly Topic[];
}) {
  const [reviewing, setReviewing] = useState<RestrictedLessonItem | null>(null);
  const [confirmedRead, setConfirmedRead] = useState(false);
  const confirmId = useId();
  const allRestricted = useMemo(() => parentOpenedLessons(topics), [topics]);

  if (allRestricted.length === 0) return null;

  const eligible = allRestricted.filter((lesson) => isEligibleForRestrictedLesson(lesson, profile.band));
  const minBand = youngestOpeningBand(allRestricted);
  const opensFromNote = `${t(strings.growingUpOpensFrom)} ${t(bandName(minBand))}.`;

  const openPreview = (lesson: RestrictedLessonItem) => {
    setConfirmedRead(false);
    setReviewing(lesson);
  };

  const closePreview = () => {
    setReviewing(null);
    setConfirmedRead(false);
  };

  const turnOn = (lessonId: string) => {
    onChange({ openedRestricted: toggleRestrictedLesson(settings.openedRestricted, lessonId, true) });
    closePreview();
  };

  const turnOff = (lessonId: string) => {
    onChange({ openedRestricted: toggleRestrictedLesson(settings.openedRestricted, lessonId, false) });
  };

  const reviewingIsOpen = reviewing !== null && settings.openedRestricted.includes(reviewing.id);

  return (
    <div className='wk-parent-group' data-section='growing-up-lessons'>
      <h3>{t(strings.growingUpTitle)}</h3>
      <p className='wk-parent-about'>{t(strings.growingUpAbout)}</p>

      {eligible.length === 0 ? (
        <p className='wk-parent-about' data-growing-up-locked='true'>
          {opensFromNote}
        </p>
      ) : (
        <div className='wk-restricted-list'>
          {eligible.map((lesson) => {
            const isOpen = settings.openedRestricted.includes(lesson.id);
            const stateText = isOpen ? t(strings.growingUpStateOn) : t(strings.growingUpStateOff);
            const readButtonLabel = `${t(strings.growingUpReadLesson)}: ${lesson.title}`;
            return (
              <div key={lesson.id} className='wk-restricted-item' data-restricted-lesson={lesson.id}>
                <Switch
                  label={lesson.title}
                  description={stateText}
                  checked={isOpen}
                  onCheckedChange={(wantOn) => {
                    if (wantOn) openPreview(lesson);
                    else turnOff(lesson.id);
                  }}
                />
                <div className='wk-parent-row'>
                  <Button aria-label={readButtonLabel} onClick={() => openPreview(lesson)}>
                    {t(strings.growingUpReadLesson)}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewing !== null && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) closePreview();
          }}
          title={reviewing.title}
          description={t(strings.growingUpDialogAbout)}
          closeLabel={t(strings.close)}
          actions={
            reviewingIsOpen ? (
              <>
                <Button onClick={closePreview}>{t(strings.close)}</Button>
                <Button
                  variant='primary'
                  onClick={() => {
                    turnOff(reviewing.id);
                    closePreview();
                  }}
                >
                  {t(strings.growingUpTurnOff)}
                </Button>
              </>
            ) : (
              <>
                <Button onClick={closePreview}>{t(strings.growingUpKeepOff)}</Button>
                <Button variant='primary' disabled={!confirmedRead} onClick={() => turnOn(reviewing.id)}>
                  {t(strings.growingUpTurnOn)}
                </Button>
              </>
            )
          }
        >
          <section
            className='wk-restricted-body'
            aria-label={t(strings.growingUpFullText)}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable reading box must be keyboard-scrollable
            tabIndex={0}
          >
            {reviewing.paragraphs.map((paragraph, index) => (
              <p key={`${reviewing.id}-${String(index)}`}>{paragraph}</p>
            ))}
          </section>
          {!reviewingIsOpen && (
            <label className='wk-restricted-confirm' htmlFor={confirmId}>
              <input
                id={confirmId}
                type='checkbox'
                checked={confirmedRead}
                onChange={(event) => setConfirmedRead(event.currentTarget.checked)}
              />
              <span>{t(strings.growingUpReadConfirm)}</span>
            </label>
          )}
        </Dialog>
      )}
    </div>
  );
}
