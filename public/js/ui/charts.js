import { addDays, daysBetween, formatDay } from '../rules/dates.js';
import { h } from './dom.js';
import { empty, percent } from './parts.js';

const letter = (day) => formatDay(day, { weekday: 'narrow' });
// bars: [label, value, text above]. Bars that reach the goal are darker.
export function barChart(bars, goal = 0) {
  const top = Math.max(goal, ...bars.map(([, v]) => v || 0), 1);
  return h('div.bars', bars.map(([label, v, text]) => h('div', v ? text ?? v : '', h('i', { class: goal && v >= goal && 'full', style: { '--p': percent((v || 0) / top) } }), h('span', label))));
}
export const weekBars = (end, get, goal, text = String) => barChart(Array.from({ length: 7 }, (_, i) => { const day = addDays(end, i - 6), v = get(day) || 0; return [letter(day), v, text(v)]; }), goal);

// points: [day, value], oldest first.
export function lineChart(points, { goal, unit = '' } = {}) {
  if (points.length < 2) return empty('The line starts after two entries.');
  const values = points.map(([, v]) => v), low = Math.min(...values, goal ?? Infinity) - 1, high = Math.max(...values, goal ?? -Infinity) + 1, first = points[0][0], last = points.at(-1)[0], span = Math.max(1, daysBetween(first, last));
  const x = (day) => (3 + daysBetween(first, day) / span * 94).toFixed(1), y = (v) => (5 + (high - v) / (high - low) * 90).toFixed(1), line = points.map(([day, v]) => `${x(day)} ${y(v)}`).join('L');
  return h('figure.line', h('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', role: 'img', 'aria-label': `From ${values[0]}${unit} to ${values.at(-1)}${unit}` }, goal !== undefined && h('path.goal', { d: `M0 ${y(goal)}H100` }), h('path.under', { d: `M${line}L${x(last)} 100L3 100z` }), h('path.value', { d: `M${line}` })),
    h('figcaption', h('span', `${formatDay(first)}: ${values[0]}${unit}`), h('span', `${formatDay(last)}: ${values.at(-1)}${unit}`)));
}
