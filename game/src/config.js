// Backyard Cup — every tunable number for the game lives here: the canvas,
// the pitch geometry, the two teams, the physics and the match length.
// Coordinates are canvas pixels; the pitch rectangle is where play happens
// and the goals sit on its left and right edges, centred on the halfway line.

export const CANVAS = { width: 1280, height: 800 };

export const PITCH = {
  x: 92,
  y: 108,
  width: 1096,
  height: 600,
  lineWidth: 3,
  goalMouth: 172, // the gap in each goal line the ball can score through
  goalDepth: 30, // how far the net box reaches behind the line
  boxWidth: 176, // penalty box depth from each goal line
  boxHeight: 356,
  sixWidth: 64, // six-yard box depth
  sixHeight: 208,
  centreRadius: 92,
  cornerRadius: 16,
  penaltySpot: 118, // distance of the penalty spot from the goal line
};

export const BALL = {
  radius: 8,
  friction: 1.15, // exponential velocity decay per second while rolling free
  wallBounce: 0.62, // fraction of speed kept when the ball hits a boundary
  postBounce: 0.72,
  maxSpeed: 980,
  dribbleGap: 21, // distance the ball is held ahead of a dribbling player
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 196,
  sprintSpeed: 272,
  accel: 1500,
  friction: 6.5, // velocity decay when no input pushes the player
  staminaMax: 100,
  staminaDrain: 30, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  tiredBelow: 32, // stamina under this scales top speed down
  reach: 26, // distance at which a player can take or tackle the ball
  tackleCooldown: 0.55,
};

export const KICK = {
  passSpeed: 540,
  passLift: 0, // top-down: passes stay on the ground
  shootSpeed: 900,
  shootChargeMin: 430, // a tapped shot still leaves the boot firmly
  aiShootRange: 300,
  aiPassCooldown: 0.9,
  controlKickCooldown: 0.18,
};

export const MATCH = {
  lengthSeconds: 120, // one two-minute match, then full time
  kickoffSeconds: 1.1, // pause on the centre spot before each kickoff moves
  goalSeconds: 2.6, // celebration time after a goal before the next kickoff
  title: 'BACKYARD CUP',
  subtitle: 'Five-a-side on the rec ground',
};

// The two clubs are invented for this game. `attack` is the goal line the
// team shoots at: 1 means they attack the right-hand goal, -1 the left.
export const TEAMS = [
  {
    id: 'EMB',
    name: 'Embers',
    short: 'EMB',
    shirt: '#d8402e',
    trim: '#ffb03a',
    shorts: '#7e1d12',
    keeper: '#f4c542',
    attack: 1,
  },
  {
    id: 'MAR',
    name: 'Mariners',
    short: 'MAR',
    shirt: '#17877b',
    trim: '#eaf6f3',
    shorts: '#0d4f47',
    keeper: '#8e6cc8',
    attack: -1,
  },
];

// Formation spots as fractions of the pitch (x across, y down), listed for a
// team attacking the right-hand goal; the other team is mirrored. Roles:
// keeper, two defenders, a midfielder, a forward.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.40, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.5 },
];

export const CONTROLS_TEXT =
  'Move WASD / arrows · Sprint Shift · Pass J or right-click · Shoot K / Space or left-click · R restarts after full time';
