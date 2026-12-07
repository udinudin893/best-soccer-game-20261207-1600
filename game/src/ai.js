// The brains: every player the human is not steering is driven from here —
// the Mariners, the Embers the human has not selected, and both keepers.
// The ideas are the ones a five-a-side side actually uses: the nearest man
// presses the carrier, the rest get goal-side or offer a passing lane, the
// carrier dribbles at the goal until a presser or a shooting chance makes
// him play the ball, and a keeper minds his line, tracks the ball and
// throws himself at shots.

import { BALL, KICK, PITCH, PLAYER, TEAMS } from './config.js';

const MID_Y = PITCH.y + PITCH.height / 2;
const LEFT = PITCH.x;
const RIGHT = PITCH.x + PITCH.width;

// The goal line a team attacks (where it wants the ball to end up) and the
// one it defends.
export function attackGoalX(team) {
  return TEAMS[team].attack === 1 ? RIGHT : LEFT;
}
export function ownGoalX(team) {
  return TEAMS[team].attack === 1 ? LEFT : RIGHT;
}

function nearestOf(players, x, y, filter = () => true) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (!filter(p)) continue;
    const d = p.distanceTo(x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// A tackle: a defender close to the carrier, off cooldown, wins the ball
// with a probability the match's random source decides. Winning means the
// ball changes owner and the loser needs a moment before he can reply.
export function tryTackle(match, tackler) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner || owner.team === tackler.team) return false;
  if (tackler.tackleTimer > 0) return false;
  if (tackler.distanceTo(owner.x, owner.y) > PLAYER.reach) return false;
  tackler.tackleTimer = PLAYER.tackleCooldown;
  const won = match.random.chance(0.55);
  if (won) {
    ball.owner = tackler;
    owner.tackleTimer = PLAYER.tackleCooldown * 1.4;
    match.sound.thump(300, 0.08, 0.2);
  }
  return won;
}

export class Brains {
  constructor(match) {
    this.match = match;
  }

  // Drive every AI player for one frame. `human` is the player the person
  // is steering (or null in staged scenes); he is skipped here.
  update(dt, human) {
    const match = this.match;
    const ball = match.ball;
    for (const player of match.players) {
      if (player === human) continue;
      if (player.role === 'GK') {
        this.keeper(player, dt);
      } else if (ball.owner === player) {
        this.carry(player, dt);
      } else if (ball.owner && ball.owner.team === player.team) {
        this.support(player, dt);
      } else if (ball.owner) {
        this.defend(player, dt);
      } else {
        this.chaseLoose(player, dt);
      }
    }
  }

  keeper(gk, dt) {
    const match = this.match;
    const ball = match.ball;
    const lineX = ownGoalX(gk.team);
    const guardX = lineX + (lineX === LEFT ? 24 : -24); // just off his line, toward play

    if (ball.owner === gk) {
      // A keeper with the ball in his hands plays it long to a team-mate.
      if (gk.kickTimer <= 0) {
        const target = nearestOf(match.players, ball.x, ball.y, (p) => p.team === gk.team && p.role === 'FW') ??
          nearestOf(match.players, ball.x, ball.y, (p) => p.team === gk.team && p !== gk);
        if (target) {
          ball.strike(gk, target.x - gk.x, target.y - gk.y, 640);
          gk.kickTimer = 1.2;
          match.sound.kick(0.6);
        }
      }
      gk.moveToward(guardX, MID_Y, dt, 0.6);
      return;
    }

    // A shot on its way: if the free ball is close and flying at this goal,
    // dive at the line it will cross.
    const flyingAtMe =
      !ball.owner &&
      ((lineX === LEFT && ball.vx < -240) || (lineX === RIGHT && ball.vx > 240)) &&
      Math.abs(ball.x - lineX) < 300;
    if (flyingAtMe) {
      const time = Math.abs((lineX - ball.x) / ball.vx);
      const crossY = ball.y + ball.vy * time;
      if (crossY > MID_Y - PITCH.goalMouth / 2 - 26 && crossY < MID_Y + PITCH.goalMouth / 2 + 26) {
        gk.moveToward(lineX + (lineX === LEFT ? 6 : -6), crossY, dt, 1, true);
        return;
      }
    }

    // Otherwise: a loose ball on the doorstep is the keeper's to claim;
    // anything else, he shadows the ball's height from just off his line.
    if (!ball.owner && Math.hypot(ball.x - gk.x, ball.y - gk.y) < 120 && Math.abs(ball.x - lineX) < 150) {
      gk.moveToward(ball.x, ball.y, dt, 1, true);
      return;
    }
    const shadowY = MID_Y + (ball.y - MID_Y) * 0.55;
    gk.moveToward(guardX, shadowY, dt, 0.85);
  }

  // The carrier: dribble at the goal, bending away from the nearest presser;
  // shoot in range, pass when closed down and a team-mate is better placed.
  carry(player, dt) {
    const match = this.match;
    const goalX = attackGoalX(player.team);
    const presser = nearestOf(match.players, player.x, player.y, (p) => p.team !== player.team && p.role !== 'GK');
    const distGoal = Math.abs(goalX - player.x);
    const pressed = presser && presser.distanceTo(player.x, player.y) < 74;

    if (player.kickTimer <= 0) {
      if (distGoal < KICK.aiShootRange && match.random.chance(0.85)) {
        this.shoot(player);
        return;
      }
      if (pressed && match.random.chance(0.75)) {
        const mate = this.bestPass(player);
        if (mate) {
          this.pass(player, mate);
          return;
        }
      }
    }

    let targetY = MID_Y + (player.y - MID_Y) * 0.35;
    if (presser) {
      const away = player.y - presser.y;
      targetY = player.y + Math.sign(away || 1) * 120;
      targetY = Math.max(PITCH.y + 40, Math.min(PITCH.y + PITCH.height - 40, targetY));
    }
    const sprint = distGoal > 200 && player.stamina > 25 && !pressed;
    player.moveToward(goalX, targetY, dt, 1, sprint);
  }

  // A team-mate of the carrier: offer a lane — push toward the attacked
  // goal, spread wide of the carrier, stay onside of the halfway clutter.
  support(player, dt) {
    const match = this.match;
    const ball = match.ball;
    const shift = TEAMS[player.team].attack * 120;
    let tx = player.home.x + shift;
    let ty = player.home.y;
    if (player.role === 'DF') {
      tx = player.home.x + shift * 0.4;
      ty = player.home.y + (ball.y - MID_Y) * 0.18;
    } else if (player.role === 'MF') {
      tx = ball.x - TEAMS[player.team].attack * 60;
      ty = ball.y + (player.id % 2 === 0 ? 130 : -130);
    } else if (player.role === 'FW') {
      tx = attackGoalX(player.team) - TEAMS[player.team].attack * 190;
      ty = MID_Y + (ball.y - MID_Y) * 0.5 + (player.id % 2 === 0 ? 60 : -60);
    }
    ty = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.height - 30, ty));
    player.moveToward(tx, ty, dt, 0.8);
  }

  // No ball on our side: the nearest man presses, the next contains
  // goal-side, everyone else falls back toward a shifted home.
  defend(player, dt) {
    const match = this.match;
    const ball = match.ball;
    const owner = ball.owner;
    const mates = match.players.filter((p) => p.team === player.team && p.role !== 'GK');
    const byDistance = [...mates].sort((a, b) => a.distanceTo(owner.x, owner.y) - b.distanceTo(owner.x, owner.y));
    const pressRank = byDistance.indexOf(player);

    if (pressRank === 0) {
      player.moveToward(owner.x, owner.y, dt, 1, player.distanceTo(owner.x, owner.y) > 90);
      tryTackle(match, player);
      return;
    }
    if (pressRank === 1) {
      const goalX = ownGoalX(player.team);
      const tx = owner.x + (goalX - owner.x) * 0.3;
      const ty = owner.y + (MID_Y - owner.y) * 0.25;
      player.moveToward(tx, ty, dt, 0.9);
      return;
    }
    const shift = -TEAMS[player.team].attack * 70;
    player.moveToward(
      player.home.x + shift,
      player.home.y + (ball.y - MID_Y) * 0.22,
      dt,
      0.75,
    );
  }

  // A free ball: the nearest outfield player of each side goes and gets it;
  // the rest hold a shifted home so the pitch keeps its shape.
  chaseLoose(player, dt) {
    const match = this.match;
    const ball = match.ball;
    const mine = nearestOf(match.players, ball.x, ball.y, (p) => p.team === player.team && p.role !== 'GK');
    if (mine === player) {
      player.moveToward(ball.x, ball.y, dt, 1, player.distanceTo(ball.x, ball.y) > 140);
    } else {
      player.moveToward(player.home.x, player.home.y + (ball.y - MID_Y) * 0.15, dt, 0.7);
    }
  }

  // The best pass available to an AI carrier: a team-mate who is forward of
  // the ball (toward the attacked goal) and not smothered by an opponent.
  bestPass(player) {
    const match = this.match;
    const dir = TEAMS[player.team].attack;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of match.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      const progress = (mate.x - player.x) * dir;
      const nearestFoe = nearestOf(match.players, mate.x, mate.y, (p) => p.team !== player.team);
      const space = nearestFoe ? nearestFoe.distanceTo(mate.x, mate.y) : 200;
      const score = progress * 1.2 + space - player.distanceTo(mate.x, mate.y) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  pass(player, mate) {
    const match = this.match;
    const ball = match.ball;
    // Lead the runner a little: aim where he is going, not where he stands.
    const lead = 0.28;
    const tx = mate.x + mate.vx * lead + match.random.spread(14);
    const ty = mate.y + mate.vy * lead + match.random.spread(14);
    ball.strike(player, tx - player.x, ty - player.y, KICK.passSpeed + player.distanceTo(tx, ty) * 0.35);
    player.kickTimer = KICK.aiPassCooldown;
    match.sound.kick(0.4);
  }

  shoot(player) {
    const match = this.match;
    const ball = match.ball;
    const goalX = attackGoalX(player.team);
    // Aim at a corner, away from the keeper's shadow, with a little spread
    // that grows as stamina falls.
    const keeper = match.players.find((p) => p.team !== player.team && p.role === 'GK');
    const farPost = keeper && keeper.y > MID_Y ? MID_Y - PITCH.goalMouth / 2 + 18 : MID_Y + PITCH.goalMouth / 2 - 18;
    const tired = 1 - player.stamina / 200;
    const ty = farPost + match.random.spread(26 * tired + 8);
    ball.strike(player, goalX - player.x, ty - player.y, KICK.shootSpeed * match.random.range(0.86, 1));
    player.kickTimer = 1.1;
    match.sound.kick(1);
  }
}

// Park the dribbled ball just ahead of its owner, in his facing direction,
// a little further ahead the faster he runs — the knock-ahead of a sprint.
export function carryBall(ball) {
  const owner = ball.owner;
  if (!owner) return;
  const speed = owner.speed();
  const gap = BALL.dribbleGap + Math.min(10, speed * 0.03);
  ball.x = owner.x + owner.faceX * gap;
  ball.y = owner.y + owner.faceY * gap;
}
