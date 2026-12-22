import { Switch } from '../../components/ui/Switch.tsx';
import { t } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';

/** A child's "Show the words" switch. The parent corner places it with their settings. */
export function CaptionsControl({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (on: boolean) => void;
}) {
  return (
    <Switch
      label={t(strings.showWords)}
      description={t(strings.showWordsAbout)}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  );
}
