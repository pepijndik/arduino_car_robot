// Plays a program on the tablet, without a robot. Same rules as program.h.
import { BLOCK_DEFS, describe } from './blocks';

// What the child can pretend the robot sees. what: as in a block, null for a wall.
export const PRETEND = [
  { key: 'none', name: 'Niets' },
  { key: 'face', name: 'Gezicht', what: 0 },
  { key: 'hand', name: 'Open hand', what: 25 },
  { key: 'ball', name: 'Rode bal', what: 10 },
  { key: 'wall', name: 'Een muur' },
];

const sees = (what, key) => {
  const real = PRETEND.find((p) => p.key === key).what;
  return real !== undefined && (real === what || (what === 20 && real > 20));
};

// One step at row i. loops: list this function keeps the repeats in. waited: ms
// spent on this row already. Answers where to go next and after how long.
export function step(rows, i, loops, pretend, waited = 0) {
  const r = rows[i], find = (part) => rows.findIndex((o) => o.id === r.id && o.part === part);
  if (r.part === 'else') return { next: find('end') + 1, ms: 50 };
  if (r.part === 'end') {
    if (r.type !== 'repeat') return { next: i + 1, ms: 100 };
    if (--loops[loops.length - 1] > 0) return { next: find('open') + 1, ms: 200 };
    loops.pop();
    return { next: i + 1, ms: 200 };
  }
  if (r.type === 'repeat') { loops.push(r.count); return { next: i + 1, ms: 500 }; }
  if (r.part === 'open') {
    const yes = r.type === 'if' ? pretend === 'wall' : sees(r.what, pretend);
    return { next: yes ? i + 1 : find('else') + 1, ms: 1000, say: yes ? 'Ja, ik zie het!' : 'Nee, niet gezien.' };
  }
  if (r.type === 'waitsee' && !sees(r.what, pretend) && waited < r.dur * 1000) return { next: i, ms: 300, say: describe(r) };
  const ms = r.type === 'waitsee' ? 300 : r.type === 'move' ? 1700 : BLOCK_DEFS[r.type].fields.some((f) => f.key === 'dur') ? Math.min(r.dur, 3) * 1000 : 900;
  return { next: i + 1, ms, say: describe(r), face: r.type === 'face' ? r.what : undefined, move: r.type === 'move' ? r.what : undefined };
}
