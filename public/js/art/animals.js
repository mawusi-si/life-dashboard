import { h } from '../ui/dom.js';

const INK = '#4A2545';
const el = (tag, props) => h(tag, props);
const oval = (cx, cy, rx, ry, fill, more) => el('ellipse', { cx, cy, rx, ry, fill, ...more });
const line = (d, more) => el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...more });
const shape = (d, fill, more) => el('path', { d, fill, ...more });

// One set of feelings shared by every animal. x and y are the middle of the face, wide is the gap between the eyes.
function face(mood, x, y, wide = 11, mouthY = 12) {
  const L = x - wide, R = x + wide, m = y + mouthY;
  const open = (ex, r = 3.6) => [oval(ex, y, r, r + 0.8, INK), oval(ex + 1.200, y - 1.600, 1.300, 1.300, '#fff')];
  const arc = (ex, up) => line(`M${ex - 4} ${y + (up ? 1.5 : -0.5)}q4 ${up ? -5 : 4.5} 8 0`);
  const smile = (w, deep) => line(`M${x - w} ${m}q${w} ${deep} ${w * 2} 0`);
  const cheeks = (colour = '#FF9DB4') => [oval(L - 5, y + 7, 4, 2.800, colour, { opacity: 0.6 }), oval(R + 5, y + 7, 4, 2.800, colour, { opacity: 0.6 })];
  const looks = {
    joyful: [arc(L, true), arc(R, true), shape(`M${x - 6} ${m - 1}h12q-1 8-6 8t-6-8z`, '#B8325A'), cheeks()],
    grateful: [arc(L, true), arc(R, true), smile(5, 5), cheeks(), shape(`M${x + 22} ${y - 16}c-6-4-8-9-4-11 2-1 4 0 4 3 0-3 2-4 4-3 4 2 2 7-4 11z`, '#F0608A')],
    calm: [arc(L, false), arc(R, false), smile(4, 3.5), cheeks()],
    okay: [h('g.blink', open(L), open(R)), smile(4, 3.5), cheeks()],
    tired: [arc(L, false), arc(R, false), oval(x, m + 2, 2.600, 3.200, '#B8325A'), line(`M${x + 20} ${y - 18}h6l-6 7h6`, { 'stroke-width': 2 })],
    sad: [open(L, 3.2), open(R, 3.2), line(`M${L - 4} ${y - 6}l6-2.500M${R + 4} ${y - 6}l-6-2.500`, { 'stroke-width': 2 }), smile(4, -4), shape(`M${L - 2} ${y + 6}q-3 5 0 6.500 3-1.500 0-6.500z`, '#7CC1F7')],
    stressed: [open(L, 2.8), open(R, 2.8), line(`M${L - 4} ${y - 8}l7 2.500M${R + 4} ${y - 8}l-7 2.500`, { 'stroke-width': 2.2 }), line(`M${x - 6} ${m + 1}q2-4 4 0t4 0 4 0`, { 'stroke-width': 2.2 })],
    unwell: [line(`M${L - 3} ${y - 3}l6 6M${L + 3} ${y - 3}l-6 6M${R - 3} ${y - 3}l6 6M${R + 3} ${y - 3}l-6 6`, { 'stroke-width': 2.2 }), line(`M${x - 5} ${m + 1}h10`), cheeks('#9CCB86')],
  };
  return looks[mood] ?? looks.okay;
}

// Rewards that come with levels: a flower, a scarf, a star and a crown.
const flower = (x, y) => [...[0, 72, 144, 216, 288].map((a) => oval(x, y - 4, 2.800, 4, '#FF7FA8', { transform: `rotate(${a} ${x} ${y})` })), oval(x, y, 2.600, 2.600, '#FFD23F')];
const star = (x, y) => shape(`M${x} ${y - 6}l1.800 4 4.200.4-3.200 2.800 1 4.200L${x} ${y + 3.200}l-3.800 2.200 1-4.200L${x - 6} ${y - 1.600}l4.200-.4z`, '#FFD23F');
const crown = (x, y) => [shape(`M${x - 11} ${y}l-2-11 7 5 6-8 6 8 7-5-2 11z`, '#FFD23F', { stroke: '#E0A21E', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }), oval(x, y - 3, 1.800, 1.800, '#F0608A')];

function giraffe(mood, level) {
  const coat = '#F9CB7B', patchy = '#D88B49', cream = '#FFE7C7';
  const y = 78 - Math.min(level, 12) * 3; // the neck grows with every level up to 12
  const spots = [];
  for (let sy = y + 32, i = 0; sy < 126; sy += 12, i++) spots.push(oval(i % 2 ? 66 : 54, sy, 4.200, 5, patchy));
  return h('svg', { viewBox: '0 0 120 180', 'aria-hidden': 'true' },
    line('M88 142q14-2 12 14', { stroke: patchy, 'stroke-width': 4 }), oval(100, 159, 4, 5, '#8A5530'),
    [40, 53, 67, 80].map((x) => [h('rect', { x: x - 5, y: 150, width: 10, height: 25, rx: 5, fill: coat }), h('rect', { x: x - 5, y: 168, width: 10, height: 8, rx: 4, fill: '#8A5530' })]),
    shape(`M50 ${y + 8}h20L75 140H45z`, coat), oval(60, 142, 32, 21, coat), oval(60, 150, 18, 11, cream),
    spots, [[37, 137, 6, 5], [80, 134, 6, 6], [86, 147, 4, 4], [34, 149, 4, 3.500]].map((s) => oval(...s, patchy)),
    level > 4 && [h('rect', { x: 45, y: y + 27, width: 30, height: 9, rx: 4.500, fill: '#F0608A' }), h('rect', { x: 64, y: y + 32, width: 9, height: 20, rx: 4, fill: '#D9487A' })],
    [[-1, 48], [1, 72]].map(([side, x]) => [line(`M${x} ${y - 14}L${x + side * 2} ${y - 28}`, { stroke: coat, 'stroke-width': 5.500 }), oval(x + side * 2, y - 30, 4.600, 4.600, '#8A5530')]),
    shape(`M40 ${y - 8}q-18-10-24 0 6 12 24 8z`, coat), shape(`M80 ${y - 8}q18-10 24 0-6 12-24 8z`, coat), shape(`M37 ${y - 6}q-10-5-14 0 4 6 14 4z`, '#FFB8C6'), shape(`M83 ${y - 6}q10-5 14 0-4 6-14 4z`, '#FFB8C6'),
    oval(60, y, 25, 21, coat), oval(46, y - 13, 4, 3, patchy), oval(74, y - 14, 4.500, 3, patchy), oval(60, y + 13, 19, 13, cream), oval(54, y + 8.500, 1.500, 1.900, '#B97A4B'), oval(66, y + 8.500, 1.500, 1.900, '#B97A4B'),
    face(mood, 60, y - 3, 12, 18), level > 2 && flower(82, y - 20), level > 6 && star(60, 142), level > 9 && crown(60, y - 20));
}

const frame = (...kids) => h('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, kids);
const extras = (level, x, y) => [level > 2 && level <= 9 && flower(x + 20, y + 4), level > 9 && crown(x, y)];
const animals = {
  giraffe,
  turtle: (m, l) => frame(oval(34, 102, 11, 8, '#8CCB9B'), oval(86, 102, 11, 8, '#8CCB9B'), oval(60, 82, 43, 27, '#4FA58B'), oval(60, 78, 34, 19, '#6CBfA3'), [[44, 76], [60, 70], [76, 76], [52, 88], [68, 88]].map(([x, y]) => oval(x, y, 6, 5, '#3F8E77', { opacity: 0.55 })), oval(60, 46, 27, 23, '#A9DDB2'), face(m, 60, 44, 12), extras(l, 60, 25)),
  bee: (m, l) => frame(oval(24, 48, 20, 13, '#DFF1FF', { transform: 'rotate(-25 24 48)' }), oval(96, 48, 20, 13, '#DFF1FF', { transform: 'rotate(25 96 48)' }), line('M50 24q-3-12-11-13M70 24q3-12 11-13'), oval(38, 11, 3.500, 3.500, INK), oval(82, 11, 3.500, 3.500, INK), oval(60, 84, 28, 26, '#FFD65C'), shape('M35 74q25 9 50 0l2 9q-27 10-54 0zM35 95q25 9 50 0l-5 8q-20 7-40 0z', INK), oval(60, 46, 29, 25, '#FFE07F'), face(m, 60, 44, 12), extras(l, 60, 23)),
  duckling: (m, l) => frame(shape('M48 107l-9 8h18zM72 107l-9 8h18z', '#F2963D'), oval(60, 84, 33, 26, '#FFDF6B'), shape('M27 78q-10 14 6 21 8-8 4-20zM93 78q10 14-6 21-8-8-4-20z', '#F7CB45'), shape('M57 20q-3-12 5-12-2 5 5 3-1 7-6 10z', '#F7CB45'), oval(60, 44, 28, 25, '#FFE88D'), face(m, 60, 40, 13, 17), oval(60, 50, 9, 4.500, '#F2963D'), extras(l, 60, 21)),
  butterfly: (m, l) => frame(shape('M58 62C36 20 4 26 8 52s28 24 50 14zM62 62c22-42 54-36 50-10S84 76 62 66z', '#C9A8F5'), shape('M58 68C34 66 16 82 24 98s30 4 34-24zM62 68c24-2 42 14 34 30s-30 4-34-24z', '#F5B4D3'), oval(26, 48, 7, 7, '#fff', { opacity: 0.6 }), oval(94, 48, 7, 7, '#fff', { opacity: 0.6 }), oval(60, 82, 9, 27, '#7B5AA6'), line('M53 26q-3-13-12-14M67 26q3-13 12-14'), oval(60, 46, 25, 22, '#EBDCFF'), face(m, 60, 44, 11), extras(l, 60, 26)),
  bunny: (m, l) => frame(oval(46, 22, 8, 21, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5, transform: 'rotate(-9 46 22)' }), oval(74, 22, 8, 21, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5, transform: 'rotate(9 74 22)' }), oval(46, 23, 3.500, 14, '#FFC4D4', { transform: 'rotate(-9 46 23)' }), oval(74, 23, 3.500, 14, '#FFC4D4', { transform: 'rotate(9 74 23)' }), oval(42, 108, 13, 7, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5 }), oval(78, 108, 13, 7, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5 }), oval(60, 90, 28, 23, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5 }), oval(60, 54, 29, 25, '#fff', { stroke: '#F0D6E0', 'stroke-width': 1.5 }), oval(60, 58, 3, 2.200, '#F0608A'), face(m, 60, 50, 13, 13), extras(l, 60, 33)),
};
export const animal = (name, mood = 'okay', level = 1) => (animals[name] ?? giraffe)(mood, level);

export const SKINS = ['#FBE0CB', '#EDBE98', '#D09A6C', '#A8703F', '#7D4C2A', '#56331F'], HAIR_COLOURS = ['#1E1512', '#3F2618', '#6E4327', '#A8662F', '#D9A441', '#B8325A'];
export const HAIR = ['puff', 'afro', 'braids', 'short', 'wrap', 'long'];
export function avatar({ skin = 3, hair = 'puff', colour = 0 } = {}, level = 1) {
  const s = SKINS[skin] ?? SKINS[3], c = HAIR_COLOURS[colour] ?? HAIR_COLOURS[0];
  const back = {
    puff: [oval(60, 17, 21, 15, c), oval(60, 46, 30, 28, c)], afro: [oval(60, 44, 43, 38, c)], short: [oval(60, 44, 32, 30, c)], long: [shape('M28 50q0-34 32-34t32 34v44q-10 8-18 0H46q-8 8-18 0z', c)],
    braids: [oval(60, 44, 32, 30, c), [30, 37, 83, 90].map((x) => line(`M${x} 50v46`, { stroke: c, 'stroke-width': 6.500, 'stroke-dasharray': '7 1.500', 'stroke-linecap': 'butt' }))], wrap: [oval(60, 26, 35, 21, '#F0608A'), oval(60, 11, 15, 10, '#D9487A')],
  }[hair] ?? [];
  const front = hair === 'wrap' ? shape('M29 42q31-20 62 0-2-26-31-26T29 42z', '#F0608A') : shape('M32 46q4-22 28-22t28 22q-10-12-28-12T32 46z', c);
  return h('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, h('circle', { cx: 60, cy: 60, r: 60, fill: 'var(--pink)' }), back, shape('M22 120q4-28 38-28t38 28z', 'var(--rose)'), h('rect', { x: 51, y: 74, width: 18, height: 24, rx: 9, fill: s }), oval(60, 56, 27, 29, s), front, face('okay', 60, 57, 11, 13), level > 9 ? crown(60, 22) : level > 2 && flower(86, 36));
}
