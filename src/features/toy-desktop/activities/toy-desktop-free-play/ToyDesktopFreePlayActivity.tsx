import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as shellStrings } from '../../../../activityShell/strings.ts';
import { useDeviceInstruction } from '../../../computer-skills/shared/instruction.ts';
import type { DesktopState } from '../../model/state.ts';
import { GALLERY_PICTURE_PREFIX } from '../../desktop/labels.ts';
import { fitForParts, withDefaults } from '../../desktop/parts.ts';
import { ToyDesktop } from '../../desktop/ToyDesktop.tsx';
import { useDesktop } from '../../desktop/useDesktop.ts';
import type { FreePlayLevel } from './level.ts';
import { forSaving, withPaintings } from './saving.ts';
import { strings } from './strings.ts';

type Props = ActivityProps<FreePlayLevel, DesktopState>;

/**
 * Open play on the toy computer. The desktop is the child's own: it loads from the profile,
 * saves a moment after each change and when the child leaves, and shows their paintings in a
 * Paintings folder for the picture viewer.
 *
 * When the parent's session length is used up, the closing screen comes at a calm moment: right
 * after a change is saved, unless the change was typing, and never while a save or open dialog
 * or a rename is open. A window being moved holds the check through useCarry. A child who stops
 * typing is covered by the shell's own check after a while with no input.
 */
export default function ToyDesktopFreePlayActivity({ level, band, kit }: Props) {
  if (!kit.state.loaded) return <p className='wk-visually-hidden'>{t(shellStrings.loading)}</p>;
  return <FreePlay level={level} band={band} kit={kit} />;
}

function FreePlay({ level, band, kit }: Props) {
  useDeviceInstruction(kit, { mouse: [strings.instruction], touch: [strings.instructionTouch] });
  const parts = withDefaults(level.parts);
  const desktop = useDesktop(() => fitForParts(kit.state.value, parts), band, parts.viewerAllPictures);
  const { listen, replace, current: currentState } = desktop;
  const update = kit.state.update;

  // Save once the child pauses; the shell saves what is waiting when they leave or the app
  // closes. A saved change that was not typing is a calm moment for the session length.
  const saveSoon = kit.state.saveSoon;
  const checkpoint = kit.checkpoint;
  const recordPractice = kit.recordPractice;
  useEffect(
    () =>
      listen((_transition, action) => {
        const typing = action.type === 'text';
        saveSoon(() => forSaving(currentState()), typing ? recordPractice : checkpoint);
      }),
    [listen, currentState, saveSoon, checkpoint, recordPractice],
  );

  // A save or open dialog, or a name being changed, holds the session check until it closes.
  const holdCheckpoint = kit.holdCheckpoint;
  const asking = desktop.state.windows.some(
    (window) =>
      ('dialog' in window.app && window.app.dialog !== null) ||
      (window.app.kind === 'file-explorer' && window.app.rename !== null),
  );
  useEffect(() => (asking ? holdCheckpoint() : undefined), [asking, holdCheckpoint]);

  // The child's paintings join the desktop once they are listed. Track the newest one so the
  // picture viewer can open on it right away.
  const [newestPaintingId, setNewestPaintingId] = useState<string | null>(null);
  const pictures = kit.pictures;
  useEffect(() => {
    let current = true;
    const add = async () => {
      const listed = await pictures.list('gallery');
      if (!current || !listed.ok) return;
      const ids = listed.value.map((picture) => picture.id);
      const newest = ids[0];
      if (newest !== undefined) setNewestPaintingId(`${GALLERY_PICTURE_PREFIX}${newest}`);
      const before = currentState();
      const next = withPaintings(before, ids);
      if (next !== before) {
        replace(next);
        update(() => forSaving(next));
      }
    };
    void add();
    return () => {
      current = false;
    };
  }, [pictures, currentState, replace, update]);

  return (
    <ToyDesktop desktop={desktop} kit={kit} band={band} parts={level.parts} preferredPictureId={newestPaintingId} />
  );
}
