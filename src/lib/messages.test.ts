import { describe, expect, it } from 'vitest';
import id from '../../messages/id.json';
import en from '../../messages/en.json';
import { helpTypes, requestStatuses } from './requests';
import { roles } from './users';
import { listZones } from './zones';

/**
 * Translation coverage.
 *
 * next-intl falls back to printing the key when a message is missing, which
 * does not throw and does not fail a browser test - a guard queue once
 * rendered the literal text "help.types.sos". These assertions close that
 * gap: every enum value the UI looks up must exist in both locales.
 */
const locales = { id, en } as Record<string, Record<string, unknown>>;

function lookup(messages: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (value && typeof value === 'object') return (value as Record<string, unknown>)[key];
    return undefined;
  }, messages);
}

describe('message coverage', () => {
  for (const [name, messages] of Object.entries(locales)) {
    describe(name, () => {
      it.each(helpTypes)('labels help type %s', (type) => {
        expect(lookup(messages, `help.types.${type}`)).toBeTypeOf('string');
      });

      it.each(requestStatuses)('labels request status %s', (status) => {
        expect(lookup(messages, `requestStatuses.${status}`)).toBeTypeOf('string');
      });

      it.each(roles)('labels role %s', (role) => {
        expect(lookup(messages, `roles.${role}`)).toBeTypeOf('string');
      });

      it('labels every zone type in use', () => {
        const types = [...new Set(listZones().map((zone) => zone.type))];
        for (const type of types) {
          expect(lookup(messages, `zoneTypes.${type}`), type).toBeTypeOf('string');
        }
      });

      it('labels every navigation entry', () => {
        const keys = [
          'home',
          'help',
          'sos',
          'signs',
          'requests',
          'map',
          'navigation',
          'facilities',
          'report',
          'profile',
          'guard',
          'admin',
          'adminZones',
        ];
        for (const key of keys) {
          expect(lookup(messages, `nav.${key}`), key).toBeTypeOf('string');
        }
      });
    });
  }

  it('keeps the two locales structurally identical at the top level', () => {
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort());
  });
});
