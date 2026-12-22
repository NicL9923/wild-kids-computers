import { Switch } from '../../components/ui/Switch.tsx';
import { t } from '../../core/strings/defineStrings.ts';
import { useSettings } from '../session/sessionHooks.ts';
import { strings } from './strings.ts';

/** The active child's "Show the words" switch. The parent corner places it. */
export function CaptionsControl() {
  const { settings, updateSettings } = useSettings();
  return (
    <Switch
      label={t(strings.showWords)}
      description={t(strings.showWordsAbout)}
      checked={settings.captions}
      onCheckedChange={(captions) => updateSettings({ captions })}
    />
  );
}
