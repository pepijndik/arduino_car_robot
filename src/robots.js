// What each robot can do, with the names and numbers of the firmware
// (PROTOCOL.md in the robotbuddy repository). No imports, so tests can load it.

export const HUMANOID = 0, HEXAPOD = 1, CAR = 2, CUSTOM = 3;

// Index = type in /status. moves: numbers in MOVES.
export const ROBOTS = [
  { name: 'Mensrobot', go: 'Lopen', moves: [0, 1, 2, 3, 4, 5, 6] },
  { name: 'Zespoot', go: 'Lopen', moves: [0, 1, 2, 3] },
  { name: 'Auto', go: 'Rijden', moves: [1] },
  { name: 'Eigen robot', go: null, moves: [] },
];

// Index = number in the move block.
export const MOVES = [
  { cmd: 'wave', name: 'Zwaaien', say: 'Hoi! Ik zwaai.' },
  { cmd: 'dance', name: 'Dansen', say: 'Kijk, ik dans!' },
  { cmd: 'bow', name: 'Buigen', say: 'Dank je wel!' },
  { cmd: 'squat', name: 'Kniebuiging', say: 'Oef, diep hoor.' },
  { cmd: 'oneleg', name: 'Eén been', say: 'Op één been!' },
  { cmd: 'pickup', name: 'Oppakken', say: 'Ik pak het op.' },
  { cmd: 'grab', name: 'Buig en pak', say: 'Ik pak met twee handen!' },
];

// Index = colour in the take command, and 10 + index in a block.
export const BALLS = [
  { name: 'Rood', adj: 'rode', color: '#D93030' },
  { name: 'Geel', adj: 'gele', color: '#F2C41B' },
  { name: 'Groen', adj: 'groene', color: '#2E9E4F' },
  { name: 'Blauw', adj: 'blauwe', color: '#2C6FDB' },
];

// Index = emotion.
export const FACES = ['gewoon', 'blij', 'verdrietig', 'verrast', 'boos', 'slaperig', 'knipoog links', 'knipoog rechts', 'verliefd', 'in de war'];
export const SIGNS = [null, '1 vinger', '2 vingers', '3 vingers', '4 vingers', 'open hand', 'duim omhoog', 'oké', 'bel me', 'duim omlaag'];

// Joints of the humanoid. Plugs 0 to 7 left, 8 to 15 right, grippers on 16 and 17.
export const JOINTS = ['Heup opzij', 'Heup', 'Knie', 'Enkel', 'Enkel opzij', 'Schouder', 'Arm opzij', 'Elleboog', 'Hand'];
export const US_PER_DEGREE = 11.11, MAX_TRIM = 300;

// Stick position (-1..1, y down) to a drive command, or null in the middle.
export function direction(x, y) {
  if (Math.hypot(x, y) < 0.35) return null;
  const around = ['right', 'rightdown', 'back', 'leftdown', 'left', 'leftup', 'go', 'rightup'];
  return around[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8];
}
export const GOING = {
  go: 'Vooruit!', back: 'Achteruit!', left: 'Ik draai naar links.', right: 'Ik draai naar rechts.',
  leftup: 'Schuin naar links.', rightup: 'Schuin naar rechts.', leftdown: 'Schuin achteruit.', rightdown: 'Schuin achteruit.',
};

// What the robot says about what it sees and does. s: the answer of /status.
export function says(s) {
  if (s.fallen) return 'Oeps, ik ben gevallen. Zet me rechtop!';
  if (s.taking) return 'Ik ga naar de bal.';
  if (s.see === 1) return 'Hoi, ik zie jou!';
  if (s.see === 2) return `Ik zie een ${BALLS[s.id] ? BALLS[s.id].adj + ' ' : ''}bal.`;
  if (s.see === 3) return `Ik zie een hand${SIGNS[s.id] ? ': ' + SIGNS[s.id] : ''}.`;
  if (s.distance > 0 && s.distance < 25) return 'Er staat iets voor mij.';
  return 'Waar zullen we mee spelen?';
}
