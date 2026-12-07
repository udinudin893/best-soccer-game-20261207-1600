// The match: teams, score, clock and the state machine that runs a game of
// Backyard Cup — title, kickoff, open play, the pause after a goal, and
// full time. It owns the players and the ball, drives the human's selected
// Ember from the input, hands everyone else to the brains, and keeps the
// small courtesies of football in order: kickoffs after goals, a clock
// that ends the match, and confetti when the ball crosses the line.

import { Brains, attackGoalX, carryBall, tryTackle } from './ai.js';
import { Ball } from './ball.js';
import { FORMATION, KICK, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { Player } from './players.js';
import { Random } from './random.js';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

export class Match {
  constructor(sound, seed = (Date.now() % 2147483647) + 1) {
    this.sound = sound;
    this.random = new Random(seed);
    this.ball = new Ball();
    this.brains = new Brains(this);
    this.players = [];
    for (let team = 0; team < 2; team++) {
      for (const spot of FORMATION) {
        const fx = TEAMS[team].attack === 1 ? spot.x : 1 - spot.x;
        const kit = spot.role === 'GK' ? { ...TEAMS[team], shirt: TEAMS[team].keeper } : TEAMS[team];
        const player = new Player(
          team,
          kit,
          spot.role,
          PITCH.x + fx * PITCH.width,
          PITCH.y + spot.y * PITCH.height,
        );
        player.faceX = TEAMS[team].attack;
        this.players.push(player);
      }
    }
    this.scores = [0, 0];
    this.clock = 0;
    this.state = 'title'; // 'title' | 'kickoff' | 'play' | 'goal' | 'fulltime'
    this.stateTimer = 0;
    this.kickoffTeam = 0;
    this.controlled = null; // the Ember the human is steering
    this.charge = 0; // shot charge, 0..1, while the human holds shoot
    this.chargingWithMouse = false;
    this.lastGoal = null; // { team, scorer } for the banner and the report
    this.particles = [];
    this.resetForKickoff(0);
  }

  // Put everyone on their formation spots and give the ball to the kicking
  // side's forward on the centre spot.
  resetForKickoff(team) {
    this.kickoffTeam = team;
    for (const player of this.players) player.resetToHome();
    this.ball.place(CENTRE_X, CENTRE_Y);
    const taker = this.players.find((p) => p.team === team && p.role === 'FW');
    taker.x = CENTRE_X - TEAMS[team].attack * 20;
    taker.y = CENTRE_Y;
    taker.faceX = TEAMS[team].attack;
    taker.faceY = 0;
    this.ball.owner = taker;
    carryBall(this.ball);
    this.controlled = this.players.find((p) => p.team === 0 && p.role === 'FW');
  }

  startMatch() {
    this.scores = [0, 0];
    this.clock = 0;
    this.lastGoal = null;
    this.particles = [];
    this.resetForKickoff(0);
    this.state = 'kickoff';
    this.stateTimer = MATCH.kickoffSeconds;
    this.sound.unlock();
    this.sound.whistle(1);
  }

  // One frame of the whole match. `input` is the Input object; in staged
  // screenshot scenes it is null and the match is posed, not played.
  update(dt, input) {
    this.updateParticles(dt);
    switch (this.state) {
      case 'title':
        return;
      case 'kickoff': {
        for (const player of this.players) {
          if (player !== this.ball.owner) player.moveToward(player.home.x, player.home.y, dt, 0.7);
          else player.integrate(dt);
        }
        carryBall(this.ball);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'play';
          this.sound.whistle(1);
        }
        return;
      }
      case 'play': {
        this.clock += dt;
        if (this.clock >= MATCH.lengthSeconds) {
          this.clock = MATCH.lengthSeconds;
          this.state = 'fulltime';
          this.sound.whistle(3);
          return;
        }
        this.updateControl(input);
        this.brains.update(dt, this.controlled);
        this.updateHuman(dt, input);
        this.separatePlayers();
        carryBall(this.ball);
        const event = this.ball.step(dt);
        if (event === 'goal-left' || event === 'goal-right') {
          this.onGoal(event === 'goal-right' ? 0 : 1);
          return;
        }
        if (event === 'post') this.sound.post();
        this.claimLooseBall();
        this.clampPlayers();
        return;
      }
      case 'goal': {
        this.stateTimer -= dt;
        this.ball.settleInNet(this.lastGoal.team === 0 ? 'right' : 'left');
        for (const player of this.players) player.integrate(dt);
        if (this.stateTimer <= 0) {
          this.resetForKickoff(1 - this.lastGoal.team);
          this.state = 'kickoff';
          this.stateTimer = MATCH.kickoffSeconds;
        }
        return;
      }
      case 'fulltime': {
        for (const player of this.players) player.integrate(dt);
        if (input && (input.pressed('KeyR') || input.anyStartPressed())) this.startMatch();
        return;
      }
    }
  }

  onGoal(scoringTeam) {
    this.scores[scoringTeam] += 1;
    const scorer = this.ball.lastTouch === scoringTeam ? this.nearestScorer(scoringTeam) : null;
    this.lastGoal = { team: scoringTeam, scorer: scorer ? scorer.role : 'FW' };
    this.state = 'goal';
    this.stateTimer = MATCH.goalSeconds;
    for (const player of this.players) {
      if (player.team === scoringTeam) player.celebrating = MATCH.goalSeconds;
    }
    this.spawnConfetti(scoringTeam);
    this.sound.cheer();
    this.sound.whistle(1);
  }

  nearestScorer(team) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = p.distanceTo(this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  // The human plays the Embers: control follows the outfield Ember nearest
  // the ball, with a little hysteresis so it does not flicker, and never
  // changes while the current player has the ball.
  updateControl(input) {
    if (!input) return;
    const ball = this.ball;
    if (ball.owner && ball.owner.team === 0) {
      this.controlled = ball.owner;
      return;
    }
    if (this.controlled && this.controlled.role === 'GK') this.controlled = null;
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = p.distanceTo(ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (!this.controlled) {
      this.controlled = best;
    } else if (best && best !== this.controlled) {
      const current = this.controlled.distanceTo(ball.x, ball.y);
      if (bestDist < current - 26) this.controlled = best;
    }
  }

  updateHuman(dt, input) {
    const me = this.controlled;
    if (!me || !input) return;
    const axis = input.axis();
    const sprint = input.sprintHeld() && (axis.x !== 0 || axis.y !== 0);
    me.sprinting = sprint && me.stamina > 4;
    const speed = me.topSpeed(sprint);
    me.steer(axis.x * speed, axis.y * speed, dt);
    me.integrate(dt);

    const ball = this.ball;
    if (ball.owner === me) {
      // Passing: J, or a right-click that names the target area.
      if (input.pressed('KeyJ') || input.mouseRightPressed) {
        const mate = input.mouseRightPressed
          ? this.mateNearestPoint(me, input.mouse.x, input.mouse.y)
          : this.bestPassTarget(me);
        if (mate) this.playPass(me, mate);
      }
      // Shooting: hold K / Space / left mouse to charge, release to fire.
      const holding = input.shootHeld() || input.mouse.down;
      if (holding) {
        this.charge = Math.min(1, this.charge + dt / 0.55);
        this.chargingWithMouse = input.mouse.down && !input.shootHeld();
      } else if (this.charge > 0) {
        this.playShot(me, input);
        this.charge = 0;
      }
    } else {
      this.charge = 0;
      if (ball.owner && ball.owner.team !== 0) tryTackle(this, me);
    }
  }

  mateNearestPoint(me, x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.team !== 0 || p === me || p.role === 'GK') continue;
      const d = p.distanceTo(x, y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  bestPassTarget(me) {
    const dir = TEAMS[0].attack;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.players) {
      if (mate.team !== 0 || mate === me || mate.role === 'GK') continue;
      const progress = (mate.x - me.x) * dir;
      let nearestFoe = Infinity;
      for (const foe of this.players) {
        if (foe.team === 0) continue;
        nearestFoe = Math.min(nearestFoe, foe.distanceTo(mate.x, mate.y));
      }
      const score = progress * 1.2 + nearestFoe - me.distanceTo(mate.x, mate.y) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  playPass(me, mate) {
    const lead = 0.28;
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    this.ball.strike(me, tx - me.x, ty - me.y, KICK.passSpeed + me.distanceTo(tx, ty) * 0.35);
    me.kickTimer = KICK.controlKickCooldown;
    this.sound.kick(0.4);
  }

  playShot(me, input) {
    const goalX = attackGoalX(0);
    let targetY;
    if (this.chargingWithMouse) {
      targetY = input.mouse.y;
    } else {
      const keeper = this.players.find((p) => p.team === 1 && p.role === 'GK');
      targetY = keeper && keeper.y > CENTRE_Y ? CENTRE_Y - PITCH.goalMouth / 2 + 16 : CENTRE_Y + PITCH.goalMouth / 2 - 16;
    }
    const power = KICK.shootChargeMin + (KICK.shootSpeed - KICK.shootChargeMin) * this.charge;
    this.ball.strike(me, goalX - me.x, targetY - me.y + this.random.spread(6), power);
    me.kickTimer = KICK.controlKickCooldown;
    this.sound.kick(0.5 + this.charge * 0.5);
  }

  // A free ball moving slowly enough to control is claimed by the first
  // player to reach it; a keeper who claims it holds it for his punt.
  claimLooseBall() {
    const ball = this.ball;
    if (ball.owner || ball.speed() > 330) return;
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      const d = p.distanceTo(ball.x, ball.y);
      if (d < PLAYER.reach && d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) {
      ball.owner = best;
      ball.lastTouch = best.team;
      if (best.role === 'GK') best.kickTimer = Math.max(best.kickTimer, 0.7);
    }
  }

  // Soft separation so players never stand inside each other, and a clamp
  // that keeps everyone on the grass.
  separatePlayers() {
    const players = this.players;
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (dist > 0.01 && dist < min) {
          const push = ((min - dist) / 2) * 0.6;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  clampPlayers() {
    for (const p of this.players) {
      p.x = Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.width - 8, p.x));
      p.y = Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.height - 8, p.y));
    }
  }

  spawnConfetti(team) {
    const goalX = team === 0 ? PITCH.x + PITCH.width : PITCH.x;
    const colours = [TEAMS[team].shirt, TEAMS[team].trim, '#ffffff', '#ffd94a'];
    for (let i = 0; i < 110; i++) {
      this.particles.push({
        x: goalX + this.random.range(-16, 16),
        y: CENTRE_Y + this.random.range(-90, 90),
        vx: this.random.range(-160, 160) + (team === 0 ? -60 : 60),
        vy: this.random.range(-190, -30),
        size: this.random.range(3, 6.5),
        colour: colours[this.random.int(0, colours.length - 1)],
        rot: this.random.range(0, Math.PI),
        vr: this.random.range(-6, 6),
        life: this.random.range(1.4, 2.4),
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.vy += 300 * dt;
      p.vx *= Math.exp(-0.7 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < PITCH.y + PITCH.height + 30);
  }
}
