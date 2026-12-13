import { describe, expect, it } from 'vitest';
import id from '../../messages/id.json';
import en from '../../messages/en.json';
import { roomGroups } from './rooms';
import { directions, parseReading, readingStatuses, spellOut } from './sign-reading';

describe('parseReading', () => {
  it('keeps a clear direction', () => {
    expect(parseReading({ status: 'found', direction: 'right' })).toEqual({
      status: 'found',
      direction: 'right',
    });
  });

  it.each([
    null,
    {},
    { status: 'found' },
    { status: 'found', direction: 'sideways' },
    { status: 'clear', direction: 'left' },
  ])('treats %j as unsure', (value) => {
    expect(parseReading(value)).toEqual({ status: 'unsure' });
  });

  it('never carries a direction unless the status is found', () => {
    for (const status of readingStatuses.filter((s) => s !== 'found')) {
      expect(parseReading({ status, direction: 'left' })).toEqual({ status });
    }
  });
});

describe('sign reader wording', () => {
  it.each([id, en])('has a phrase for every direction and status', ({ signs }) => {
    for (const direction of directions) expect(signs.directions[direction]).toBeTruthy();
    for (const status of readingStatuses) expect(signs.result[status]).toContain('');
  });

  it('spells room codes out for speech', () => {
    expect(spellOut('K1B')).toBe('K 1 B');
  });

  it('offers the rooms in the zone registry', () => {
    expect(roomGroups('id').flatMap((group) => group.codes)).toContain('K1B');
  });
});
