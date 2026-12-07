// Backyard Cup — the boot and the heartbeat. This module wires the page
// together: it sizes the canvas to the window, then either poses a staged
// screenshot scene (when the page is opened with ?shot=..., see shots.js)
// or runs the match at sixty frames a second — input in, match forward,
// renderer out.

import { Sound } from './audio.js';
import { CANVAS } from './config.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { Renderer } from './render.js';
import { readShotRequest, stageScene } from './shots.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const sound = new Sound();
const renderer = new Renderer(ctx);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS.width, window.innerHeight / CANVAS.height);
  canvas.style.width = `${Math.floor(CANVAS.width * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = readShotRequest();
if (shot) {
  // A staged scene: pose it, let any particles settle a few frames so the
  // picture is alive, draw once, and tell the camera we are ready.
  const match = new Match(sound, shot.seed);
  const { settleFrames } = stageScene(match, shot.name);
  for (let i = 0; i < settleFrames; i++) match.updateParticles(1 / 60);
  renderer.draw(match);
  window.__shotReady = true;
} else {
  const input = new Input(canvas);
  const match = new Match(sound);
  window.__match = match; // a handle for automated playtests
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (match.state === 'title' && input.anyStartPressed()) match.startMatch();
    match.update(dt, input);
    renderer.draw(match);
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
