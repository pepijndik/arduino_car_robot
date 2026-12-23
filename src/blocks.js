// Block model + compiler. Compiles to 3 bytes per instruction: op, a, b.
// Ops 1 to 10 work on every robot. Ops 11 to 21 need RobotBuddy firmware 5,
// see PROTOCOL.md in the robotbuddy repository.

const FACES = [[0, '😐 gewoon'], [1, '😊 blij'], [2, '😢 verdrietig'], [3, '😮 verrast'], [4, '😠 boos'],
  [5, '😴 slaperig'], [6, '😉 knipoog links'], [7, '😉 knipoog rechts'], [8, '😍 verliefd'], [9, '😕 in de war']];
const MOVES = [[0, '👋 zwaaien'], [1, '💃 dansen'], [2, '🙇 buigen'], [3, '🏋️ door de knieën'], [4, '🦩 op één been'], [5, '📦 oppakken']];
const BALLS = [[10, '🔴 rode bal'], [11, '🟡 gele bal'], [12, '🟢 groene bal'], [13, '🔵 blauwe bal']];
const THINGS = [[0, '🙂 een gezicht'], [20, '🖐️ een hand'], ...BALLS];
const SIGNS = [[25, '✋ open hand'], [26, '👍 duim omhoog'], [29, '👎 duim omlaag'], [27, '👌 oké'], [28, '🤙 bel me'],
  [21, '☝️ één vinger'], [22, '✌️ twee vingers'], [23, '3️⃣ drie vingers'], [24, '4️⃣ vier vingers']];
const NOTES = [[1, 'do'], [3, 're'], [5, 'mi'], [6, 'fa'], [8, 'sol'], [10, 'la'], [12, 'si'], [13, 'hoge do'], [0, 'stilte']];

const secs = (init, max) => ({ key: 'dur', init, min: 1, max, unit: 'sec' });
const pick = (key, options) => ({ key, init: options[0][0], options });

// fields: what the child can set. A field is a number (min, max, step, unit) or
// a choice (options). bytes: turns the settings into a and b.
export const BLOCK_DEFS = {
  forward:  { group: 'Rijden', emoji: '⬆️', label: 'Vooruit',      color: '#2e86de', op: 1, fields: [secs(1, 10)], bytes: (n) => [n.dur * 10] },
  backward: { group: 'Rijden', emoji: '⬇️', label: 'Achteruit',    color: '#2e86de', op: 2, fields: [secs(1, 10)], bytes: (n) => [n.dur * 10] },
  left:     { group: 'Rijden', emoji: '↪️', label: 'Draai links',  color: '#5f9be3', op: 3, fields: [secs(1, 10)], bytes: (n) => [n.dur * 10] },
  right:    { group: 'Rijden', emoji: '↩️', label: 'Draai rechts', color: '#5f9be3', op: 4, fields: [secs(1, 10)], bytes: (n) => [n.dur * 10] },

  wait:     { group: 'Slim', emoji: '⏳', label: 'Wacht',   color: '#7f8c8d', op: 5, fields: [secs(1, 10)], bytes: (n) => [n.dur * 10] },
  repeat:   { group: 'Slim', emoji: '🔁', label: 'Herhaal', color: '#2ecc71', op: 6, branches: ['children'],
              fields: [{ key: 'count', init: 3, min: 1, max: 10, unit: 'x' }], bytes: (n) => [n.count] },
  if:       { group: 'Slim', emoji: '❓', label: 'Als obstakel', title: 'ALS obstakel binnen', color: '#9b59b6', op: 8, branches: ['then', 'else'],
              fields: [{ key: 'threshold', init: 20, min: 5, max: 100, unit: 'cm' }], bytes: (n) => [n.threshold] },

  ifsee:    { group: 'Camera', emoji: '👀', label: 'Als ik zie', title: 'ALS ik zie', color: '#c2459c', op: 13, needs: 'camera', branches: ['then', 'else'],
              fields: [pick('what', [...THINGS, ...SIGNS])], bytes: (n) => [n.what] },
  waitsee:  { group: 'Camera', emoji: '🔎', label: 'Wacht tot ik zie', color: '#c2459c', op: 14, needs: 'camera',
              fields: [pick('what', [...THINGS, ...SIGNS]), { ...secs(10, 60), unit: 'sec max' }], bytes: (n) => [n.what, n.dur] },
  follow:   { group: 'Camera', emoji: '🐾', label: 'Volg', color: '#c2459c', op: 15, needs: 'camera',
              fields: [pick('what', THINGS), secs(10, 60)], bytes: (n) => [n.what, n.dur] },
  take:     { group: 'Camera', emoji: '🤏', label: 'Pak de bal', color: '#c2459c', op: 21, needs: 'humanoid',
              fields: [pick('what', BALLS)], bytes: (n) => [n.what, 0] },

  face:     { group: 'Laten zien', emoji: '😀', label: 'Gezicht',  color: '#e67e22', op: 11, needs: 'v5', fields: [pick('what', FACES)], bytes: (n) => [n.what] },
  move:     { group: 'Laten zien', emoji: '🕺', label: 'Doe',      color: '#e67e22', op: 12, needs: 'v5', fields: [pick('what', MOVES)], bytes: (n) => [n.what] },
  grip:     { group: 'Laten zien', emoji: '✊', label: 'Grijper',  color: '#e67e22', op: 16, needs: 'v5',
              fields: [pick('side', [[0, 'links'], [1, 'rechts']]), pick('open', [[100, 'open'], [0, 'dicht']])], bytes: (n) => [n.side, n.open] },
  note:     { group: 'Laten zien', emoji: '🎵', label: 'Toon',     color: '#e67e22', op: 19, needs: 'v5',
              fields: [pick('what', NOTES), pick('long', [[4, 'gewoon'], [2, 'kort'], [8, 'lang']])], bytes: (n) => [n.what, n.long] },
  light:    { group: 'Laten zien', emoji: '💡', label: 'Lamp',     color: '#e67e22', op: 20, needs: 'v5', fields: [pick('on', [[1, 'aan'], [0, 'uit']])], bytes: (n) => [n.on] },
  react:    { group: 'Laten zien', emoji: '💬', label: 'Reageer zelf op mensen', color: '#e67e22', op: 17, needs: 'v5',
              fields: [pick('on', [[1, 'aan'], [0, 'uit']])], bytes: (n) => [n.on] },

  servo:    { group: 'Eigen robot', emoji: '⚙️', label: 'Servo', color: '#16a085', op: 18, needs: 'custom',
              fields: [{ key: 'channel', init: 0, min: 0, max: 31, unit: 'nr' }, { key: 'deg', init: 90, min: 0, max: 180, step: 10, unit: '°' }], bytes: (n) => [n.channel, n.deg] },
};

export const GROUPS = [...new Set(Object.values(BLOCK_DEFS).map((d) => d.group))];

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
    const [a, b = 0] = def.bytes(safe); // firmware wacht in tienden van seconden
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

export function countInstructions(list) {
  return compile(list, []).length / 3;
}

// Why this robot cannot run the program, or null. status: what /status answers.
export function problemWith(list, status) {
  const needs = new Set();
  walk(list, (n) => needs.add(BLOCK_DEFS[n.type].needs));
  needs.delete(undefined);
  if (!needs.size) return null;
  if (!status || !status.fw) return 'Deze robot kent de nieuwe blokjes nog niet. Zet er eerst RobotBuddy firmware 5 op.';
  if (needs.has('custom') && status.type !== 3) return 'Het blokje Servo werkt alleen op een eigen robot.';
  if (needs.has('humanoid') && status.type !== 0) return 'Het blokje Pak de bal werkt alleen op de mensrobot.';
  if ((needs.has('camera') || needs.has('humanoid')) && !status.head) return 'De robot ziet niets: de camera in zijn hoofd is niet aangesloten of nog aan het opstarten.';
  return null;
}

function valid(f, v) {
  v = parseInt(v, 10);
  if (f.options) return f.options.some(([o]) => o === v) ? v : f.init;
  if (Number.isNaN(v)) return f.min;
  return Math.max(f.min, Math.min(f.max, v));
}
