import { journalDocument } from '../../core/curriculum/journal.ts';
import type { DocumentName } from '../../core/platform/names.ts';
import type { DocumentSpec } from '../../core/storage/document.ts';
import {
  activityStateDocument,
  appDocument,
  playDocument,
  profilesDocument,
  progressDocument,
  settingsDocument,
} from '../../core/storage/schemas.ts';
import { activityById } from '../../registry/activities.ts';

/** The schema the app reads this document with today. */
export function specFor(name: DocumentName): DocumentSpec<unknown> {
  if (name === 'app') return appDocument;
  if (name === 'profiles') return profilesDocument;
  if (name.endsWith('/settings')) return settingsDocument;
  if (name.endsWith('/progress')) return progressDocument;
  if (name.endsWith('/play')) return playDocument;
  const activity = name.split('/')[3] ?? '';
  if (activity === 'field-guide') return journalDocument;
  const state = activityById(activity)?.state;
  if (state === undefined) throw new Error(`Nothing reads the saved state of "${activity}" any more.`);
  return activityStateDocument(state);
}
