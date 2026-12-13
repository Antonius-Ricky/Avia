import type { IconName } from '@/components/icons';
import type { Role } from './users';

export type NavKey =
  | 'home'
  | 'help'
  | 'sos'
  | 'signs'
  | 'requests'
  | 'map'
  | 'navigation'
  | 'facilities'
  | 'report'
  | 'profile'
  | 'guard'
  | 'admin'
  | 'adminZones';

export type NavGroup = 'assist' | 'building' | 'operations' | 'account';

export const navHref: Record<NavKey, string> = {
  home: '/',
  help: '/help',
  sos: '/sos',
  signs: '/signs',
  requests: '/requests',
  map: '/map',
  navigation: '/navigation',
  facilities: '/facilities',
  report: '/report',
  profile: '/profile',
  guard: '/guard',
  admin: '/admin',
  adminZones: '/admin/zones',
};

export const navIcon: Record<NavKey, IconName> = {
  home: 'home',
  help: 'hand',
  sos: 'shield',
  signs: 'cam',
  requests: 'list',
  map: 'map',
  navigation: 'walk',
  facilities: 'lift',
  report: 'wrench',
  profile: 'user',
  guard: 'bell',
  admin: 'grid',
  adminZones: 'wifi',
};

export const navGroupOf: Record<NavKey, NavGroup> = {
  home: 'assist',
  help: 'assist',
  sos: 'assist',
  signs: 'assist',
  requests: 'assist',
  map: 'building',
  navigation: 'building',
  facilities: 'building',
  report: 'building',
  guard: 'operations',
  admin: 'operations',
  adminZones: 'operations',
  profile: 'account',
};

export const navGroupOrder: NavGroup[] = ['assist', 'operations', 'building', 'account'];

/**
 * Which navigation entries each role sees. Presentation-level scoping for the
 * demo, not access control: the routes themselves are not gated.
 */
const byRole: Record<Role, NavKey[]> = {
  user: ['home', 'help', 'sos', 'signs', 'requests', 'map', 'navigation', 'facilities', 'report', 'profile'],
  guard: ['home', 'guard', 'map', 'facilities', 'report'],
  control_room: ['home', 'guard', 'admin', 'map', 'facilities'],
  admin: ['home', 'admin', 'adminZones', 'map', 'facilities', 'report'],
  maintenance: ['home', 'report', 'map', 'facilities'],
  disability_services: ['home', 'admin', 'profile', 'map', 'facilities'],
};

export function navKeysFor(role: Role | null): NavKey[] {
  if (!role) return ['home', 'signs', 'map', 'facilities'];
  return byRole[role];
}

/**
 * The phone bottom bar: the three or four destinations a role uses most, plus
 * a Menu button for everything else. Help and SOS are deliberately absent:
 * they are the two big buttons on the home screen, one tap away. For users and
 * guests the sign camera sits in the middle of the bar.
 */
const bottomByRole: Record<Role, NavKey[]> = {
  user: ['home', 'map', 'signs', 'requests'],
  guard: ['guard', 'map', 'facilities'],
  control_room: ['guard', 'admin', 'map'],
  admin: ['admin', 'adminZones', 'map'],
  maintenance: ['home', 'report', 'facilities'],
  disability_services: ['home', 'admin', 'map'],
};

export function bottomKeysFor(role: Role | null): NavKey[] {
  if (!role) return ['home', 'map', 'signs', 'facilities'];
  return bottomByRole[role];
}
