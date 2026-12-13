'use client';

import * as React from 'react';
import type { Decor, Zone } from '@/lib/zones';

/**
 * Blueprint-style floor plan.
 *
 * Every room sits at its position on the official BINUS Syahdan plan (940x700
 * space) and is drawn with the plan's grey double walls, cyan motorcycle-park
 * frames, pink plaza and green assembly points.
 *
 * Interactive rooms are focusable SVG groups with role="button". The accessible
 * name starts with the text printed in the room (WCAG 2.5.3 Label in Name).
 * Badges, the route and markers live in a separate aria-hidden layer so they
 * do not leak into room names.
 */
type PlanZone = Pick<
  Zone,
  'id' | 'code' | 'label' | 'type' | 'x' | 'y' | 'w' | 'h' | 'icon' | 'variant' | 'vertical'
>;

export interface FloorPlanProps {
  zones: PlanZone[];
  decor: Decor[];
  /** Accessible name of the plan, e.g. "Denah Lantai 1". */
  label: string;
  /** Accessible name of the scroll container. */
  scrollLabel: string;
  typeLabels: Record<string, string>;
  selectedId?: string | null;
  onSelect?: (zoneId: string) => void;
  highlightIds?: string[];
  blockedIds?: string[];
  /** Lines to walk on this floor. */
  routes?: Array<Array<[number, number]>>;
  /** Start and destination, lettered so they do not rely on colour. */
  markers?: Array<{ at: [number, number]; letter: string; color: string }>;
  /** The part of the plan to show; the whole plan by default. */
  viewBox?: string;
  /** Width relative to the container; above 1 the plan scrolls. */
  zoom?: number;
}

const WALL = '#9CA3AF';
const WALL_INNER = '#E5E7EB';
const TEXT = '#1E293B';

function fillFor(zone: PlanZone): { fill: string; stroke: string; width: number; text: string } {
  if (zone.variant === 'motor') return { fill: '#ECFEFF', stroke: '#22D3EE', width: 4, text: TEXT };
  if (zone.variant === 'area') return { fill: '#FFFFFF', stroke: '#CBD5E1', width: 1.5, text: TEXT };
  if (zone.variant === 'plaza') return { fill: '#FBCFE8', stroke: '#DB2777', width: 2, text: TEXT };
  if (zone.variant === 'landscape') return { fill: '#F0FDF4', stroke: WALL, width: 5, text: TEXT };

  switch (zone.type) {
    // Pale fills tell kinds of room apart at a glance; the text stays dark.
    case 'classroom':
      return { fill: '#EFF6FF', stroke: WALL, width: 4, text: TEXT };
    case 'lab':
      return { fill: '#F5F3FF', stroke: WALL, width: 4, text: TEXT };
    case 'office':
      return { fill: '#FFF7ED', stroke: WALL, width: 4, text: TEXT };
    case 'clinic':
      return { fill: '#F0FDF4', stroke: WALL, width: 4, text: TEXT };
    case 'support':
      return { fill: '#F1F5F9', stroke: WALL, width: 4, text: TEXT };
    case 'assembly_point':
      return { fill: '#15803D', stroke: '#166534', width: 2, text: '#FFFFFF' };
    case 'guard_post':
      return { fill: '#FEF3C7', stroke: '#D97706', width: 3, text: '#78350F' };
    case 'lift_lobby':
      return { fill: '#0B1F4B', stroke: '#0B1F4B', width: 2, text: '#FFFFFF' };
    case 'stairs':
      return { fill: '#FFFFFF', stroke: '#0F172A', width: 2, text: TEXT };
    case 'toilet':
      return { fill: '#0B1F4B', stroke: '#0B1F4B', width: 2, text: '#FFFFFF' };
    default:
      return { fill: '#FFFFFF', stroke: WALL, width: 5, text: TEXT };
  }
}

function fontSizeFor(zone: PlanZone, lines: string[]): number {
  const longest = Math.max(...lines.map((line) => line.length), 1);
  const span = zone.vertical ? zone.h : zone.w;
  const across = zone.vertical ? zone.w : zone.h;
  const byWidth = (span - 6) / (longest * 0.62);
  const byHeight = (across - 4) / (lines.length * 1.2);
  return Math.max(6, Math.min(15, byWidth, byHeight));
}

function ZoneLabel({ zone, color }: { zone: PlanZone; color: string }) {
  if (!zone.label) return null;
  const lines = zone.vertical ? [zone.label.replace(/\n/g, ' ')] : zone.label.split('\n');
  // Short motorcycle parks keep 34px on the left for the P badge.
  const badgeInset = zone.variant === 'motor' && zone.h < 80 ? 34 : 0;
  const size = fontSizeFor({ ...zone, w: zone.w - badgeInset * 2 }, lines);
  const cx = zone.x + badgeInset + (zone.w - badgeInset) / 2;
  const cy = zone.y + zone.h / 2;
  const lineHeight = size * 1.15;
  const firstY = cy - ((lines.length - 1) * lineHeight) / 2 + size * 0.35;

  return (
    <text
      x={cx}
      y={firstY}
      textAnchor="middle"
      fill={color}
      fontSize={size}
      fontWeight={600}
      letterSpacing={zone.vertical ? 2 : 0}
      transform={zone.vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
      className="pointer-events-none select-none"
    >
      {/* The trailing space keeps the lines apart in the element's text
          ("M1A Lab Sisfo", not "M1ALab Sisfo"), which is what accessibility
          tools compare against the accessible name (WCAG 2.5.3). */}
      {lines.map((line, index) => (
        <tspan key={index} x={cx} dy={index === 0 ? 0 : lineHeight}>
          {index < lines.length - 1 ? `${line} ` : line}
        </tspan>
      ))}
    </text>
  );
}

function ZoneIcon({ zone, color }: { zone: PlanZone; color: string }) {
  if (!zone.icon) return null;
  const size = Math.min(zone.w, zone.h) * 0.62;
  const x = zone.x + (zone.w - size) / 2;
  const y = zone.y + (zone.h - size) / 2;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${size / 24})`}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="pointer-events-none"
    >
      {zone.icon === 'lift' ? (
        <>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 9.5l3-3 3 3M9 14.5l3 3 3-3" />
        </>
      ) : (
        <>
          <circle cx="9" cy="5" r="1.6" />
          <path d="M3 21h4v-4h4v-4h4V9h4M8.5 8v4l-2 3M8.5 12l2 2" />
        </>
      )}
    </g>
  );
}

export function FloorPlan({
  zones,
  decor,
  label,
  scrollLabel,
  typeLabels,
  selectedId,
  onSelect,
  highlightIds = [],
  blockedIds = [],
  routes = [],
  markers = [],
  viewBox = '0 0 940 700',
  zoom = 1,
}: FloorPlanProps) {
  const interactive = typeof onSelect === 'function';

  return (
    <div
      role="region"
      aria-label={scrollLabel}
      tabIndex={0}
      className="max-h-[75dvh] overflow-auto rounded-2xl border border-line bg-white"
    >
      <svg
        viewBox={viewBox}
        role={interactive ? 'group' : 'img'}
        aria-label={label}
        className="block h-auto"
        style={{ width: `${zoom * 100}%` }}
      >
        {/* Background and decoration from the blueprint, never interactive. */}
        <g aria-hidden="true" className="pointer-events-none">
          <rect x="2" y="2" width="936" height="696" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          {decor.map((item, index) => {
            if (item.kind === 'steps') {
              const rows = 3;
              return (
                <g key={index} stroke={WALL} strokeWidth="4">
                  {Array.from({ length: rows }, (_, row) => {
                    const y = item.y + (row * (item.h ?? 18)) / (rows - 1);
                    const inset = row * 8;
                    return <line key={row} x1={item.x + inset} x2={item.x + (item.w ?? 100) - inset} y1={y} y2={y} />;
                  })}
                </g>
              );
            }
            if (item.kind === 'box') {
              const assembly = item.tone === 'assembly';
              return (
                <g key={index}>
                  <rect
                    x={item.x}
                    y={item.y}
                    width={item.w}
                    height={item.h}
                    rx="2"
                    fill={assembly ? '#15803D' : '#FBCFE8'}
                    stroke={assembly ? '#166534' : '#DB2777'}
                    strokeWidth="1.5"
                  />
                  <text
                    x={item.x + (item.w ?? 0) / 2}
                    y={item.y + (item.h ?? 0) / 2 + 4}
                    textAnchor="middle"
                    fontSize={assembly ? 9 : 13}
                    fontWeight={600}
                    fill={assembly ? '#FFFFFF' : TEXT}
                  >
                    {item.text}
                  </text>
                </g>
              );
            }
            const lines = (item.text ?? '').split('\n');
            return (
              <text key={index} x={item.x} y={item.y} textAnchor="middle" fontSize="18" fontWeight={600} fill="#334155">
                {lines.map((line, row) => (
                  <tspan key={row} x={item.x} dy={row === 0 ? 0 : 22}>
                    {line}
                  </tspan>
                ))}
              </text>
            );
          })}
        </g>

        {/* Rooms. */}
        <g>
          {zones.map((zone) => {
            const style = fillFor(zone);
            const selected = zone.id === selectedId;
            const highlighted = highlightIds.includes(zone.id);
            const plain = style.stroke === WALL && zone.variant !== 'landscape';
            const fill = selected || highlighted ? '#DBEAFE' : style.fill;
            const stroke = selected ? '#1D4ED8' : highlighted ? '#2563EB' : style.stroke;
            const width = selected || highlighted ? 6 : style.width;
            const textColor = selected || highlighted ? '#1E3A8A' : style.text;
            const visibleText = zone.label.replace(/\n/g, ' ');
            const name = [visibleText || zone.code, typeLabels[zone.type]].filter(Boolean).join(', ');

            const shapes = (
              <>
                <rect
                  className="zone-shape"
                  x={zone.x}
                  y={zone.y}
                  width={zone.w}
                  height={zone.h}
                  rx={zone.type === 'lift_lobby' || zone.type === 'toilet' ? 6 : 2}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={width}
                  strokeDasharray={zone.variant === 'area' ? '6 5' : undefined}
                />
                {style.stroke === WALL && !selected && !highlighted && (
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx={2}
                    fill="none"
                    stroke={WALL_INNER}
                    strokeWidth={1.5}
                    className="pointer-events-none"
                  />
                )}
                <ZoneIcon zone={zone} color={selected || highlighted ? '#1E3A8A' : style.text} />
                <ZoneLabel zone={zone} color={textColor} />
              </>
            );

            if (!interactive) return <g key={zone.id}>{shapes}</g>;

            return (
              <g
                key={zone.id}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={name}
                data-hover={plain && !selected ? 'true' : 'false'}
                onClick={() => onSelect(zone.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(zone.id);
                  }
                }}
                className="plan-zone cursor-pointer"
              >
                {shapes}
              </g>
            );
          })}
        </g>

        {/* Overlays: parking badges, out-of-service marks, route, position. */}
        <g aria-hidden="true" className="pointer-events-none">
          {zones
            .filter((zone) => zone.type === 'parking' && zone.variant !== 'area')
            .map((zone) => {
              // Tall parks get the badge top-centre, as on the blueprint.
              // Short ones get it at the left edge so it never covers the label.
              const tall = zone.h >= 80;
              const bx = tall ? zone.x + zone.w / 2 - 11 : zone.x + 6;
              const by = tall ? zone.y + 8 : zone.y + zone.h / 2 - 11;
              return (
                <g key={`p-${zone.id}`}>
                  <rect x={bx} y={by} width="22" height="22" rx="3" fill="#1D4ED8" />
                  <text x={bx + 11} y={by + 17} textAnchor="middle" fontSize="15" fontWeight={800} fill="#FFFFFF">
                    P
                  </text>
                </g>
              );
            })}

          {zones
            .filter((zone) => blockedIds.includes(zone.id))
            .map((zone) => {
              const cx = zone.x + zone.w / 2;
              const cy = zone.y + zone.h / 2;
              const r = Math.min(zone.w, zone.h) * 0.32;
              return (
                <g key={`x-${zone.id}`} stroke="#DC2626" strokeWidth="5" strokeLinecap="round">
                  <rect x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx="6" fill="#FEF2F2" fillOpacity="0.85" strokeWidth="3" />
                  <path d={`M${cx - r} ${cy - r} L${cx + r} ${cy + r} M${cx + r} ${cy - r} L${cx - r} ${cy + r}`} />
                </g>
              );
            })}

          {routes.map((route, index) => {
            const points = route.map(([x, y]) => `${x},${y}`).join(' ');
            return (
              <g key={`route-${index}`} data-testid="route-line" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <polyline points={points} stroke="#FFFFFF" strokeWidth="11" />
                <polyline points={points} stroke="#1D4ED8" strokeWidth="7" />
                <polyline points={points} stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 10" />
              </g>
            );
          })}

          {markers.map((marker) => (
            <g key={marker.letter} transform={`translate(${marker.at[0]} ${marker.at[1]})`}>
              <circle r="13" fill={marker.color} stroke="#FFFFFF" strokeWidth="3" />
              <text y="5" textAnchor="middle" fontSize="14" fontWeight={800} fill="#FFFFFF">
                {marker.letter}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
