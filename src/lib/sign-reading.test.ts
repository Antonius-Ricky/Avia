import { describe, expect, it } from 'vitest';
import id from '../../messages/id.json';
import en from '../../messages/en.json';
import {
  createTracker,
  directions,
  groupItems,
  parseItems,
  spokenLabel,
  type SignItem,
} from './sign-reading';

const room = (label: string, direction: SignItem['direction'] = 'left'): SignItem => ({
  label,
  kind: 'room',
  direction,
  unsure: false,
});

describe('parseItems', () => {
  it('keeps a clear direction', () => {
    expect(parseItems({ items: [room('K1B', 'right')] })).toEqual([room('K1B', 'right')]);
  });

  it.each([null, {}, { items: 'K1B' }, { items: [null, { label: '' }] }])('reads nothing from %j', (value) => {
    expect(parseItems(value)).toEqual([]);
  });

  it.each([
    { direction: 'sideways', unsure: false },
    { direction: 'left', unsure: true },
  ])('gives no direction for %j', (doubt) => {
    expect(parseItems({ items: [{ label: 'K1B', kind: 'room', ...doubt }] })).toEqual([
      { label: 'K1B', kind: 'room', direction: null, unsure: true },
    ]);
  });
});

describe('wording', () => {
  it('says a shared direction once', () => {
    const groups = groupItems([room('K1A'), room('K1B'), room('K1C', 'up')]);
    expect(groups.map((group) => group.map((item) => item.label))).toEqual([['K1A', 'K1B'], ['K1C']]);
  });

  it('spells room codes but not words', () => {
    expect(spokenLabel(room('K1B'))).toBe('K 1 B');
    expect(spokenLabel({ label: 'TOILET', kind: 'text', direction: null, unsure: false })).toBe('toilet');
  });

  it.each([id, en])('has a phrase for every direction', ({ signs }) => {
    for (const direction of directions) expect(signs.directions[direction]).toBeTruthy();
  });
});

describe('live reading', () => {
  const sign = [room('K1A'), room('K1B', 'right')];

  it('speaks only once two frames agree, and only once', () => {
    const hear = createTracker(0);
    expect(hear(sign, 0, false)).toBeNull();
    expect(hear(sign, 1, false)).toEqual({ type: 'read', items: sign });
    expect(hear(sign, 2, false)).toBeNull();
    expect(hear([sign[0]], 3, false)).toBeNull();
  });

  it('never speaks a direction that changes between frames', () => {
    const hear = createTracker(0);
    hear([room('K1B', 'left')], 0, false);
    expect(hear([room('K1B', 'right')], 1, false)).toBeNull();
  });

  it('waits until it has finished speaking', () => {
    const hear = createTracker(0);
    hear(sign, 0, false);
    expect(hear(sign, 1, true)).toBeNull();
    expect(hear(sign, 2, false)?.type).toBe('read');
  });

  it('reads the sign again after looking away', () => {
    const hear = createTracker(0);
    hear(sign, 0, false);
    hear(sign, 1, false);
    for (const now of [2, 3, 4]) hear([], now, false);
    hear(sign, 5, false);
    expect(hear(sign, 6, false)?.type).toBe('read');
  });

  it('says now and then that nothing can be read', () => {
    const hear = createTracker(0, 10);
    expect(hear([], 5, false)).toBeNull();
    expect(hear([], 10, false)).toEqual({ type: 'nothing' });
    expect(hear([], 15, false)).toBeNull();
  });
});
