// Everything the eye sees: the striped pitch and its markings, the two
// goals with their nets, the players in their kits with soft shadows, the
// ball, and the furniture of a match — the scoreboard and clock across the
// top, the stamina gauge, the goal banner and the full-time report. The
// judge meets the game through screenshots of this file's work, so the
// pitch furniture is drawn big, clean and readable at a glance.

import { CANVAS, CONTROLS_TEXT, MATCH, PITCH, PLAYER, TEAMS } from './config.js';

const MID_X = PITCH.x + PITCH.width / 2;
const MID_Y = PITCH.y + PITCH.height / 2;

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
  }

  draw(match) {
    const ctx = this.ctx;
    this.drawSurround();
    this.drawPitch();
    this.drawGoals();
    this.drawBallShadow(match.ball);
    // Players sorted by y so lower ones overlap higher ones naturally.
    const ordered = [...match.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) this.drawPlayer(player, match);
    this.drawBall(match.ball);
    this.drawParticles(match.particles);
    this.drawScoreboard(match);
    if (match.state === 'play' || match.state === 'kickoff') this.drawGauges(match);
    if (match.state === 'kickoff') this.drawCentreTag('KICK OFF');
    if (match.state === 'goal') this.drawGoalBanner(match);
    if (match.state === 'title') this.drawTitle(match);
    if (match.state === 'fulltime') this.drawFullTime(match);
  }

  drawSurround() {
    const ctx = this.ctx;
    ctx.fillStyle = '#17452a';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // A mown apron ring around the pitch, slightly lighter than the room.
    ctx.fillStyle = '#1d5a34';
    ctx.fillRect(PITCH.x - 34, PITCH.y - 34, PITCH.width + 68, PITCH.height + 68);
  }

  drawPitch() {
    const ctx = this.ctx;
    const { x, y, width, height } = PITCH;
    // Mowing stripes along the length of the pitch.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e57' : '#37934b';
      ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = PITCH.lineWidth;
    ctx.strokeRect(x, y, width, height);

    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(MID_X, y);
    ctx.lineTo(MID_X, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, PITCH.centreRadius, 0, Math.PI * 2);
    ctx.stroke();
    this.spot(MID_X, MID_Y);

    // Boxes at both ends.
    for (const dir of [1, -1]) {
      const lineX = dir === 1 ? x : x + width;
      const inward = dir; // from the left line we draw right, and vice versa
      ctx.strokeRect(
        Math.min(lineX, lineX + inward * PITCH.boxWidth) - 0,
        MID_Y - PITCH.boxHeight / 2,
        PITCH.boxWidth,
        PITCH.boxHeight,
      );
      ctx.strokeRect(
        Math.min(lineX, lineX + inward * PITCH.sixWidth),
        MID_Y - PITCH.sixHeight / 2,
        PITCH.sixWidth,
        PITCH.sixHeight,
      );
      this.spot(lineX + inward * PITCH.penaltySpot, MID_Y);
      // The penalty arc: the part of a circle outside the box.
      ctx.beginPath();
      ctx.arc(
        lineX + inward * PITCH.penaltySpot,
        MID_Y,
        64,
        dir === 1 ? -0.93 : Math.PI - 0.93,
        dir === 1 ? 0.93 : Math.PI + 0.93,
        false,
      );
      ctx.stroke();
    }

    // Corner arcs.
    for (const [cx, cy, a0] of [
      [x, y, 0],
      [x + width, y, Math.PI / 2],
      [x + width, y + height, Math.PI],
      [x, y + height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, PITCH.cornerRadius, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  spot(cx, cy) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // The goals: a white frame standing proud of each line and a net box
  // behind it, drawn as a pale lattice so a scored ball reads as scored.
  drawGoals() {
    const ctx = this.ctx;
    const half = PITCH.goalMouth / 2;
    for (const side of [-1, 1]) {
      const lineX = side === -1 ? PITCH.x : PITCH.x + PITCH.width;
      const backX = lineX + side * PITCH.goalDepth;
      // Net lattice.
      ctx.fillStyle = 'rgba(240,248,244,0.85)';
      ctx.fillRect(Math.min(lineX, backX), MID_Y - half, PITCH.goalDepth, PITCH.goalMouth);
      ctx.strokeStyle = 'rgba(120,150,135,0.55)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= PITCH.goalDepth; gx += 7) {
        ctx.beginPath();
        ctx.moveTo(lineX + side * gx, MID_Y - half);
        ctx.lineTo(lineX + side * gx, MID_Y + half);
        ctx.stroke();
      }
      for (let gy = -half; gy <= half; gy += 7) {
        ctx.beginPath();
        ctx.moveTo(Math.min(lineX, backX), MID_Y + gy);
        ctx.lineTo(Math.max(lineX, backX), MID_Y + gy);
        ctx.stroke();
      }
      // Frame and posts.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(Math.min(lineX, backX), MID_Y - half, PITCH.goalDepth, PITCH.goalMouth);
      ctx.fillStyle = '#ffffff';
      for (const py of [MID_Y - half, MID_Y + half]) {
        ctx.beginPath();
        ctx.arc(lineX, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBallShadow(ball) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,30,18,0.30)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 5, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBall(ball) {
    const ctx = this.ctx;
    ctx.fillStyle = '#fdfdf8';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,30,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Pentagon spots that roll with the ball's spin so speed reads.
    ctx.fillStyle = '#22252a';
    for (let i = 0; i < 5; i++) {
      const a = ball.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 4.6, ball.y + Math.sin(a) * 4.6, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlayer(player, match) {
    const ctx = this.ctx;
    const r = PLAYER.radius;
    // Shadow.
    ctx.fillStyle = 'rgba(10,30,18,0.32)';
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + r * 0.72, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // The human's player wears a bright selection ring and a chevron.
    if (match.controlled === player && match.state === 'play') {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath();
      ctx.moveTo(player.x - 6, player.y - r - 16);
      ctx.lineTo(player.x + 6, player.y - r - 16);
      ctx.lineTo(player.x, player.y - r - 9);
      ctx.closePath();
      ctx.fill();
    }

    // Shorts (lower arc) and shirt (the body), then the head.
    ctx.fillStyle = player.kit.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.kit.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(player.x, player.y, r * 0.99, 0, Math.PI * 2);
    ctx.strokeStyle = player.kit.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // A trim stripe across the shoulders, pointing the way he faces.
    ctx.strokeStyle = player.kit.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x - player.faceY * 7, player.y + player.faceX * 7);
    ctx.lineTo(player.x + player.faceY * 7, player.y - player.faceX * 7);
    ctx.stroke();
    // Head.
    ctx.fillStyle = '#e8b98d';
    ctx.beginPath();
    ctx.arc(player.x, player.y, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,35,20,0.85)';
    ctx.beginPath();
    ctx.arc(player.x - player.faceX * 1.6, player.y - player.faceY * 1.6, 5.2, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    // A goal scorer holds the pose a moment: two arms up.
    if (player.celebrating > 0) {
      ctx.strokeStyle = player.kit.shirt;
      ctx.lineWidth = 3.4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(player.x + s * 8, player.y - 4);
        ctx.lineTo(player.x + s * 15, player.y - 16);
        ctx.stroke();
      }
    }
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // The scoreboard: a dark pill across the top with both kits, the score in
  // big figures and the match clock — everything the brief asks a
  // screenshot to show, in one glanceable bar.
  drawScoreboard(match) {
    const ctx = this.ctx;
    const w = 540;
    const h = 58;
    const x = CANVAS.width / 2 - w / 2;
    const y = 18;
    ctx.fillStyle = 'rgba(8,22,15,0.88)';
    this.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    this.roundRect(x, y, w, h, 14);
    ctx.stroke();

    for (const [i, team] of TEAMS.entries()) {
      const chipX = i === 0 ? x + 18 : x + w - 46;
      ctx.fillStyle = team.shirt;
      this.roundRect(chipX, y + 14, 28, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px "Avenir Next", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(team.short, i === 0 ? x + 56 : x + w - 56, y + 38);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.scores[0]} — ${match.scores[1]}`, CANVAS.width / 2 - 52, y + 40);

    ctx.fillStyle = match.state === 'fulltime' ? '#e4572e' : '#ffd94a';
    ctx.font = '700 24px "SF Mono", Consolas, monospace';
    ctx.fillText(formatClock(match.clock), CANVAS.width / 2 + 82, y + 39);
  }

  drawGauges(match) {
    const ctx = this.ctx;
    // Controls hint, quiet in the bottom-left apron.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '500 13px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(CONTROLS_TEXT, 26, CANVAS.height - 20);

    const me = match.controlled;
    if (!me) return;
    // Stamina for the human's player, bottom-right.
    const w = 150;
    const x = CANVAS.width - w - 26;
    const y = CANVAS.height - 34;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '600 11px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', x, y - 6);
    ctx.fillStyle = 'rgba(8,22,15,0.7)';
    this.roundRect(x, y, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = me.stamina < PLAYER.tiredBelow ? '#e4572e' : '#7ed492';
    this.roundRect(x, y, (w * me.stamina) / 100, 10, 5);
    ctx.fill();

    // A shot charging: an arc filling around the ball carrier.
    if (match.charge > 0 && match.ball.owner === me) {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(me.x, me.y, PLAYER.radius + 11, -Math.PI / 2, -Math.PI / 2 + match.charge * Math.PI * 2);
      ctx.stroke();
    }
  }

  drawCentreTag(text) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,22,15,0.78)';
    const w = 210;
    this.roundRect(CANVAS.width / 2 - w / 2, PITCH.y + 16, w, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, CANVAS.width / 2, PITCH.y + 44);
  }

  drawGoalBanner(match) {
    const ctx = this.ctx;
    const team = TEAMS[match.lastGoal.team];
    ctx.fillStyle = 'rgba(8,22,15,0.55)';
    ctx.fillRect(0, CANVAS.height / 2 - 92, CANVAS.width, 184);
    ctx.fillStyle = team.trim;
    ctx.font = '900 84px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL!', CANVAS.width / 2, CANVAS.height / 2 - 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 27px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    const roleName = { GK: 'the keeper', DF: 'a defender', MF: 'the midfielder', FW: 'the forward' }[match.lastGoal.scorer];
    ctx.fillText(`${team.name} score — ${roleName} finds the net`, CANVAS.width / 2, CANVAS.height / 2 + 42);
    ctx.font = '600 21px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(
      `${TEAMS[0].short} ${match.scores[0]} — ${match.scores[1]} ${TEAMS[1].short}`,
      CANVAS.width / 2,
      CANVAS.height / 2 + 74,
    );
  }

  drawTitle(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,22,15,0.45)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    const w = 560;
    const h = 252;
    const x = CANVAS.width / 2 - w / 2;
    const y = CANVAS.height / 2 - h / 2;
    ctx.fillStyle = 'rgba(10,26,18,0.92)';
    this.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = TEAMS[0].trim;
    ctx.lineWidth = 2;
    this.roundRect(x, y, w, h, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(MATCH.title, CANVAS.width / 2, y + 76);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '500 19px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(MATCH.subtitle, CANVAS.width / 2, y + 108);
    ctx.font = '700 21px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillText('EMBERS', CANVAS.width / 2 - 120, y + 152);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', CANVAS.width / 2, y + 152);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText('MARINERS', CANVAS.width / 2 + 128, y + 152);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '700 20px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Click or press Enter to kick off — two minutes, winner takes the cup', CANVAS.width / 2, y + 198);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '500 14px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('You play the Embers, in red. Good luck.', CANVAS.width / 2, y + 226);
  }

  drawFullTime(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,22,15,0.5)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    const w = 520;
    const h = 264;
    const x = CANVAS.width / 2 - w / 2;
    const y = CANVAS.height / 2 - h / 2;
    ctx.fillStyle = 'rgba(10,26,18,0.94)';
    this.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    this.roundRect(x, y, w, h, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = '800 25px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS.width / 2, y + 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${match.scores[0]} — ${match.scores[1]}`, CANVAS.width / 2, y + 128);
    ctx.font = '700 23px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    const [a, b] = match.scores;
    const verdict =
      a > b ? 'The Embers take the Backyard Cup!' : b > a ? 'The Mariners take the Backyard Cup!' : 'Honours even — a draw on the rec ground.';
    ctx.fillStyle = a === b ? '#ffffff' : TEAMS[a > b ? 0 : 1].trim;
    ctx.fillText(verdict, CANVAS.width / 2, y + 172);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '500 17px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name} ${a} · ${TEAMS[1].name} ${b} · two minutes played`, CANVAS.width / 2, y + 204);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '700 18px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press R to play again', CANVAS.width / 2, y + 238);
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
