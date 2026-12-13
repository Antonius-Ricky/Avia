import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * Storage adapter for mutable data.
 *
 * Two backends, chosen at runtime:
 *
 *  - JsonFile  (local `npm run dev`): writes to data/requests.json, so
 *              requests survive a restart and can be inspected by hand.
 *  - InMemory  (Vercel): the serverless filesystem is read-only, so the
 *              first failed write switches to an in-memory copy seeded from
 *              the committed JSON. Data lasts for the life of the instance,
 *              which is enough for a public read-mostly demo.
 *
 * Every caller goes through `loadRequests` / `saveRequests`, so replacing
 * this with SQL later means rewriting one file.
 */
export type StorageMode = 'json-file' | 'in-memory';

// The browser tests point this elsewhere, so they never fill the demo's queue.
const FILE = path.resolve(process.cwd(), process.env.AVIA_REQUESTS_FILE ?? 'data/requests.json');

let mode: StorageMode = 'json-file';
let memory: unknown[] | null = null;

export function storageMode(): StorageMode {
  return mode;
}

export async function loadCollection<T>(): Promise<T[]> {
  if (mode === 'in-memory') return (memory ?? []) as T[];

  try {
    const raw = await fs.readFile(FILE, 'utf8');
    const parsed = JSON.parse(raw) as { requests?: T[] };
    return parsed.requests ?? [];
  } catch (error) {
    // A missing file simply means nothing has been created yet.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    // Anything else (unreadable, malformed) must not take the app down: a
    // safety system should still accept new requests.
    console.error('[avia] could not read request store, continuing empty', error);
    return [];
  }
}

/**
 * Serialises read-modify-write cycles.
 *
 * Without this, two requests arriving at once both read the collection, both
 * append to their own copy, and the second write silently discards the first.
 * A help request disappearing because someone else pressed the button at the
 * same moment is not acceptable, so every mutation takes its turn.
 *
 * In-process only, which is correct here because the dev server and a single
 * serverless instance are each one process. A real deployment would need the
 * database to provide this instead.
 */
let lock: Promise<unknown> = Promise.resolve();

export function mutateCollection<T, R>(
  mutator: (items: T[]) => Promise<{ items: T[]; result: R }>,
): Promise<R> {
  const run = lock.then(async () => {
    const items = await loadCollection<T>();
    const { items: next, result } = await mutator(items);
    await saveCollection(next);
    return result;
  });

  // Keep the chain alive even if this mutation throws, so one failure does
  // not deadlock every later write.
  lock = run.catch(() => undefined);
  return run;
}

/**
 * Writes beside the file and renames over it, so that a page reading at the
 * same moment sees the old queue or the new one, never half of one.
 */
async function writeWhole(content: string): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const draft = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(draft, content, 'utf8');

  // Windows refuses to replace a file that is being read; the read is brief.
  for (let attempt = 1; ; attempt++) {
    try {
      return await fs.rename(draft, FILE);
    } catch (error) {
      if (attempt === 10) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
}

export async function saveCollection<T>(items: T[]): Promise<void> {
  if (mode === 'in-memory') {
    memory = items as unknown[];
    return;
  }

  try {
    await writeWhole(`${JSON.stringify({ requests: items }, null, 2)}\n`);
  } catch (error) {
    // Read-only filesystem (Vercel) or permissions: fall back permanently
    // rather than failing the request the person just made.
    console.warn('[avia] request store is not writable, switching to in-memory', error);
    mode = 'in-memory';
    memory = items as unknown[];
  }
}
