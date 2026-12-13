/** What the reading server sees on a sign, and when it is worth saying aloud. */
export const directions = [
  'left',
  'right',
  'up',
  'down',
  'up-left',
  'up-right',
  'down-left',
  'down-right',
] as const;
export type Direction = (typeof directions)[number];

export interface SignItem {
  label: string;
  kind: 'room' | 'text';
  direction: Direction | null;
  /** There may be an arrow, but which way it points is not certain. */
  unsure: boolean;
}

/**
 * Anything unexpected is dropped, or kept without a direction, so that a
 * direction is only ever announced when the server clearly gave one.
 */
export function parseItems(value: unknown): SignItem[] {
  const items = (value as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const { label, kind, direction, unsure } = (item ?? {}) as Record<string, unknown>;
    if (typeof label !== 'string' || !label.trim()) return [];
    const known = directions.includes(direction as Direction);
    return [
      {
        label,
        kind: kind === 'room' ? 'room' : 'text',
        direction: known && unsure !== true ? (direction as Direction) : null,
        unsure: unsure === true || (!known && direction != null),
      } satisfies SignItem,
    ];
  });
}

/** Neighbouring items that share a direction, so it is said once for all of them. */
export function groupItems(items: SignItem[]): SignItem[][] {
  const groups: SignItem[][] = [];
  for (const item of items) {
    const last = groups.at(-1)?.[0];
    if (last && last.direction === item.direction && last.unsure === item.unsure) {
      groups.at(-1)!.push(item);
    } else {
      groups.push([item]);
    }
  }
  return groups;
}

/** "K1B" is said as "K 1 B"; other words are lower-cased so they are not spelled out. */
export function spokenLabel({ label, kind }: SignItem): string {
  return kind === 'room' ? label.split('').join(' ') : label.toLowerCase();
}

const itemKey = (item: SignItem) => `${item.label}|${item.direction}|${item.unsure}`;

// Frames with nothing in them before the same sign counts as new again.
const FORGET_AFTER = 3;

export type Announcement = { type: 'read'; items: SignItem[] } | { type: 'nothing' } | null;

/**
 * Decides what to say for each live frame:
 *  - only what two frames in a row agree on, so one bad frame is never spoken
 *  - nothing that has already been said
 *  - now and then, that nothing can be read, as the user cannot see the camera
 */
export function createTracker(startedAt: number, hintEveryMs = 10_000) {
  let previous = new Set<string>();
  let said = new Set<string>();
  let emptyFrames = 0;
  let lastHeard = startedAt;

  return (items: SignItem[], now: number, speaking: boolean): Announcement => {
    const confirmed = items.filter((item) => previous.has(itemKey(item)));
    previous = new Set(items.map(itemKey));

    if (items.length === 0) {
      if (++emptyFrames >= FORGET_AFTER) said.clear();
      if (speaking || now - lastHeard < hintEveryMs) return null;
      lastHeard = now;
      return { type: 'nothing' };
    }
    emptyFrames = 0;

    // While speaking, wait for a later frame rather than cut the sentence off.
    if (speaking || confirmed.every((item) => said.has(itemKey(item)))) return null;
    said = new Set(confirmed.map(itemKey));
    lastHeard = now;
    return { type: 'read', items: confirmed };
  };
}
