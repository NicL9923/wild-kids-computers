import { useRef, useState } from 'react';
import { useActivityKeys } from '../../../../activityShell/activityKeys.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { createEditor, type TextEditorState, type TextOpResult } from '../../../toy-desktop/model/textEditor.ts';
import { ActivityKeyboard, offerKeysOnTouch, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { EditorField, type EditorFieldHandle } from '../../shared/EditorField.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { DONE_PAUSE_MS, type CursorLevel } from './level.ts';
import { strings } from './strings.ts';
import './putTheCursorThere.css';

const WRONG_BEFORE_HINT = 2;

function startEditor(level: CursorLevel): TextEditorState {
  return { ...createEditor({ text: level.start }), anchor: level.caret, caret: level.caret };
}

/**
 * Click between two letters to place the cursor and type a missing letter, or double-click a word
 * to select and replace it. Uses EditorField's native selection so no double-click handler is needed.
 */
export default function PutTheCursorThereActivity({ level, kit }: ActivityProps<CursorLevel>) {
  const os = usePlatformOs();
  const [editor, setEditor] = useState(() => startEditor(level));
  const [fixed, setFixed] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const editorField = useRef<EditorFieldHandle>(null);
  const live = useRef({ wrong: 0, fixed: false });
  const face = useKeyboardFace(os === 'mac');
  const prompt =
    level.mode === 'replace-word'
      ? face.screen
        ? strings.replaceInstructionTouch
        : strings.replaceInstruction
      : face.screen
        ? strings.instructionTouch
        : strings.instruction;

  useInstruction(kit, level.id, [prompt]);
  useActivityKeys(kit, (event) => editorField.current?.takeKey(event));

  function onEdit(result: TextOpResult): void {
    if (live.current.fixed) return;
    setEditor(result.editor);
    if (!result.changed) return;
    const after = result.editor.text;
    if (after === level.target) {
      live.current = { ...live.current, fixed: true };
      setFixed(true);
      kit.feedback.correct({ at: fieldRef.current ?? undefined, say: strings.done });
      kit.scope.setTimeout(() => kit.roundComplete(), DONE_PAUSE_MS);
      return;
    }
    const stillMatchesPrefix = after.length <= level.target.length && level.target.startsWith(after);
    if (!stillMatchesPrefix) {
      const count = live.current.wrong + 1;
      live.current = { ...live.current, wrong: count };
      kit.feedback.wrong({ at: fieldRef.current ?? undefined });
      if (count === WRONG_BEFORE_HINT) {
        kit.hint(level.mode === 'replace-word' ? strings.hintReplace : strings.hintGap);
      }
    }
  }

  return (
    <div className='cursor-stage' data-mode={level.mode} data-fixed={fixed}>
      <div className='cursor-column'>
        <div className='cursor-target-card'>
          <span className='cursor-emoji'>
            <Emoji id={level.emoji} decorative />
          </span>
          <div className='cursor-target-copy'>
            <span className='cursor-target-label'>{t(strings.shouldSay)}</span>
            <span className='cursor-target-text'>{level.target}</span>
          </div>
        </div>
        <div className='cursor-field' ref={fieldRef} onPointerDown={offerKeysOnTouch}>
          <EditorField
            className='cursor-input'
            editor={editor}
            os={os}
            label={t(strings.box)}
            onEdit={onEdit}
            focusOnMount
            handle={editorField}
          />
        </div>
        {face.screen && (
          <ActivityKeyboard
            className='cursor-keyboard'
            face={face}
            keys='edit'
            label={t(emojiNames.keyboard)}
            kit={kit}
            onStroke={(stroke) => editorField.current?.takeKey(stroke)}
          />
        )}
      </div>
    </div>
  );
}
