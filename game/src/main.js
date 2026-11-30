// Ember Clash — entry point. Owns the screen state (title / how / fight),
// the fixed-timestep loop, pause/mute/rematch keys, and the ?shot=
// scenes the screenshots are taken from. M now mutes on every screen,
// not only mid-fight.
import { CANVAS_W, CANVAS_H } from './config.js';
import { World } from './world.js';
import { initInput, readPlayer, wasPressed, anyKey, mouse, endFrame, isDown } from './input.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import { drawWorld, drawTitle, drawHow, drawPaused } from './render.js';
import { stageShot } from './shots.js';

window.__errs = [];
window.addEventListener('error', (e) => window.__errs.push(String(e.message || e.error)));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W; canvas.height = CANVAS_H;
initInput(canvas);

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);
const world = new World(seed);
let screen = 'title';
let paused = false;
let buttons = [];
let t = 0;

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
}

function startMatch(vsCpu) {
  ensureAudio();
  world.startMatch(vsCpu);
  screen = 'fight';
  paused = false;
  sfx.select();
}
function backToTitle() {
  screen = 'title';
  paused = false;
  world.reset(seed);
}
function stepTitle() {
  if (wasPressed('KeyM')) { ensureAudio(); toggleMute(); return; }
  if (mouse.clicked) {
    for (const b of buttons) {
      if (mouse.clickX > 390 && mouse.clickX < 890 && mouse.clickY > b.y && mouse.clickY < b.y + 56) {
        if (b.id === '2p') startMatch(false);
        else if (b.id === 'cpu') startMatch(true);
        else if (b.id === 'how') { screen = 'how'; sfx.select(); }
        return;
      }
    }
  }
  if (wasPressed('Digit1')) startMatch(false);
  if (wasPressed('Digit2')) startMatch(true);
  if (wasPressed('Digit3') || wasPressed('KeyH')) { screen = 'how'; sfx.select(); }
  if (wasPressed('Enter')) startMatch(false);
}
function stepFight() {
  if (wasPressed('KeyP')) { paused = !paused; return; }
  if (paused) return;
  if (wasPressed('KeyM')) { toggleMute(); return; }
  if (wasPressed('KeyR') && world.phase === 'match_end') { startMatch(world.cpu.b); return; }
  if (wasPressed('Escape')) { backToTitle(); return; }
  const ia = readPlayer('p1');
  const ib = readPlayer('p2');
  world.step(ia, ib);
}
function frame() {
  t += 1;
  if (!shotName) {
    if (screen === 'title') stepTitle();
    else if (screen === 'how') { if (mouse.clicked || anyKey()) { screen = 'title'; } }
    else if (screen === 'fight') stepFight();
  }
  if (screen === 'title') buttons = drawTitle(ctx, world, t, mouse) || [];
  else if (screen === 'how') drawHow(ctx);
  else {
    drawWorld(ctx, world, t);
    if (paused) drawPaused(ctx);
  }
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
