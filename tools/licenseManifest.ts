import { z } from 'zod';

/**
 * The asset license check from "Assets and licenses" in docs/architecture.md, as pure functions
 * over a file list. tools/checkLicenses.ts reads the disk and calls `checkAssetLicenses`.
 *
 * A LICENSES.json file is a JSON array of entries. Each entry's `files` is an exact path, or a
 * list of them, relative to the folder that holds the LICENSES.json. A file is covered by the
 * nearest LICENSES.json in its own folder or a parent folder below `assets/`.
 *
 * A wildcard would license a file nobody has looked at, so only the generated folders in
 * GENERATED_GLOBS may use one.
 */

export const ALLOWED_ASSET_LICENSES = ['MIT', 'Apache-2.0', 'CC0-1.0', 'CC-BY-4.0', 'OFL-1.1'] as const;

export const MANIFEST_NAME = 'LICENSES.json';

/**
 * The wildcards an entry may use, as `folder/glob` under assets/. Each covers files a tool
 * writes, and each names the check that fails on a file the tool did not write.
 */
export const GENERATED_GLOBS: Readonly<Record<string, string>> = {
  'coloring/*.png': 'coloringPages.test.ts fails on a mask with no coloring page',
  'emoji/*.svg': 'src/registry/emoji.test.ts fails on a file with no emoji id',
  'voice/en/*.ogg': 'check:voice fails on a clip that matches no string',
  'voice/es/*.ogg': 'check:voice with WKC_VOICE_LANG=es fails on a clip that matches no string',
};

const fileName = z.string().trim().min(1);

const entrySchema = z
  .object({
    files: z.union([fileName, z.array(fileName).min(1)]),
    source: z.string().trim().min(1),
    author: z.string().trim().min(1),
    license: z.enum(ALLOWED_ASSET_LICENSES),
  })
  .strict();

const manifestSchema = z.array(entrySchema).min(1);

export type LicenseEntry = z.infer<typeof entrySchema>;

/** The names and globs an entry covers. */
export function entryFiles(entry: LicenseEntry): readonly string[] {
  return typeof entry.files === 'string' ? [entry.files] : entry.files;
}

/** The entries of one LICENSES.json, or null when it is not a valid manifest. check:licenses reports why. */
export function parseLicenseManifest(text: string): LicenseEntry[] | null {
  try {
    const parsed = manifestSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface AssetTree {
  /** Every file under assets/, as a path relative to assets/ with forward slashes. */
  files: readonly string[];
  /** Reads a file under assets/ by the same relative path. */
  read: (relativePath: string) => string;
}

export interface LicenseProblem {
  path: string;
  detail: string;
}

/**
 * Turns a glob into a regular expression. `*` and `?` stay within one folder, `**` crosses
 * folders. Every other character matches itself.
 */
export function globToRegExp(glob: string): RegExp {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob.charAt(i);
    if (char === '*' && glob.charAt(i + 1) === '*') {
      // `**/` also matches no folder at all, so `**/*.svg` matches `a.svg`.
      if (glob.charAt(i + 2) === '/') {
        pattern += '(?:.*/)?';
        i += 2;
      } else {
        pattern += '.*';
        i += 1;
      }
    } else if (char === '*') {
      pattern += '[^/]*';
    } else if (char === '?') {
      pattern += '[^/]';
    } else {
      pattern += char.replace(/[.+^${}()|[\]\\]/g, String.raw`\$&`);
    }
  }
  return new RegExp(`^${pattern}$`);
}

function folderOf(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash === -1 ? '' : path.slice(0, slash);
}

function nearestManifest(file: string, manifestFolders: ReadonlySet<string>): string | undefined {
  let folder = folderOf(file);
  while (folder !== '') {
    if (manifestFolders.has(folder)) return folder;
    folder = folderOf(folder);
  }
  return undefined;
}

function parseManifest(path: string, text: string, problems: LicenseProblem[]): LicenseEntry[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    problems.push({ path, detail: 'is not valid JSON' });
    return [];
  }
  const parsed = manifestSchema.safeParse(json);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      problems.push({ path, detail: `entry field ${issue.path.join('.') || '(root)'}: ${issue.message}` });
    }
    return [];
  }
  return parsed.data;
}

/** Every problem with the license manifests under assets/. An empty list means the check passes. */
export function checkAssetLicenses(tree: AssetTree): LicenseProblem[] {
  const problems: LicenseProblem[] = [];
  if (tree.files.includes(MANIFEST_NAME)) {
    problems.push({ path: MANIFEST_NAME, detail: 'must live in a folder under assets/, not in assets/ itself' });
  }
  const manifestPaths = tree.files.filter((file) => file.endsWith(`/${MANIFEST_NAME}`));
  const manifestFolders = new Set(manifestPaths.map(folderOf));

  const patternsByFolder = new Map<string, Array<{ pattern: string; matcher: RegExp; used: boolean }>>();
  for (const manifestPath of manifestPaths) {
    const folder = folderOf(manifestPath);
    const patterns = parseManifest(manifestPath, tree.read(manifestPath), problems).flatMap(entryFiles);
    for (const pattern of patterns) {
      if (/[*?]/.test(pattern) && !Object.hasOwn(GENERATED_GLOBS, `${folder}/${pattern}`)) {
        problems.push({
          path: manifestPath,
          detail: `entry "${pattern}" is a wildcard, so a new file would need no entry of its own. List the files by name.`,
        });
      }
    }
    patternsByFolder.set(
      folder,
      patterns.map((pattern) => ({ pattern, matcher: globToRegExp(pattern), used: false })),
    );
  }

  for (const file of tree.files) {
    if (file === MANIFEST_NAME || manifestPaths.includes(file)) continue;
    const folder = nearestManifest(file, manifestFolders);
    if (folder === undefined) {
      problems.push({ path: file, detail: `has no ${MANIFEST_NAME} in its folder or a parent folder` });
      continue;
    }
    const relative = file.slice(folder.length + 1);
    const patterns = patternsByFolder.get(folder) ?? [];
    const matching = patterns.filter((candidate) => candidate.matcher.test(relative));
    for (const candidate of matching) candidate.used = true;
    if (matching.length === 0) {
      problems.push({ path: file, detail: `matches no entry in ${folder}/${MANIFEST_NAME}` });
    }
  }

  for (const [folder, patterns] of patternsByFolder) {
    for (const { pattern, used } of patterns) {
      if (!used) problems.push({ path: `${folder}/${MANIFEST_NAME}`, detail: `entry "${pattern}" matches no file` });
    }
  }

  return problems;
}
