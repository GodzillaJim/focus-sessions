/**
 * The page runs the app's own timer engine: the plan, the mountain and every
 * notification below come from the code people download.
 */
import { chartCourse, describeClimb, placeOn } from '@/features/climb/course';
import { buildMountain, locate } from '@/features/climb/mountain';
import {
  initialFocusState,
  transition,
  type FocusEvent,
  type FocusNotification,
  type FocusState,
} from '@/features/timer/engine/focusMachine';
import { DEFAULT_SETTINGS, SessionType } from '@/features/timer/types';
import '@fontsource-variable/national-park';
import climbing from '../build/notifications/climbing-light.png';
import resting from '../build/notifications/resting-light.png';
import summit from '../build/notifications/summit-light.png';
import { camp, scenery, skyColours, sun, walk } from './scene';

const pictures = { climbing, resting, summit };
const $ = <T extends Element = HTMLElement>(id: string) =>
  document.getElementById(id) as unknown as T;
const LENGTHS = [
  [45, '45 min', '45 minutes'],
  [60, '1 hour', 'one hour'],
  [120, '2 hours', 'two hours'],
  [180, '3 hours', 'three hours'],
  [240, '4 hours', 'four hours'],
] as const;
const WORDS = 'no one two three four five six seven eight nine'.split(' ');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MINUTE = 60_000;
const thisMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;
let now = thisMinute();
const clock = (minutes: number) =>
  new Date(now + minutes * MINUTE)
    .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    .replace(/\s/g, '\u00a0');

/** Runs a whole session through the engine and keeps what it says. */
function rehearse(totalMinutes: number) {
  const notices: { at: number; notice: FocusNotification }[] = [];
  let state: FocusState = initialFocusState;
  let id = 0;
  const deps = { newId: () => `page-${id++}` };
  const send = (event: FocusEvent, at: number) => {
    const next = transition(state, event, deps);
    state = next.state;
    for (const e of next.effects)
      if (e.type === 'notify') notices.push({ at, notice: e.notification });
  };
  send({ type: 'START', now, totalMinutes, settings: DEFAULT_SETTINGS }, 0);
  const segments = state.plan!.segments;
  for (let s = 20; state.phase === 'running'; s += 20)
    send({ type: 'TICK', now: now + s * 1000 }, s / 60);
  return { segments, notices };
}

const scene = $<SVGSVGElement>('scene');
const time = $<HTMLInputElement>('time');
scene.innerHTML = '<g id="sun"></g><g id="land"></g><g id="walk"></g>';

let show: (minute: number) => void = () => {};
let frame: () => void = () => {};
let stroll = 0;
let view = { x: 0, width: 1000, height: 600, scale: 1, right: 1000, clear: 500 };
/** The minute at which the climber is nearest to this x on the screen. */
let minuteAt: (screenX: number) => number = () => 0;

function choose(total: number) {
  now = thisMinute();
  const { segments, notices } = rehearse(total);
  const isFocus = (i: number) => segments[i].type === SessionType.FOCUS;
  const course = chartCourse(segments);
  const mountain = buildMountain(course, 20 + total);
  const focus = segments.filter((_, i) => isFocus(i)).length;
  const starts = segments.map((_, i) =>
    segments.slice(0, i).reduce((sum, s) => sum + s.plannedDuration / 60, 0),
  );

  $('plan').textContent =
    `Start now and you’ll finish at ${clock(total)}: ${WORDS[focus]} blocks of focus, ` +
    (segments.length === focus * 2 ? 'with a break after each.' : 'with a break in between.');
  $('from').textContent = clock(0);
  $('to').textContent = clock(total);
  $('bar').innerHTML = segments
    .map((s, i) => `<i class="${isFocus(i) ? '' : 'rest'}" style="flex:${s.plannedDuration}"></i>`)
    .join('');

  $('land').innerHTML = scenery(mountain);
  frame = () => {
    const { width: w, height: h, top } = scene.getBoundingClientRect();
    // Wide: the app's own frame. Narrow: closer in on the mountain
    const left = mountain.legs[0][0][0] - 34;
    const near = w > 900 ? 1000 : Math.max(430, mountain.summit[0] + 96 - left);
    // The flag at the summit stays clear of the words above it
    const words = document.querySelector(w > 900 ? 'h1' : '.ask .button')!.getBoundingClientRect();
    const width = Math.max(near, (w * (mountain.summit[1] + 72)) / (h - (words.bottom - top)));
    let x = w > 900 ? (1000 - width) / 2 : left - (width - near) / 2;
    const height = (width * h) / w;
    // In a short window the climb starts beside the button, not behind it
    const button = document.querySelector('.ask .button')!.getBoundingClientRect();
    const [footX, footY] = mountain.legs[0][0];
    if (((h + top - button.bottom) * width) / w < footY + 44)
      x = Math.min(x, footX - ((button.right + 32) * width) / w);
    const h1 = document.querySelector('h1')!.getBoundingClientRect();
    view = {
      x,
      width,
      height,
      scale: w / width,
      right: w > 900 ? x + width : x + width + 40,
      clear: height - ((h1.bottom - top) * width) / w,
    };
    scene.setAttribute('viewBox', `${x} ${-height} ${width} ${height}`);
  };
  frame();

  const whereAt = (minute: number) => {
    const done = minute >= total;
    const i = done ? segments.length - 1 : starts.findLastIndex((s) => s <= minute);
    const length = segments[i].plannedDuration / 60;
    return {
      done,
      i,
      length,
      place: placeOn(course, segments, i, (minute - starts[i]) / length, done),
    };
  };
  const path = Array.from(
    { length: total * 2 + 1 },
    (_, i) => locate(mountain, whereAt(i / 2).place).point[0],
  );
  minuteAt = (screenX) => {
    const x = view.x + screenX / view.scale;
    let best = 0;
    path.forEach((p, i) => {
      if (Math.abs(p - x) < Math.abs(path[best] - x)) best = i;
    });
    return best / 2;
  };

  show = (minute) => {
    const { done, i, length, place } = whereAt(minute);
    const sky = skyColours(place.height);
    scene.style.background = `linear-gradient(${sky.top} 8%, ${sky.foot} 82%)`;
    $('sun').innerHTML = sun(place.height, view.right, view.clear);
    $('walk').innerHTML = walk(course, mountain, place);
    const left = Math.ceil(starts[i] + length - minute);
    const what = done ? 'Done' : `${isFocus(i) ? 'Focus' : 'Break'}, ${left} min left`;
    const at = clock(Math.floor(minute));
    $('where').textContent = `${at}: ${what}`;
    time.setAttribute('aria-valuetext', `${at}, ${what}`);
    scene.setAttribute('aria-label', describeClimb(course, place));
    const [px, py] = locate(mountain, place).point;
    $('handle').style.transform =
      `translate(${(px - view.x) * view.scale}px, ${(view.height - py) * view.scale}px)`;
  };

  time.max = String(total);
  const to = Math.round(total * 0.62);
  cancelAnimationFrame(stroll);
  const set = (minute: number) => {
    time.value = String(minute);
    show(minute);
  };
  if (still) set(to);
  else {
    set(0);
    const began = performance.now();
    const step = (t: number) => {
      const u = Math.min(1, Math.max(0, (t - began) / 2200));
      set(to * (1 - (1 - u) ** 4));
      if (u < 1) stroll = requestAnimationFrame(step);
    };
    stroll = requestAnimationFrame(step);
  }

  // Everything it says, at the minute it says it
  const many = WORDS[notices.length] ?? String(notices.length);
  const label = LENGTHS.find(([m]) => m === total)![2];
  $('count').textContent = `${many[0].toUpperCase()}${many.slice(1)} notifications in ${label}`;
  $('notices').style.setProperty('--total', String(total));
  $('notices').style.setProperty('--min', `${Math.min(9, Math.max(6, 1000 / total))}px`);
  $('notices').innerHTML =
    segments
      .map(
        (s, i) =>
          `<li aria-hidden="true" class="line ${isFocus(i) ? '' : 'rest'}" style="top:calc(${starts[i]}*var(--min) + 1px);height:calc(${s.plannedDuration / 60}*var(--min) - 3px)"></li>`,
      )
      .join('') +
    notices
      .map(({ at, notice }, i) => {
        const gap = i ? 12 + (at - notices[i - 1].at) * 2 : 0;
        return `<li class="note ${notice.picture === 'resting' ? 'right' : 'left'}" style="--at:${at};--gap:${gap}px"><time>${clock(at)}</time><div class="toast"><img src="${pictures[notice.picture]}" alt="" width="48" height="48"><div><b>${notice.title}</b>${notice.body}</div></div></li>`;
      })
      .join('');
}

$('lengths').innerHTML = LENGTHS.map(
  ([m, label]) =>
    `<label><input type="radio" name="length" value="${m}" ${m === 120 ? 'checked' : ''}>${label}</label>`,
).join('');
$('lengths').addEventListener('change', (e) =>
  choose(Number((e.target as HTMLInputElement).value)),
);
time.addEventListener('input', () => {
  cancelAnimationFrame(stroll);
  show(Number(time.value));
});

// Dragging the climber moves the slider
const handle = $('handle');
handle.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  cancelAnimationFrame(stroll);
  handle.setPointerCapture(e.pointerId);
});
handle.addEventListener('pointermove', (e) => {
  if (!handle.hasPointerCapture(e.pointerId)) return;
  time.value = String(minuteAt(e.clientX - scene.getBoundingClientRect().left));
  show(Number(time.value));
});

const night = $<SVGSVGElement>('camp');
night.setAttribute('viewBox', '0 -330 1000 330');
night.setAttribute('preserveAspectRatio', 'xMidYMax slice');
night.innerHTML = camp(buildMountain(chartCourse(rehearse(120).segments), 5));

choose(120);
new ResizeObserver(() => {
  frame();
  show(Number(time.value));
}).observe(scene);
