import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NOTICES_FILE_NAME } from './notices.ts';

/**
 * Hard rule 3 for the build: every non-code file in the renderer build came from assets/, where
 * check:licenses vouches for it. A file that a library or a stray import slipped into the bundle
 * fails here. `npm run build` runs this after the renderer build.
 *
 * Files are matched by content, because Vite renames them with a hash.
 */

/** Code the build writes itself. Everything else must be a copy of a file under assets/. */
const CODE_EXTENSIONS = new Set(['.html', '.js', '.mjs', '.css', '.map']);

/**
 * Text the build writes itself from license files. check:notices vouches for every text in it, so
 * it is the one generated file outside assets/.
 */
const GENERATED_FILES = new Set([NOTICES_FILE_NAME]);

export interface BuildFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export function contentHash(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Paths of build files that are not code and match no asset by content. */
export function findForeignBuildFiles(buildFiles: readonly BuildFile[], assetFiles: readonly BuildFile[]): string[] {
  const known = new Set(assetFiles.map((file) => contentHash(file.bytes)));
  return buildFiles
    .filter((file) => !CODE_EXTENSIONS.has(path.extname(file.path).toLowerCase()))
    .filter((file) => !GENERATED_FILES.has(file.path))
    .filter((file) => !known.has(contentHash(file.bytes)))
    .map((file) => file.path)
    .toSorted();
}

/**
 * What may load before a child sees the home screen, and then the first area screen. Each file is
 * a request the main process serves, and one lazy glob once doubled the area screen's count
 * without failing anything. Adding an activity adds about one file to the area screen.
 */
export const STARTUP_BUDGET = { homeFiles: 55, homeBytes: 900_000, areaFiles: 110 };

/** Script files index.html names: the entry and its module preloads. */
const HTML_SCRIPT = /(?:src|href)="\.\/([^"]+\.js)"/g;
/** Static imports of a built chunk. A dynamic `import("./x.js")` loads later and does not match. */
const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*"(\.{1,2}\/[^"]+\.js)"/g;

/** `roots` and everything they import before they can run. */
function loadedWith(roots: readonly string[], files: ReadonlyMap<string, string>): Set<string> {
  const loaded = new Set<string>();
  const waiting = [...roots];
  for (let name = waiting.pop(); name !== undefined; name = waiting.pop()) {
    if (loaded.has(name)) continue;
    loaded.add(name);
    for (const [, specifier = ''] of (files.get(name) ?? '').matchAll(STATIC_IMPORT)) {
      waiting.push(path.posix.join(path.posix.dirname(name), specifier));
    }
  }
  return loaded;
}

/** Each way the build's startup goes over its budget, in words. */
export function findStartupOverBudget(buildFiles: readonly BuildFile[], budget = STARTUP_BUDGET): string[] {
  const files = new Map(buildFiles.map((file) => [file.path, new TextDecoder().decode(file.bytes)]));
  const entries = [...(files.get('index.html') ?? '').matchAll(HTML_SCRIPT)].map(([, name = '']) => name);
  // A page that loads no script is not an app build, so there is nothing to measure.
  if (entries.length === 0) return [];
  const home = loadedWith(entries, files);
  const areaScreen = [...files.keys()].find((name) => /(?:^|\/)AreaScreen-[\w-]+\.js$/.test(name));
  if (areaScreen === undefined) return ['The build has no AreaScreen chunk to measure.'];
  const area = [...loadedWith([areaScreen], files)].filter((name) => !home.has(name));
  const homeBytes = buildFiles.filter((file) => home.has(file.path)).reduce((sum, file) => sum + file.bytes.length, 0);

  const over: string[] = [];
  if (home.size > budget.homeFiles) {
    over.push(`The home screen loads ${String(home.size)} script files; the budget is ${String(budget.homeFiles)}.`);
  }
  if (homeBytes > budget.homeBytes) {
    over.push(`The home screen loads ${String(homeBytes)} bytes of script; the budget is ${String(budget.homeBytes)}.`);
  }
  if (area.length > budget.areaFiles) {
    over.push(
      `The first area screen loads ${String(area.length)} more script files; the budget is ${String(budget.areaFiles)}.`,
    );
  }
  return over;
}

function readTree(root: string): BuildFile[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const absolute = path.join(entry.parentPath, entry.name);
      return { path: path.relative(root, absolute).split(path.sep).join('/'), bytes: readFileSync(absolute) };
    });
}

if (import.meta.main) {
  const buildDir = process.argv[2] ?? 'dist/renderer';
  if (!existsSync(buildDir)) {
    console.error(`check:build-assets failed: ${buildDir} does not exist. Run the renderer build first.`);
    process.exit(1);
  }
  const built = readTree(buildDir);
  const foreign = findForeignBuildFiles(built, readTree('assets'));
  if (foreign.length > 0) {
    console.error('check:build-assets failed: these build files did not come from assets/:');
    for (const file of foreign) console.error(`  ${buildDir}/${file}`);
    process.exit(1);
  }
  // The touch renderer is one bundle with no home map or area screens, so it has no such startup.
  const over = path.basename(buildDir) === 'touch' ? [] : findStartupOverBudget(built);
  if (over.length > 0) {
    console.error(`check:build-assets failed: ${buildDir} is over its startup budget (tools/checkBuildAssets.ts):`);
    for (const problem of over) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(`check:build-assets passed: every non-code file in ${buildDir} came from assets/.`);
}
