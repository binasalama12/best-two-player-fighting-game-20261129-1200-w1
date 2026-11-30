// Screenshot scenes: each one plays the real rules forward from a fresh
// world with a fixed seed, steered by the autopilot on both sides, so
// the frame is what a real match looks like and the same seed always
// gives the same frame.
import { PHASE } from './world.js';
import { ST } from './fighter.js';

const STEP = 1; // world.step is one 60fps frame
const IDLE = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false, dashLeft: false, dashRight: false };

/** Set `world` to the named scene and return which screen to draw. */
export function stageShot(name, world) {
  if (name === 'start') return { screen: 'title' };
  world.startMatch(false);
  world.cpu = { a: true, b: true };
  const idle = IDLE;
  const run = (n) => { for (let i = 0; i < n; i++) world.step(idle, idle); };
  if (name === 'special') {
    // Stage a clean projectile flight: fighters far apart, Ash fires an
    // ember fireball, freeze it mid-stage. Still the game's own rules:
    // startSpecial + step() run the real projectile.
    world.startMatch(false);
    world.cpu = { a: true, b: true };
    world.a.x = 300; world.b.x = 980;
    world.a.meter = 100;
    world.a.facing = 1; world.b.facing = -1;
    world.a.startSpecial();
    // The intro lasts 70 frames before fighters update; allow 220.
    for (let i = 0; i < 220; i++) {
      world.step(idle, idle);
      if (world.projectiles.length > 0 && world.projectiles[0].x > 620) break;
    }
    return { screen: 'fight' };
  }
  if (name === 'end') {
    // Fight until a round ends in a KO, then hold the banner frame.
    for (let i = 0; i < 60 * 240; i++) {
      world.step(idle, idle);
      if (world.phase === PHASE.ROUND_END && world.winner) break;
      if (world.phase === PHASE.MATCH_END) break;
    }
    run(50);
    return { screen: 'fight' };
  }
  // play: a mid-fight exchange — run until a hit lands, then a few frames more.
  const hp0 = world.a.hp + world.b.hp;
  for (let i = 0; i < 60 * 30; i++) {
    world.step(idle, idle);
    if (world.a.hp + world.b.hp < hp0) break;
    if (world.phase !== PHASE.FIGHT && world.phase !== PHASE.INTRO) { world.startMatch(false); world.cpu = { a: true, b: true }; }
  }
  run(12);
  return { screen: 'fight' };
}
