import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assembleCatalog, type Topic, type TopicSourceModule } from '../../src/core/curriculum/catalog/buildTopic.ts';

const TOPICS_DIR = path.resolve(import.meta.dirname, '../../src/core/curriculum/catalog/topics');

let cached: readonly Topic[] | undefined;

/**
 * Loads every Field Guide topic file from `src/core/curriculum/catalog/topics/*\/strings.ts`
 * in Node (Playwright), where Vite's `import.meta.glob` does not run.
 */
export async function loadE2eCatalog(): Promise<readonly Topic[]> {
  if (cached !== undefined) return cached;
  const dirs = readdirSync(TOPICS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
  const sources = await Promise.all(
    dirs.map(async (dir): Promise<TopicSourceModule> => {
      const file = pathToFileURL(path.join(TOPICS_DIR, dir, 'strings.ts')).href;
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- validated by topicSchema in each file
      return (await import(file)) as TopicSourceModule;
    }),
  );
  cached = assembleCatalog(sources);
  return cached;
}
