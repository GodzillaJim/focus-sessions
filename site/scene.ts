/**
 * The app's climb, drawn for the page: the same course and mountain
 * (src/features/climb), in the colours of a stronger sunset. Returns SVG text.
 */
import { isCampReached, type Course, type Place } from '@/features/climb/course';
import {
  BEYOND,
  FRAME,
  locate,
  seededRandom,
  type Mountain,
  type Point,
} from '@/features/climb/mountain';
import { mixHex } from '@/features/climb/sky';

const INK = '#2a161e';
const PACK = '#b8462a';
const SAGE = '#8fb596';

const SKY = [
  { at: 0, top: '#f9e4c4', foot: '#f6c893' },
  { at: 0.45, top: '#f8d4a6', foot: '#f2a56e' },
  { at: 0.8, top: '#f3b581', foot: '#e57c4e' },
  { at: 1, top: '#eca073', foot: '#d75a3c' },
];

const n = (v: number) => v.toFixed(1);
const pts = (p: readonly Point[]) => p.map(([x, y]) => `${n(x)},${n(-y)}`).join(' ');
const poly = (p: readonly Point[], fill: string, rest = '') =>
  `<polygon points="${pts(p)}" fill="${fill}" ${rest}/>`;
const fade = (id: string, from: string, to: string, top: number, foot = 0) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(-top)}" y2="${n(-foot)}"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

export function skyColours(height: number) {
  const i = Math.max(
    1,
    SKY.findIndex((s) => s.at >= height),
  );
  const [a, b] = [SKY[i - 1], SKY[i]];
  const u = (height - a.at) / (b.at - a.at);
  return { top: mixHex(a.top, b.top, u), foot: mixHex(a.foot, b.foot, u) };
}

/** What stays put for one session: everything but the sky, the route and the climber. */
export function scenery(m: Mountain): string {
  const pines = m.pines
    .map(
      ({ x, y, height: h }) =>
        `M${n(x - h * 0.27)} ${n(-y)}L${n(x)} ${n(-y - h)}L${n(x + h * 0.27)} ${n(-y)}Z`,
    )
    .join('');
  return `<defs>
    ${fade('far', '#de8f6b', '#eeb084', 160, 30)}${fade('near', '#ad5c4b', '#cd8464', 112)}
    ${fade('rock', '#8a4740', '#54293a', m.summit[1])}
    <clipPath id="body"><polygon points="${pts(m.body)}"/></clipPath>
    <clipPath id="lee"><polygon points="${pts(m.lee)}"/></clipPath></defs>
    ${poly(m.ranges[0], 'url(#far)')}${poly(m.ranges[1], 'url(#near)')}${poly(m.body, 'url(#rock)')}
    <g clip-path="url(#body)">
    ${m.snow ? poly(m.snow, '#fdebd6') + poly(m.snow, '#d49a8b', 'clip-path="url(#lee)"') : ''}
    <g opacity=".3">${m.hollows.map((h) => poly(h, '#2a101e', 'opacity=".55"')).join('')}${poly(m.lee, '#2a101e')}</g></g>
    ${poly(m.hill, INK)}<path fill="${INK}" d="${pines}"/>`;
}

const line = (d: string, width: number) => `<path d="${d}" stroke-width="${width}"/>`;

/** The climber, feet at 0,0 and 24 units tall: the poses of src/components/timer/Climber.tsx. */
export function climber(pose: 'climbing' | 'sitting' | 'summit', stride = 0, slope = 0, ink = INK) {
  const open = `<g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">`;
  const head = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="3.1" fill="${ink}" stroke="none"/>`;
  const pack = (rest: string) => `<rect ${rest} width="5.6" rx="2" fill="${PACK}" stroke="none"/>`;
  if (pose === 'sitting')
    return `${open}${line('M0-3L-.8-11', 4.4)}${line('M0-2.6L5.6-6.4L8-.8', 2.6)}${line('M0-10L5-6.6', 1.8)}${head(0.2, -15.8)}${pack('x="-10" y="-8" height="8"')}</g>`;
  if (pose === 'summit')
    return `${open}${line('M0-10L-2.8 0M0-10L2.8 0', 2.6)}${line('M0-10V-18.4', 4.4)}${line('M0-17.4L4.6-19.5L8.2-21.5', 1.8)}${head(0, -23.2)}${line('M8.6 0V-43', 1.7)}<path d="M9.2-43C14-46 18-40 25-42.5L22.5-37.5L25-31.5C18-29 14-35 9.2-32Z" fill="${PACK}" stroke="none"/></g>`;
  const s = Math.sin(stride) * 3;
  const step = Math.min(5, slope * 4);
  return `${open}${line(`M0-10L${n(-2.2 - s * 0.3)} -5L${n(-4.4 - s * 0.6)} 0`, 2.6)}${line(`M0-10L${n(4.2 + s * 0.2)} ${n(-6.6 - step * 0.5)}L${n(4.6 + s * 0.6)} ${n(-step)}`, 2.6)}${line('M0-10L2.6-18', 4.4)}${pack('x="-5.4" y="-19.5" height="9.4" transform="rotate(17 -2 -15)"')}${line(`M2.6-17L7-13.5M7.4-15.5L${n(9.6 + s * 0.5)} ${n(-Math.min(7, slope * 8))}`, 1.8)}${head(4.2, -22.6)}</g>`;
}

const tent = (x: number, y: number, size: number, reached: boolean, door = INK) =>
  `<g transform="translate(${n(x)} ${n(1 - y)}) scale(${size.toFixed(2)})"><path d="M-7.5 0L0-10.5L7.5 0Z" fill="${reached ? SAGE : '#f6c893'}" stroke="${INK}" stroke-width="1"/>${reached ? `<path d="M-2.2 0L0-6.5L2.2 0Z" fill="${door}"/>` : ''}</g>`;

/** `right` is the edge of what is in view, `top` the foot of the headline it stays under. */
export const sun = (height: number, right: number, top: number) => {
  const high = Math.min(470, top - 60);
  const y = high + (Math.min(high, 190) - high) * height ** 1.15;
  return `<circle cx="${n(right - 190 + 70 * height)}" cy="${n(-y)}" r="46" fill="${mixHex('#fff3d6', '#ffd9a0', height)}"/>`;
};

/** What moves: the route so far, the camps and the climber. */
export function walk(course: Course, m: Mountain, place: Place): string {
  const { point, slope, behind, ahead } = locate(m, place);
  const size = Math.min(1.25, (FRAME * 0.7) / (m.camps.length + 1) / 24);
  const atCamp = place.resting && !place.summit && m.camps[place.leg] != null;
  const route = (p: readonly Point[], rest: string) =>
    p.length > 1
      ? `<polyline points="${pts(p)}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${rest}/>`
      : '';
  const tents = m.camps.map((c, i) =>
    c && course.legs[i].camp
      ? tent(
          c[0] + m.campWidth * 0.62,
          c[1],
          atCamp && i === place.leg ? 1.6 : size,
          isCampReached(i, place),
        )
      : '',
  );
  const pose = place.summit ? 'summit' : place.resting ? 'sitting' : 'climbing';
  return `${route(ahead, `stroke="${INK}" stroke-width="2.2" stroke-dasharray=".1 6"`)}${route(behind, 'stroke="#ffe9c9" stroke-width="3.4"')}${tents.join('')}
    <g transform="translate(${n(point[0] - (atCamp ? 6 : 0))} ${n(-point[1] - 1.5)}) scale(1.5)">${climber(pose, point[0] * 0.55, slope)}</g>`;
}

/** The camp at night, above the download. */
export function camp(m: Mountain): string {
  const random = seededRandom(11);
  const stars = Array.from({ length: 150 }, () => {
    const [x, y] = [-BEYOND + random() * (FRAME + 2 * BEYOND), -70 - random() * 330];
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.6 + random())}" opacity="${n(0.25 + random() * 0.6)}"/>`;
  }).join('');
  return `<g fill="#f0e4d8">${stars}</g><circle cx="335" cy="-238" r="17" fill="#f0e2cb"/>
    ${poly(m.ranges[0], '#3a2d3b')}${poly(m.ranges[1], '#271d29')}
    <path d="M-1100 0V-38C-600-30-100-52 320-44S900-26 1300-36S1900-40 2100-34V0Z" fill="#100c12"/>
    <path d="M637-41L676-96L715-41Z" fill="${SAGE}"/><path d="M665-41L676-75L687-41Z" fill="#ffd9a0"/>
    <g transform="translate(598 -43) scale(2.3)">${climber('sitting', 0, 0, '#f0e4d8')}</g>`;
}
