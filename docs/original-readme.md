# Avia

Accessibility assistance system for the **BINUS Syahdan** building (Lantai Dasar, 1, 2, 3).

Avia lets people with disabilities request help at the point where they are stuck, routes each request to the nearest available security guard (satpam) with timed escalation, and gives the building manager the data needed to fix the building itself.

One responsive codebase serves every audience: a desktop website for the building manager and an installable mobile web app (PWA) for users and guards.

> **Status: Task 1 of 12 complete** — foundation and accessible design system. The routes are layout shells; the help request flow, storage, authentication and guard assignment arrive in later tasks.

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 15.1.6 (App Router) + TypeScript |
| UI | Tailwind CSS 3.4 with the Avia token set |
| Localisation | next-intl 3.26 — Indonesian (default) and English |
| PWA | Web app manifest + hand-written service worker |
| Unit tests | Vitest 2.1 |
| Browser tests | Playwright + axe-core, desktop and Pixel 7 viewports |
| Storage | JSON files behind a `StorageAdapter` (Task 2) |
| Hosting | Vercel |

React 19.0.0 is used, matching Next.js 15.

## Running locally

```bash
npm install
npm run dev        # http://localhost:3000 -> redirects to /id
```

### Windows note

If PowerShell reports *"npm.ps1 cannot be loaded because running scripts is disabled"*, either use the cmd shims (`npm.cmd`, `npx.cmd`) or allow local scripts once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (next/core-web-vitals + next/typescript) |
| `npm run test` | Vitest, including the WCAG contrast assertions |
| `npm run test:e2e` | Playwright: accessibility + keyboard behaviour |
| `npm run test:a11y` | Just the axe accessibility suite |
| `npm run icons` | Regenerate the PWA icon set |
| `npm run lighthouse` | Lighthouse CI accessibility and PWA budget |

## Design tokens

Blue and white, with non-blue alert colours because SOS must never be blue.

| Token | Hex | Use |
|---|---|---|
| `blue-900` | `#062B5B` | Headings and body text |
| `blue-700` | `#0B4FA8` | Primary buttons, active navigation, theme colour |
| `blue-500` | `#1A73E8` | Focus rings, icons, large text |
| `blue-50` | `#EEF4FF` | Card and surface backgrounds |
| `border` | `#5A7CA8` | Control borders (needs 3:1 non-text contrast) |
| `danger` | `#B3261E` | SOS, out of service |
| `warning` | `#8A5300` | Degraded facility |
| `success` | `#1B5E20` | Completed, operational |

`src/lib/tokens.ts` is the source of truth. `src/lib/contrast.test.ts` computes the WCAG 2.2 contrast ratio for every pair the UI actually renders and fails the build if one drops below its threshold, so these values are verified rather than assumed.

Measured ratios:

| Pair | Measured | Required |
|---|---|---|
| blue-900 on white | 13.95:1 | 4.5:1 |
| blue-900 on blue-50 | 12.64:1 | 4.5:1 |
| white on success | 7.86:1 | 4.5:1 |
| white on blue-700 | 7.78:1 | 4.5:1 |
| white on danger | 6.53:1 | 4.5:1 |
| white on warning | 6.32:1 | 4.5:1 |
| blue-500 on white | 4.50:1 | 3:1 |
| blue-500 on blue-50 | 4.08:1 | 3:1 |
| border on white | 4.30:1 | 3:1 |
| border on blue-50 | 3.89:1 | 3:1 |

Two deliberate decisions behind those numbers:

- **`blue-500` is reserved for focus rings, icons and large text.** It measures 4.50:1 against white, which clears the 3:1 non-text threshold comfortably but sits exactly on the body-text boundary, so it is not used for small text.
- **The `blue-50` card surface is never asserted against white.** At roughly 1.1:1 it cannot carry meaning on its own, so every card also has a border and a heading. A `border` token was added specifically to satisfy WCAG 1.4.11.

No hex value from the approved plan needed adjusting.

## Accessibility baseline

Enforced from the first commit, with `npm run test:e2e` failing CI on any axe violation.

| WCAG 2.2 | How it is met |
|---|---|
| 1.4.1 Use of Colour | `StatusBadge` always renders an icon and a text label, never colour alone |
| 1.4.3 Contrast (Minimum) | Asserted in `contrast.test.ts` |
| 1.4.4 Resize Text | No `maximum-scale` lock; no fixed heights on text containers |
| 1.4.11 Non-text Contrast | `border` token at 4.30:1 on white |
| 2.1.1 Keyboard | All controls reachable; drawer traps Tab and restores focus |
| 2.3.3 Animation from Interactions | `prefers-reduced-motion` honoured globally |
| 2.4.1 Bypass Blocks | Skip link is the first tab stop |
| 2.4.7 Focus Visible | 3px blue-500 ring, 2px offset, on every interactive element |
| 2.5.8 Target Size | 44x44 px minimum; 48x48 px for help and SOS |
| 3.1.1 Language of Page | `<html lang>` follows the active locale |
| 4.1.3 Status Messages | `LiveRegion` component with polite/assertive urgency |

Automated checks catch perhaps a third of real accessibility problems, so Task 12 adds manual TalkBack (Android Chrome) and NVDA (Windows) passes plus a usability session with users with disabilities.

## Project structure

```
Disability/
  messages/            id.json, en.json
  public/
    icons/             generated PNG icon set
    manifest.webmanifest
    sw.js              service worker
  scripts/
    generate-icons.mjs dependency-free PNG generator
  src/
    app/[locale]/      layout + home, guard, admin, design-system, offline
    components/        app-shell, locale-switcher, ui/
    i18n/              routing + request config
    lib/               tokens, contrast, cn
    middleware.ts      locale negotiation
  tests/
    a11y/axe.spec.ts   accessibility gate
    keyboard.spec.ts   keyboard, focus, locale, target size
```

## Routes

| Route | Audience | State |
|---|---|---|
| `/id`, `/en` | Person with a disability | Shell with inert 48px help and SOS buttons |
| `/id/guard` | Security guard (satpam) | Queue shell |
| `/id/admin` | Building manager | Dashboard shell with a placeholder table |
| `/id/design-system` | Developers | Living token and component documentation |
| `/id/offline` | — | Service worker fallback |

## Deferred to later tasks

Storage adapter and JSON schemas, authentication and the six roles, consent and audit logging (Task 2) · zone registry, floor plans and QR/NFC points (Task 3) · location resolver and the help request flow (Task 4) · QR no-app request page (Task 5) · guard queue and live status (Task 6) · assignment, escalation and notification fanout (Task 7) · control-room console (Task 8) · SOS (Task 9) · dashboard analytics (Task 10) · demo seeder (Task 11) · Vercel deployment and the accessibility review (Task 12).

The shadcn/ui component library is configured per task but currently only the primitives the shell needs (`button`, `card`, `status-badge`, `live-region`) are implemented; the remaining Radix-backed components are added as the tasks that need them arrive, to avoid unused code.
# avisa
# avisa
