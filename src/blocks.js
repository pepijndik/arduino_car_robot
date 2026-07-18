// Block model + compiler. Compiles to the same 3-bytes-per-instruction format
// the ESP32/UNO firmware understands (see 6.2_Arduino_UNO.ino).

export const BLOCK_DEFS = {
  forward:  { emoji: '⬆️', label: 'Vooruit',     color: '#2e86de', param: 'dur',       unit: 'sec',  op: 1 },
  backward: { emoji: '⬇️', label: 'Achteruit',   color: '#2e86de', param: 'dur',       unit: 'sec',  op: 2 },
  left:     { emoji: '↪️', label: 'Draai links', color: '#5f9be3', param: 'dur',       unit: 'sec',  op: 3 },
  right:    { emoji: '↩️', label: 'Draai rechts',color: '#5f9be3', param: 'dur',       unit: 'sec',  op: 4 },
  wait:     { emoji: '⏳', label: 'Wacht',        color: '#7f8c8d', param: 'dur',       unit: 'sec',  op: 5 },
  repeat:   { emoji: '🔁', label: 'Herhaal',      color: '#2ecc71', param: 'count',     unit: 'keer', op: 6 },
  if:       { emoji: '❓', label: 'Als obstakel', color: '#9b59b6', param: 'threshold', unit: 'cm',   op: 8 },
};

let nextId = 1;

export function makeBlock(type) {
  const base = { id: nextId++, type };
  if (type === 'repeat') return { ...base, count: 3, children: [] };
  if (type === 'if') return { ...base, threshold: 20, then: [], else: [] };
  return { ...base, dur: 1 };
}

// Compile the tree into flat bytes: [op, param, 0] per instruction.
export function compile(list, bytes = []) {
  for (const n of list) {
    const def = BLOCK_DEFS[n.type];
    if (n.type === 'repeat') {
      bytes.push(6, clamp(n.count, 1, 10), 0);
      compile(n.children, bytes);
      bytes.push(7, 0, 0);
    } else if (n.type === 'if') {
      bytes.push(8, clamp(n.threshold, 5, 100), 0);
      compile(n.then, bytes);
      bytes.push(9, 0, 0);
      compile(n.else, bytes);
      bytes.push(10, 0, 0);
    } else {
      bytes.push(def.op, clamp(n.dur, 1, 10) * 10, 0); // firmware wacht in tienden van seconden
    }
  }
  return bytes;
}

export function countInstructions(list) {
  return compile(list, []).length / 3;
}

function clamp(v, lo, hi) {
  v = parseInt(v, 10) || lo;
  return Math.max(lo, Math.min(hi, v));
}
