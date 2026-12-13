'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { LocaleSwitcher } from './locale-switcher';
import { Icon } from './icons';
import { Logo, LogoMark } from './logo';
import {
  navGroupOf,
  navGroupOrder,
  navHref,
  navIcon,
  type NavKey,
} from '@/lib/nav-items';
import { cn } from '@/lib/cn';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), select, input:not([type="hidden"]), textarea, [tabindex]:not([tabindex="-1"])';

export interface ShellUser {
  name: string;
  initials: string;
  roleLabel: string;
}

/**
 * Layout from the approved preview:
 *  - desktop: navy sidebar with grouped navigation, white header on top of
 *    the content column
 *  - phone: white header and a fixed bottom bar; its Menu button opens a
 *    bottom sheet with the full navigation
 *
 * The sheet moves focus inside on open, traps Tab, closes on Escape or a tap
 * outside, and returns focus to the Menu button.
 */
export function AppShell({
  children,
  navKeys,
  bottomKeys,
  user,
  signOutAction,
  locale,
}: {
  children: React.ReactNode;
  navKeys: NavKey[];
  bottomKeys: NavKey[];
  user: ShellUser | null;
  signOutAction: (formData: FormData) => void;
  locale: string;
}) {
  const t = useTranslations('app');
  const tNav = useTranslations('nav');
  const tShort = useTranslations('navShort');
  const tGroup = useTranslations('navGroups');
  const tAuth = useTranslations('auth');
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  const closeMenu = React.useCallback(() => {
    setMenuOpen(false);
    triggerRef.current?.focus();
  }, []);

  React.useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!menuOpen) return;
    const panel = panelRef.current;
    if (!panel) return;

    const getFocusable = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.offsetParent !== null,
      );

    getFocusable()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, closeMenu]);

  const isCurrent = (key: NavKey) => pathname === navHref[key];

  function groupedLinks(tone: 'dark' | 'light') {
    return navGroupOrder
      .map((group) => ({ group, keys: navKeys.filter((key) => navGroupOf[key] === group) }))
      .filter(({ keys }) => keys.length > 0)
      .map(({ group, keys }) => (
        <div key={group}>
          <p
            id={`nav-group-${tone}-${group}`}
            className={cn(
              'px-3 pb-1.5 pt-4 text-[11px] font-bold uppercase tracking-wider',
              tone === 'dark' ? 'text-side' : 'text-muted',
            )}
          >
            {tGroup(group)}
          </p>
          <ul aria-labelledby={`nav-group-${tone}-${group}`} className="space-y-0.5">
            {keys.map((key) => {
              const current = isCurrent(key);
              return (
                <li key={key}>
                  <Link
                    href={navHref[key]}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'target flex items-center gap-2.5 rounded-xl px-3 text-sm',
                      tone === 'dark'
                        ? current
                          ? 'bg-blue-700 font-bold text-white'
                          : 'font-medium text-blue-200 hover:bg-white/10'
                        : current
                          ? 'bg-blue-100 font-bold text-blue-800'
                          : 'font-medium text-ink hover:bg-blue-50',
                    )}
                  >
                    <Icon name={navIcon[key]} />
                    {tNav(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ));
  }

  const account = user ? (
    <div className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="hidden size-9 shrink-0 place-items-center rounded-full bg-blue-100 text-xs font-extrabold text-blue-800 sm:grid"
      >
        {user.initials}
      </span>
      <span className="hidden min-w-0 md:block">
        <span className="block max-w-40 truncate text-sm font-semibold">{user.name}</span>
        <span className="block max-w-40 truncate text-xs text-muted">{user.roleLabel}</span>
      </span>
      <form action={signOutAction}>
        <input type="hidden" name="locale" value={locale} />
        <button
          type="submit"
          className="target inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-sm font-semibold text-ink hover:bg-blue-50"
        >
          <Icon name="logout" className="size-4" />
          {tAuth('signOut')}
        </button>
      </form>
    </div>
  ) : (
    <Link
      href="/login"
      className="target inline-flex items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
    >
      {tAuth('signIn')}
    </Link>
  );

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#main"
        className="sr-only-focusable absolute left-2 top-2 z-[60] rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white"
      >
        {t('skipToContent')}
      </a>

      {/* The navy column stretches the full page height; the content inside
          it stays pinned while the page scrolls. */}
      <aside className="theme-dark hidden w-64 shrink-0 bg-blue-950 lg:block">
        <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-3.5 py-5">
          <Link href="/" className="mb-3 flex items-center rounded-xl px-1.5 py-1">
            <Logo dark />
          </Link>
          <nav aria-label={t('mainNavigation')}>{groupedLinks('dark')}</nav>
          <p className="mt-auto px-2 pt-6 text-xs text-side">{t('tagline')}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
            <Link href="/" className="target flex items-center gap-2 lg:hidden">
              <LogoMark className="size-8" />
              <span className="text-lg font-extrabold text-blue-950">{t('name')}</span>
            </Link>
            <p className="hidden text-sm text-muted lg:block">{t('tagline')}</p>
            <div className="flex items-center gap-2 sm:gap-3">
              <LocaleSwitcher />
              {account}
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-10">
          {children}
        </main>

        <footer className="hidden border-t border-line px-8 py-5 lg:block">
          <p className="mx-auto max-w-7xl text-sm text-muted">
            {t('name')} &middot; {t('footer')}
          </p>
        </footer>
      </div>

      <nav
        aria-label={t('quickNavigation')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white lg:hidden"
      >
        <ul className="mx-auto flex max-w-lg justify-around px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5">
          {bottomKeys.map((key) => {
            const current = isCurrent(key);
            // The camera is a raised round button in the middle of the bar.
            const camera = key === 'signs';
            return (
              <li key={key}>
                <Link
                  href={navHref[key]}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'target flex min-w-16 flex-col items-center gap-0.5 text-[11px] font-semibold',
                    current ? 'text-blue-700' : 'text-muted',
                  )}
                >
                  <span
                    className={cn(
                      'grid place-items-center rounded-full',
                      camera
                        ? '-mt-7 size-16 border-4 border-white bg-blue-700 text-white shadow-lg'
                        : cn('px-4 py-1', current && 'bg-blue-100'),
                    )}
                  >
                    <Icon name={navIcon[key]} className={camera ? 'size-7' : undefined} />
                  </span>
                  {tShort(key)}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
              onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
              className={cn(
                'target flex min-w-16 flex-col items-center gap-0.5 text-[11px] font-semibold',
                menuOpen ? 'text-blue-700' : 'text-muted',
              )}
            >
              <span
                className={cn(
                  'grid place-items-center rounded-full px-4 py-1',
                  menuOpen && 'bg-blue-100',
                )}
              >
                <Icon name={menuOpen ? 'x' : 'menu'} />
              </span>
              {t('menu')}
            </button>
          </li>
        </ul>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div aria-hidden="true" className="absolute inset-0 bg-blue-950/40" onClick={closeMenu} />
          <div
            id="mobile-nav"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('menu')}
            className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-3xl bg-white px-4 pb-10 pt-3"
          >
            <span aria-hidden="true" className="mx-auto mb-1 block h-1.5 w-12 rounded-full bg-line" />
            <nav aria-label={t('mainNavigation')}>{groupedLinks('light')}</nav>
          </div>
        </div>
      )}
    </div>
  );
}
