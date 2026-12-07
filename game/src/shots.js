// Screenshot staging. The game's screenshots are real renders of the game
// itself, and this module is how they are taken honestly: open the game
// with ?shot=<scene>&seed=<n> and it poses a genuine match scene — real
// players, real ball, the real scoreboard and clock — through the same
// state and render path a played match uses, then flags the window ready
// for the camera. The scenes are: kickoff (the formations on the centre
// spot), attack (the Embers bearing down on the Mariners' goal), goal (the
// celebration, ball in the net, confetti in the air) and fulltime (the
// result report over the pitch).

import { MATCH, PITCH } from './config.js';
import { carryBall } from './ai.js';

const MID_X = PITCH.x + PITCH.width / 2;
const MID_Y = PITCH.y + PITCH.height / 2;
const RIGHT = PITCH.x + PITCH.width;
const LEFT = PITCH.x;

export function readShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name) return null;
  const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
  return { name, seed };
}

function find(match, team, role) {
  return match.players.find((p) => p.team === team && p.role === role);
}

function pose(player, x, y, faceX, faceY = 0) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.faceX = faceX;
  player.faceY = faceY;
}

export function stageScene(match, name) {
  match.resetForKickoff(0);
  if (name === 'kickoff') {
    match.state = 'kickoff';
    match.stateTimer = 999;
    match.clock = 0;
    match.scores = [0, 0];
    return { settleFrames: 0 };
  }
  if (name === 'attack') {
    match.state = 'play';
    match.clock = 47;
    match.scores = [1, 0];
    const carrier = find(match, 0, 'FW');
    pose(carrier, RIGHT - 252, MID_Y - 64, 1, 0.1);
    match.ball.owner = carrier;
    match.ball.lastTouch = 0;
    carryBall(match.ball);
    match.controlled = carrier;
    pose(find(match, 0, 'MF'), RIGHT - 430, MID_Y + 96, 1, -0.2);
    pose(find(match, 0, 'DF'), MID_X - 60, MID_Y - 150, 1, 0);
    const otherDf = match.players.find((p) => p.team === 0 && p.role === 'DF' && p !== find(match, 0, 'DF'));
    pose(otherDf, MID_X - 130, MID_Y + 170, 1, 0);
    pose(find(match, 0, 'GK'), LEFT + 26, MID_Y + 24, 1, 0);
    // Mariners: keeper on his line, two defenders goal-side of the ball,
    // the midfielder closing the carrier down, the forward upfield.
    pose(find(match, 1, 'GK'), RIGHT - 26, MID_Y - 30, -1, 0);
    const marinersDf = match.players.filter((p) => p.team === 1 && p.role === 'DF');
    pose(marinersDf[0], RIGHT - 128, MID_Y - 118, -1, 0.2);
    pose(marinersDf[1], RIGHT - 108, MID_Y + 42, -1, -0.1);
    pose(find(match, 1, 'MF'), RIGHT - 330, MID_Y - 148, -0.6, 0.6);
    pose(find(match, 1, 'FW'), MID_X + 150, MID_Y + 130, -1, 0);
    return { settleFrames: 0 };
  }
  if (name === 'goal') {
    match.state = 'goal';
    match.stateTimer = 2.4;
    match.clock = 83;
    match.scores = [2, 0];
    match.lastGoal = { team: 0, scorer: 'FW' };
    match.ball.place(RIGHT + 16, MID_Y - 22);
    match.ball.lastTouch = 0;
    const scorer = find(match, 0, 'FW');
    pose(scorer, RIGHT - 120, MID_Y - 30, 1, 0);
    scorer.celebrating = 2.4;
    const mf = find(match, 0, 'MF');
    pose(mf, RIGHT - 260, MID_Y + 60, 1, -0.2);
    mf.celebrating = 2.4;
    pose(find(match, 1, 'GK'), RIGHT - 20, MID_Y + 64, -1, 0);
    const marinersDf = match.players.filter((p) => p.team === 1 && p.role === 'DF');
    pose(marinersDf[0], RIGHT - 170, MID_Y - 130, -1, 0);
    pose(marinersDf[1], RIGHT - 200, MID_Y + 130, -1, 0);
    match.spawnConfetti(0);
    return { settleFrames: 20 };
  }
  if (name === 'fulltime') {
    match.state = 'fulltime';
    match.clock = MATCH.lengthSeconds;
    match.scores = [2, 1];
    match.lastGoal = { team: 0, scorer: 'FW' };
    // The sides drift toward the tunnel: a loose, end-of-match scatter.
    pose(find(match, 0, 'FW'), MID_X - 90, MID_Y - 40, -1, 0);
    pose(find(match, 1, 'FW'), MID_X + 130, MID_Y + 70, 1, 0);
    match.ball.place(MID_X + 30, MID_Y + 12);
    return { settleFrames: 0 };
  }
  // Unknown scene: the title screen, which is at least honest.
  match.state = 'title';
  return { settleFrames: 0 };
}
