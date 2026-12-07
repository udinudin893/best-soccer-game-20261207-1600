// The ball: position, velocity, rolling friction, and the boundary rules of
// the pitch. The ball bounces off the touchlines and off the goal lines
// outside the mouth, rattles off the two posts of each goal, and reports a
// goal when it crosses a goal line between the posts. A player who owns the
// ball dribbles it: the match parks it just ahead of its owner each frame,
// so this class only integrates free balls.

import { BALL, PITCH } from './config.js';

const LEFT = PITCH.x;
const RIGHT = PITCH.x + PITCH.width;
const TOP = PITCH.y;
const BOTTOM = PITCH.y + PITCH.height;
const MID_Y = PITCH.y + PITCH.height / 2;
const MOUTH_HALF = PITCH.goalMouth / 2;

export class Ball {
  constructor() {
    this.x = PITCH.x + PITCH.width / 2;
    this.y = MID_Y;
    this.vx = 0;
    this.vy = 0;
    this.owner = null; // the player dribbling it, or null while it rolls free
    this.lastTouch = null; // team index of the last player to play it
    this.spin = 0; // just for the render: how fast the pattern rolls
  }

  place(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.owner = null;
  }

  // Send the ball off with a direction and a speed (a pass, a shot, a
  // clearance). `from` is the player playing it, for lastTouch and sound.
  strike(from, dirX, dirY, speed) {
    const len = Math.hypot(dirX, dirY) || 1;
    this.vx = (dirX / len) * speed;
    this.vy = (dirY / len) * speed;
    this.owner = null;
    if (from) this.lastTouch = from.team;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Advance a free ball by dt seconds. Returns an event string when
  // something the match cares about happens: 'goal-left' (the ball crossed
  // the left line inside the mouth, so the right-attacking side scored),
  // 'goal-right', 'post', 'wall', or null.
  step(dt) {
    if (this.owner) {
      // Dribbling: the owner carries it; the match positions it each frame.
      this.vx = 0;
      this.vy = 0;
      return null;
    }
    let event = null;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const decay = Math.exp(-BALL.friction * dt);
    this.vx *= decay;
    this.vy *= decay;
    if (this.speed() < 6) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += this.speed() * dt * 0.06;

    // Posts: four circles at the ends of the two goal mouths.
    for (const px of [LEFT, RIGHT]) {
      for (const py of [MID_Y - MOUTH_HALF, MID_Y + MOUTH_HALF]) {
        const dx = this.x - px;
        const dy = this.y - py;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL.radius + 4;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.x = px + nx * minDist;
          this.y = py + ny * minDist;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= (1 + BALL.postBounce) * dot * nx;
            this.vy -= (1 + BALL.postBounce) * dot * ny;
            event = 'post';
          }
        }
      }
    }

    // Touchlines (top and bottom) always bounce.
    if (this.y < TOP + BALL.radius) {
      this.y = TOP + BALL.radius;
      this.vy = Math.abs(this.vy) * BALL.wallBounce;
      event = event ?? 'wall';
    } else if (this.y > BOTTOM - BALL.radius) {
      this.y = BOTTOM - BALL.radius;
      this.vy = -Math.abs(this.vy) * BALL.wallBounce;
      event = event ?? 'wall';
    }

    // Goal lines: inside the mouth is a goal (or the net, once scored the
    // match stops the ball); outside it the ball bounces back into play.
    if (this.x < LEFT - BALL.radius) {
      if (this.y > MID_Y - MOUTH_HALF && this.y < MID_Y + MOUTH_HALF) {
        return 'goal-left';
      }
      this.x = LEFT - BALL.radius;
      this.vx = Math.abs(this.vx) * BALL.wallBounce;
      event = event ?? 'wall';
    } else if (this.x > RIGHT + BALL.radius) {
      if (this.y > MID_Y - MOUTH_HALF && this.y < MID_Y + MOUTH_HALF) {
        return 'goal-right';
      }
      this.x = RIGHT + BALL.radius;
      this.vx = -Math.abs(this.vx) * BALL.wallBounce;
      event = event ?? 'wall';
    } else if (this.x < LEFT + BALL.radius && !this.inMouth()) {
      this.x = LEFT + BALL.radius;
      this.vx = Math.abs(this.vx) * BALL.wallBounce;
      event = event ?? 'wall';
    } else if (this.x > RIGHT - BALL.radius && !this.inMouth()) {
      this.x = RIGHT - BALL.radius;
      this.vx = -Math.abs(this.vx) * BALL.wallBounce;
      event = event ?? 'wall';
    }
    return event;
  }

  inMouth() {
    return this.y > MID_Y - MOUTH_HALF && this.y < MID_Y + MOUTH_HALF;
  }

  // Keep a scored ball from rolling through the net forever: once the match
  // calls this during the celebration, the ball settles inside the goal box.
  settleInNet(side) {
    const lineX = side === 'left' ? LEFT : RIGHT;
    const depth = PITCH.goalDepth - BALL.radius - 2;
    this.x = side === 'left' ? lineX - depth : lineX + depth;
    this.vx = 0;
    this.vy = 0;
    this.y = Math.min(BOTTOM - 20, Math.max(TOP + 20, this.y));
  }
}
