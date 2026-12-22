import { useNavigate } from '@tanstack/react-router';
import { Button } from '../../components/ui/Button.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { t } from '../../core/strings/defineStrings.ts';
import { HOME_PATH } from '../paths.ts';
import { ReplayButton, useSpeakOnShow } from './Instruction.tsx';
import { strings } from './strings.ts';
import './shell.css';
import { ScreenHeading } from '../../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../../core/strings/shared/controls.ts';

const SPOKEN = [strings.notFound, controls.backToMeadow];

/** A place that does not exist, or is not built yet. One calm sentence and one way back. */
export function NotFound() {
  const navigate = useNavigate();
  useSpeakOnShow(SPOKEN);
  return (
    <main className='wk-not-found'>
      <div className='wk-not-found-body'>
        <ReplayButton handles={SPOKEN} />
        <ScreenHeading className='wk-not-found-heading'>{t(strings.notFound)}</ScreenHeading>
        <Button
          variant='primary'
          icon={<InterfaceIcon name='meadow' />}
          onClick={() => void navigate({ to: HOME_PATH, replace: true })}
        >
          {t(controls.backToMeadow)}
        </Button>
      </div>
    </main>
  );
}
