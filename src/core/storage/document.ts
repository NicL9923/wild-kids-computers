import type { z } from 'zod';
import { isBridgeError, type DocumentStore } from '../platform/bridge.ts';
import { MAX_DOCUMENT_BYTES, utf8ByteLength } from '../platform/limits.ts';
import type { DocumentName } from '../platform/names.ts';
import { documentVersionSchema } from '../platform/validation.ts';

export type JsonObject = Record<string, unknown>;

/** Turns a document of version n into version n + 1. The chain sets `version` afterwards. */
export type Migration = (document: JsonObject) => JsonObject;

export interface DocumentSpec<T> {
  /** The version this build writes. */
  version: number;
  /** Validates the current version. Its `version` field is a literal of `version`. */
  schema: z.ZodType<T>;
  /** `migrations[n]` turns version n into version n + 1. */
  migrations: Readonly<Partial<Record<number, Migration>>>;
  defaults: () => T;
  /**
   * Keeps what it can of a current-version document that fails the schema, filling in from the
   * last good copy. Returns null when nothing is worth keeping.
   */
  salvage?(saved: JsonObject, lastGood: T | null): T | null;
  /** An adult may delete this file on purpose, so a missing one is not brought back from its copy. */
  deletable?: boolean;
}

export function defineDocument<T>(spec: DocumentSpec<T>): DocumentSpec<T> {
  return spec;
}

type ParseFailureReason =
  | 'too-large'
  | 'invalid-json'
  | 'not-an-object'
  | 'bad-version'
  | 'future-version'
  | 'no-migration'
  | 'migration-failed'
  | 'invalid';

export type ParseResult<T> =
  | { ok: true; value: T; migrated: boolean }
  | { ok: false; reason: ParseFailureReason; detail: string };

function fail<T>(reason: ParseFailureReason, detail: string): ParseResult<T> {
  return { ok: false, reason, detail };
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parses, migrates, and validates saved text. Never throws. */
export function parseDocument<T>(text: string, spec: DocumentSpec<T>): ParseResult<T> {
  const size = utf8ByteLength(text);
  if (size > MAX_DOCUMENT_BYTES) return fail('too-large', `${size} bytes is over ${MAX_DOCUMENT_BYTES}`);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return fail('invalid-json', error instanceof Error ? error.message : String(error));
  }
  if (!isJsonObject(parsed)) return fail('not-an-object', `expected an object, got ${describe(parsed)}`);

  // The platform's own limit: a version past it could never be passed to setAside.
  const versionCheck = documentVersionSchema.safeParse(parsed.version);
  if (!versionCheck.success) return fail('bad-version', `version is ${describe(parsed.version)}`);
  const version = versionCheck.data;
  if (version > spec.version) return fail('future-version', `version ${version} is newer than ${spec.version}`);

  let document: JsonObject = parsed;
  for (let from = version; from < spec.version; from += 1) {
    const migrate = spec.migrations[from];
    if (migrate === undefined) return fail('no-migration', `no migration from version ${from}`);
    try {
      document = { ...migrate(document), version: from + 1 };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return fail('migration-failed', `migration from version ${from} threw: ${message}`);
    }
  }

  const result = spec.schema.safeParse(document);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
    return fail('invalid', issues.join('; '));
  }
  return { ok: true, value: result.data, migrated: version !== spec.version };
}

function describe(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  return typeof value === 'string' ? `the string ${JSON.stringify(value)}` : typeof value;
}

type LoadStatus =
  /** The saved document was valid and current. */
  | 'loaded'
  /** The saved document was valid after migration. Save it to store the new version. */
  | 'migrated'
  /** Nothing was saved yet. */
  | 'missing'
  /** The saved document was bad or gone, and what the last good copy holds came back. Save it. */
  | 'restored'
  /** The saved document was bad. It was set aside and defaults came back. */
  | 'reset'
  /**
   * The platform could not read the document, or could not set a bad one aside. Defaults came
   * back, but they must not be saved: the file is still there.
   */
  | 'unreadable';

export interface LoadResult<T> {
  value: T;
  status: LoadStatus;
  /** Why a restored, reset, or unreadable load did not use the saved file. */
  problem?: string;
}

/** What loading a document needs of the store. */
type LoadStore = Pick<DocumentStore, 'read' | 'readBackup' | 'setAside'>;

/**
 * Reads a document and returns its value or defaults. It never throws on bad saved data. A
 * document that fails any check is set aside, under a `.corrupt-<timestamp>` name or, when a newer
 * app wrote it, a `.newer-v<version>-<timestamp>` name that a later read takes back. What the last
 * good copy holds then comes back, and defaults only when there is no usable copy. When a bad
 * file cannot be set aside or the copy cannot be read, the load is `unreadable`, so no save
 * replaces data an adult could still recover.
 */
export async function loadDocument<T>(
  store: LoadStore,
  name: DocumentName,
  spec: DocumentSpec<T>,
): Promise<LoadResult<T>> {
  let text: string | null;
  try {
    text = await store.read(name, spec.version);
  } catch (error) {
    if (isBridgeError(error, 'too-large')) return recover(store, name, spec, `too-large: ${error.message}`);
    return unreadable(spec, messageOf(error));
  }
  if (text === null) return spec.deletable === true ? missing(spec) : restoreMissing(store, name, spec);

  const result = parseDocument(text, spec);
  if (result.ok) return { value: result.value, status: result.migrated ? 'migrated' : 'loaded' };
  const saved = savedObject(text);
  const version = documentVersionSchema.safeParse(saved?.version).data;
  return recover(store, name, spec, `${result.reason}: ${result.detail}`, {
    newerVersion: result.reason === 'future-version' ? version : undefined,
    salvageable: result.reason === 'invalid' && version === spec.version ? saved : null,
  });
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function missing<T>(spec: DocumentSpec<T>): LoadResult<T> {
  return { value: spec.defaults(), status: 'missing' };
}

function unreadable<T>(spec: DocumentSpec<T>, problem: string): LoadResult<T> {
  return { value: spec.defaults(), status: 'unreadable', problem };
}

function savedObject(text: string): JsonObject | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return isJsonObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The value of the last good copy, or null when there is none that passes every check. */
async function lastGood<T>(store: LoadStore, name: DocumentName, spec: DocumentSpec<T>): Promise<T | null> {
  let text: string | null;
  try {
    text = await store.readBackup(name);
  } catch (error) {
    if (isBridgeError(error, 'too-large')) return null;
    throw error;
  }
  if (text === null) return null;
  const result = parseDocument(text, spec);
  return result.ok ? result.value : null;
}

async function restoreMissing<T>(store: LoadStore, name: DocumentName, spec: DocumentSpec<T>): Promise<LoadResult<T>> {
  try {
    const value = await lastGood(store, name, spec);
    if (value === null) return missing(spec);
    return { value, status: 'restored', problem: 'missing: the last good copy came back' };
  } catch (error) {
    return unreadable(spec, `missing; the copy could not be read: ${messageOf(error)}`);
  }
}

async function recover<T>(
  store: LoadStore,
  name: DocumentName,
  spec: DocumentSpec<T>,
  problem: string,
  found: { newerVersion?: number | undefined; salvageable?: JsonObject | null } = {},
): Promise<LoadResult<T>> {
  try {
    await store.setAside(name, found.newerVersion);
  } catch (error) {
    return unreadable(spec, `${problem}; not set aside: ${messageOf(error)}`);
  }
  let copy: T | null;
  try {
    copy = await lastGood(store, name, spec);
  } catch (error) {
    return unreadable(spec, `${problem}; the copy could not be read: ${messageOf(error)}`);
  }
  const salvaged = found.salvageable ? (spec.salvage?.(found.salvageable, copy) ?? null) : null;
  const value = salvaged ?? copy;
  if (value === null) return { value: spec.defaults(), status: 'reset', problem };
  return { value, status: 'restored', problem };
}

/**
 * Validates a value against the current schema and writes it. A value that fails validation
 * is a bug in the caller, so this throws instead of saving data the next load would reject.
 */
export async function saveDocument<T>(
  store: Pick<DocumentStore, 'write'>,
  name: DocumentName,
  spec: DocumentSpec<T>,
  value: T,
): Promise<void> {
  const checked = spec.schema.parse(value);
  await store.write(name, JSON.stringify(checked));
}
