// Keyboard + mouse input. Two players share one keyboard; the mouse
// clicks the title-screen buttons. Keys are read by `code`, so layout
// does not matter. A double-tap of a direction key within 15 frames is
// reported as a dash for that frame.
import { KEYS } from './config.js';
const down = new Set();
const pressed = new Set();
const lastTap = new Map(); // code -> frame of the previous fresh press
let frameNo = 0;
const dashes = new Set(); // codes double-tapped on this frame
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      pressed.add(e.code);
      const prev = lastTap.get(e.code);
      if (prev !== undefined && frameNo - prev <= 15) dashes.add(e.code);
      lastTap.set(e.code, frameNo);
    }
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.clicked = true;
  });
}
export function isDown(code) { return down.has(code); }
export function wasPressed(code) { return pressed.has(code); }
export function endFrame() { pressed.clear(); dashes.clear(); mouse.clicked = false; frameNo += 1; }
/** Read the held movement/attack state of one player ('p1' | 'p2'). */
export function readPlayer(which) {
  const k = KEYS[which];
  return {
    left: down.has(k.left),
    right: down.has(k.right),
    jump: pressed.has(k.jump),
    block: down.has(k.block),
    jab: pressed.has(k.jab),
    kick: pressed.has(k.kick),
    special: pressed.has(k.special),
    dashLeft: dashes.has(k.left),
    dashRight: dashes.has(k.right),
  };
}
export function anyKey() { return pressed.size > 0; }
