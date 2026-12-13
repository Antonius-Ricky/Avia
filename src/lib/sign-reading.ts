/** The reading server's answer, as the web app trusts it. */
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

export const readingStatuses = ['found', 'unsure', 'not_found', 'unreadable'] as const;

export type SignReading =
  | { status: 'found'; direction: Direction }
  | { status: Exclude<(typeof readingStatuses)[number], 'found'> };

/**
 * Anything unexpected becomes "unsure", so that a direction is only ever
 * announced when the server clearly gave one.
 */
export function parseReading(value: unknown): SignReading {
  const { status, direction } = (value ?? {}) as { status?: unknown; direction?: unknown };
  if (status === 'found' && directions.includes(direction as Direction)) {
    return { status, direction: direction as Direction };
  }
  if (status === 'not_found' || status === 'unreadable') return { status };
  return { status: 'unsure' };
}

/** "K1B" becomes "K 1 B", so speech engines read each character. */
export function spellOut(room: string): string {
  return room.split('').join(' ');
}
