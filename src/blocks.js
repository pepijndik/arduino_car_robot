// Block model + compiler. Compiles to 3 bytes per instruction: op, a, b.
// Ops 1 to 10 work on every robot. Ops 11 to 21 need RobotBuddy firmware 5,
// see PROTOCOL.md in the robotbuddy repository.
import { BALLS, FACES, HUMANOID, MOVES, ROBOTS, SIGNS } from './robots';

const byIndex = (list, order) => order.map((i) => [i, list[i]]);
const COLORS_OF_BALLS = BALLS.map((b, i) => [10 + i, b.name.toLowerCase()]);
const THINGS = [[0, 'gezicht'], [20, 'hand'], ...BALLS.map((b, i) => [10 + i, b.adj + ' bal'])];
const HANDS = byIndex(SIGNS, [5, 6, 9, 7, 8, 1, 2, 3, 4]).map(([i, name]) => [20 + i, name]);
const NOTES = [[1, 'do'], [3, 're'], [5, 'mi'], [6, 'fa'], [8, 'sol'], [10, 'la'], [12, 'si'], [13, 'hoge do'], [0, 'stilte']];
const ON_OFF = [[1, 'aan'], [0, 'uit']];

export const GROUPS = { Rijden: '#1F5FBF', Slim: '#6B3FA0', Camera: '#A8286F', 'Laten zien': '#A9480C', Servo: '#0F6B5C' };

const secs = (init, max, choices = [1, 2, 3, 5, 10]) => ({ key: 'dur', init, min: 1, max, choices, unit: 'sec' });
const pick = (key, options, init = options[0][0]) => ({ key, init, options });
const tenths = (n) => [n.dur * 10];            // the firmware waits in tenths of a second
const LEGS = [0, 1, 2];                        // every robot but the one a child designs

// fields: what the child can set. A field is a choice (options), or a number
// (min, max, unit) with buttons for a few values (choices) or with + and - (step).
// bytes: turns the settings into a and b. needs: 'v5' or 'camera'. only: robot types.
export const BLOCK_DEFS = {
  forward:  { group: 'Rijden', label: 'Vooruit', op: 1, only: LEGS, fields: [secs(1, 10)], bytes: tenths, icon: 'M12 20V5M5 12l7-7 7 7' },
  backward: { group: 'Rijden', label: 'Achteruit', op: 2, only: LEGS, fields: [secs(1, 10)], bytes: tenths, icon: 'M12 4v15M5 12l7 7 7-7' },
  left:     { group: 'Rijden', label: 'Draai links', op: 3, only: LEGS, fields: [secs(1, 10)], bytes: tenths, icon: 'M5 9h9a5 5 0 0 1 0 10h-3M9 5L5 9l4 4' },
  right:    { group: 'Rijden', label: 'Draai rechts', op: 4, only: LEGS, fields: [secs(1, 10)], bytes: tenths, icon: 'M19 9h-9a5 5 0 0 0 0 10h3M15 5l4 4-4 4' },

  wait:     { group: 'Slim', label: 'Wacht', op: 5, fields: [secs(1, 10)], bytes: tenths, icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3 3' },
  repeat:   { group: 'Slim', label: 'Herhaal', op: 6, branches: ['children'], bytes: (n) => [n.count],
              fields: [{ key: 'count', init: 3, min: 1, max: 10, choices: [2, 3, 4, 5, 10], unit: 'keer' }],
              icon: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5' },
  if:       { group: 'Slim', label: 'Als er iets staat', op: 8, branches: ['then', 'else'], bytes: (n) => [n.threshold],
              fields: [{ key: 'threshold', init: 20, min: 5, max: 100, choices: [10, 20, 30, 50, 100], unit: 'cm' }],
              icon: 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6' },

  ifsee:    { group: 'Camera', label: 'Als ik zie', op: 13, needs: 'camera', branches: ['then', 'else'],
              fields: [pick('what', [...THINGS, ...HANDS])], bytes: (n) => [n.what],
              icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6' },
  waitsee:  { group: 'Camera', label: 'Wacht tot ik zie', op: 14, needs: 'camera',
              fields: [pick('what', [...THINGS, ...HANDS]), { ...secs(10, 60, [5, 10, 30, 60]), unit: 'sec max' }], bytes: (n) => [n.what, n.dur],
              icon: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M15.5 15.5L21 21' },
  follow:   { group: 'Camera', label: 'Volg', op: 15, needs: 'camera', only: LEGS,
              fields: [pick('what', THINGS), secs(10, 60, [5, 10, 20, 30, 60])], bytes: (n) => [n.what, n.dur], icon: 'M4 12h11M11 7l5 5-5 5M20 5v14' },
  take:     { group: 'Camera', label: 'Pak de bal', op: 21, needs: 'camera', only: [HUMANOID],
              fields: [pick('what', COLORS_OF_BALLS)], bytes: (n) => [n.what, 0], icon: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M4.5 10c5 2 10 2 15 0' },

  face:     { group: 'Laten zien', label: 'Gezicht', op: 11, needs: 'v5', fields: [pick('what', byIndex(FACES, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]))], bytes: (n) => [n.what],
              icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M9 9.5v.5M15 9.5v.5M8.5 14.5c2 2 5 2 7 0' },
  move:     { group: 'Laten zien', label: 'Doe', op: 12, needs: 'v5', only: LEGS, fields: [pick('what', MOVES.map((m, i) => [i, m.name.toLowerCase()]))], bytes: (n) => [n.what],
              icon: 'M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 6l4 4h6l4-4M12 10v5M12 15l-4 6M12 15l4 6' },
  grip:     { group: 'Laten zien', label: 'Hand', op: 16, needs: 'v5', only: [HUMANOID],
              fields: [pick('side', [[0, 'links'], [1, 'rechts']]), pick('open', [[100, 'open'], [0, 'dicht']])], bytes: (n) => [n.side, n.open],
              icon: 'M7 3v6a5 5 0 0 0 10 0V3M12 14v7' },
  note:     { group: 'Laten zien', label: 'Toon', op: 19, needs: 'v5',
              fields: [pick('what', NOTES), pick('long', [[2, 'kort'], [4, 'gewoon'], [8, 'lang']], 4)], bytes: (n) => [n.what, n.long],
              icon: 'M9 18V5l10-2v13M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0M19 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0' },
  light:    { group: 'Laten zien', label: 'Lamp', op: 20, needs: 'v5', fields: [pick('on', ON_OFF)], bytes: (n) => [n.on],
              icon: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 1 1 1.5 1 2.5h6c0-1 0-1.5 1-2.5A6 6 0 0 0 12 3' },
  react:    { group: 'Laten zien', label: 'Zelf reageren', op: 17, needs: 'v5', fields: [pick('on', ON_OFF)], bytes: (n) => [n.on], icon: 'M4 5h16v11H10l-5 4v-4H4z' },

  servo:    { group: 'Servo', label: 'Servo', op: 18, needs: 'v5', only: [3], bytes: (n) => [n.channel, n.deg],
              fields: [{ key: 'channel', init: 0, min: 0, max: 31, step: 1, unit: '', name: 'Nummer' }, { key: 'deg', init: 90, min: 0, max: 180, step: 10, unit: '°', name: 'Stand' }],
              icon: 'M4 8h16v10H4zM8 8V5h8v3M12 13h.1' },
};
export const MAX_BLOCKS = 60, MAX_DEPTH = 8;   // what the firmware takes

let nextId = 1;

export function makeBlock(type) {
  const def = BLOCK_DEFS[type];
  const node = { id: nextId++, type };
  for (const f of def.fields) node[f.key] = f.init;
  for (const b of def.branches || []) node[b] = [];
  return node;
}

// The lists of blocks inside a block.
export function branchesOf(node) {
  return (BLOCK_DEFS[node.type].branches || []).map((b) => node[b]);
}

// A saved program gets new ids, or a loaded block and a new one could share one.
export function copyProgram(list) {
  const copy = JSON.parse(JSON.stringify(list));
  walk(copy, (n) => { n.id = nextId++; });
  return copy;
}

export function walk(list, visit) {
  for (const n of list) { visit(n); branchesOf(n).forEach((l) => walk(l, visit)); }
}

// Compile the tree into flat bytes: [op, a, b] per instruction.
export function compile(list, bytes = []) {
  for (const n of list) {
    const def = BLOCK_DEFS[n.type];
    const safe = {};
    for (const f of def.fields) safe[f.key] = valid(f, n[f.key]);
    const [a, b = 0] = def.bytes(safe);
    bytes.push(def.op, a, b);
    if (n.type === 'repeat') {
      compile(n.children, bytes);
      bytes.push(7, 0, 0);
    } else if (def.branches) {
      compile(n.then, bytes);
      bytes.push(9, 0, 0);
      compile(n.else, bytes);
      bytes.push(10, 0, 0);
    }
  }
  return bytes;
}

// ---- the program as rows on the screen ----
// One row per instruction, in the same order as the bytes, so row 5 is also step 5
// of the robot. part: leaf, open, else or end. All rows of one block share its id.

export function toRows(list, rows = []) {
  for (const n of list) {
    const def = BLOCK_DEFS[n.type], own = { id: n.id, type: n.type };
    for (const f of def.fields) own[f.key] = valid(f, n[f.key]);
    rows.push({ ...own, part: def.branches ? 'open' : 'leaf' });
    if (!def.branches) continue;
    def.branches.forEach((b, i) => {
      if (i) rows.push({ id: n.id, type: n.type, part: 'else' });
      toRows(n[b], rows);
    });
    rows.push({ id: n.id, type: n.type, part: 'end' });
  }
  return rows;
}

export function fromRows(rows) {
  const root = [], stack = [];
  let list = root;
  for (const { part, ...own } of rows) {
    if (part === 'leaf') list.push(own);
    else if (part === 'open') {
      for (const b of BLOCK_DEFS[own.type].branches) own[b] = [];
      list.push(own);
      stack.push({ list, node: own });
      list = own[BLOCK_DEFS[own.type].branches[0]];
    } else if (part === 'else') list = stack[stack.length - 1].node.else;
    else list = stack.pop().list;
  }
  return root;
}

// How many blocks each row sits in.
export function depths(rows) {
  let d = 0;
  return rows.map((r) => {
    if (r.part === 'else') return d - 1;
    if (r.part === 'end') return --d;
    return r.part === 'open' ? d++ : d;
  });
}

// First row of a block and the row after its last one.
export function span(rows, id) {
  const from = rows.findIndex((r) => r.id === id);
  let to = from;
  while (to < rows.length - 1 && !(rows[to].id === id && (rows[to].part === 'leaf' || rows[to].part === 'end'))) to++;
  return [from, to + 1];
}

// Why these rows are too much for the robot, or null.
export function tooMuch(rows) {
  if (rows.length > MAX_BLOCKS) return 'Je programma is vol.';
  if (depths(rows).some((d, i) => rows[i].part === 'open' && d >= MAX_DEPTH)) return 'Dieper kan niet.';
  return null;
}

// Move a block to the place before row `at`. Null when nothing changes.
export function moveBlock(rows, id, at) {
  const [a, b] = span(rows, id);
  if (at >= a && at <= b) return null;
  const rest = [...rows.slice(0, a), ...rows.slice(b)], to = at > b ? at - (b - a) : at;
  return [...rest.slice(0, to), ...rows.slice(a, b), ...rest.slice(to)];
}

export function valueName(f, v) {
  if (f.options) return (f.options.find(([o]) => o === v) || f.options[0])[1];
  return `${v}${f.unit === '°' ? '' : ' '}${f.unit}`.trim();
}
export function describe(row) {
  const def = BLOCK_DEFS[row.type];
  return [def.label, ...def.fields.map((f) => valueName(f, row[f.key]))].join(' ');
}

// ---- what this robot can do ----

// Whether to offer a block. type: robot type. old: firmware from before 5. camera: may it look.
export function fits(def, { type, old, camera }) {
  if (old) return !def.needs;
  return (!def.only || def.only.includes(type)) && (camera || def.needs !== 'camera');
}

// Why this robot cannot run the program, or null. status: what /status answers.
export function problemWith(list, status) {
  const used = [];
  walk(list, (n) => used.push([BLOCK_DEFS[n.type], n]));
  if (!status || !status.fw) return used.some(([d]) => d.needs) ? 'Deze robot kent de nieuwe blokjes nog niet. Zet er eerst RobotBuddy firmware 5 op.' : null;
  for (const [d, n] of used) {
    if (d.only && !d.only.includes(status.type)) return `Het blokje ${d.label} werkt niet op deze robot.`;
    if (d === BLOCK_DEFS.move && !ROBOTS[status.type].moves.includes(n.what)) return `${MOVES[n.what].name} kan deze robot niet.`;
  }
  if (used.some(([d]) => d.needs === 'camera') && !status.head) return 'De robot ziet niets: de camera in zijn hoofd is niet aangesloten of nog aan het opstarten.';
  return null;
}

function valid(f, v) {
  v = parseInt(v, 10);
  if (f.options) return f.options.some(([o]) => o === v) ? v : f.init;
  if (Number.isNaN(v)) return f.min;
  return Math.max(f.min, Math.min(f.max, v));
}
