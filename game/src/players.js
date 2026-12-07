// A footballer: position and velocity with simple acceleration physics, a
// facing direction the renderer draws, and a stamina tank that sprinting
// drains and jogging refills — a tired player's top speed fades, which is
// what makes pressing a choice instead of a habit. Each player also knows
// its formation home, the spot the AI returns it to when play is elsewhere.

import { PLAYER } from './config.js';

let nextId = 1;

export class Player {
  constructor(team, kit, role, homeX, homeY) {
    this.id = nextId++;
    this.team = team; // index into TEAMS
    this.kit = kit; // the team's kit colours (keeper uses the keeper colour)
    this.role = role; // 'GK' | 'DF' | 'MF' | 'FW'
    this.home = { x: homeX, y: homeY };
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team === 0 ? 1 : -1; // unit-ish facing, used for the kit trim
    this.faceY = 0;
    this.stamina = PLAYER.staminaMax;
    this.sprinting = false;
    this.tackleTimer = 0; // seconds until this player can win the ball again
    this.kickTimer = 0; // seconds until this player can play the ball again
    this.celebrating = 0; // seconds of arms-up celebration left (render only)
  }

  resetToHome() {
    this.x = this.home.x;
    this.y = this.home.y;
    this.vx = 0;
    this.vy = 0;
    this.stamina = Math.max(this.stamina, 60);
  }

  distanceTo(x, y) {
    return Math.hypot(x - this.x, y - this.y);
  }

  // Top speed right now: sprinting is faster but drains the tank, and a
  // player under the tired line loses the top of both gears.
  topSpeed(sprint) {
    const tired = this.stamina < PLAYER.tiredBelow;
    const scale = tired ? 0.62 + (this.stamina / PLAYER.tiredBelow) * 0.38 : 1;
    return (sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * scale;
  }

  // Steer toward a target point at a share of top speed. The AI and the
  // human both drive players through this one door so movement feels the
  // same whoever is in charge.
  moveToward(tx, ty, dt, effort = 1, sprint = false) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const speed = this.topSpeed(sprint) * effort;
      const want = Math.min(speed, (dist / Math.max(dt, 0.001)) * 0.9);
      this.steer((dx / dist) * want, (dy / dist) * want, dt);
      this.faceX = dx / dist;
      this.faceY = dy / dist;
    } else {
      this.steer(0, 0, dt);
    }
    this.sprinting = sprint && dist > 8 && this.stamina > 4;
    this.integrate(dt);
  }

  // Direct velocity control for the human's player: accel toward a desired
  // velocity, with friction doing the stopping when there is no input.
  steer(wantVx, wantVy, dt) {
    const maxDelta = PLAYER.accel * dt;
    const dx = wantVx - this.vx;
    const dy = wantVy - this.vy;
    const delta = Math.hypot(dx, dy);
    if (delta > maxDelta) {
      this.vx += (dx / delta) * maxDelta;
      this.vy += (dy / delta) * maxDelta;
    } else {
      this.vx = wantVx;
      this.vy = wantVy;
    }
    if (wantVx !== 0 || wantVy !== 0) {
      const len = Math.hypot(wantVx, wantVy);
      this.faceX = wantVx / len;
      this.faceY = wantVy / len;
    }
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    } else {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaRegen * dt);
    }
    if (this.tackleTimer > 0) this.tackleTimer -= dt;
    if (this.kickTimer > 0) this.kickTimer -= dt;
    if (this.celebrating > 0) this.celebrating -= dt;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }
}
