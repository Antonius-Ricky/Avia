import { floorName, floors, listZones } from './zones';

/** Codes such as K1B, L1C, M3CD, LDA. Must match ROOM_CODE in server/app/rooms.py. */
export const ROOM_CODE = /^(?:[A-Z]\d[A-Z]{1,2}|LD[AB])$/;

export interface RoomGroup {
  floor: string;
  codes: string[];
}

/** Rooms a user can choose as a destination, grouped by floor. */
export function roomGroups(locale: string): RoomGroup[] {
  return floors
    .map((floor) => ({
      floor: floorName(floor, locale),
      codes: listZones()
        .filter((zone) => zone.floor === floor.id && ROOM_CODE.test(zone.code))
        .map((zone) => zone.code)
        .sort(),
    }))
    .filter((group) => group.codes.length > 0);
}
