// Ember Clash — bootstrap: wire world, renderer, input and sound together.
// With a ?shot= parameter the page stages one deterministic frame instead
// of running the live loop, which is how the screenshots are taken.

import { SoundBank } from "./audio.js";
import { STEP } from "./config.js";
import { Input } from "./input.js";
import { Renderer } from "./render.js";
import { readShotParams, stageScene } from "./shots.js";
import { World } from "./world.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = readShotParams();

const world = new World(params.seed);
const renderer = new Renderer();
const input = new Input();
const sound = new SoundBank();

world.sound = (name) => sound.play(name);
input.attach();
window.addEventListener("keydown", () => sound.unlock());
window.addEventListener("pointerdown", () => sound.unlock());

if (params.shot) {
  stageScene(world, params.shot);
  renderer.draw(ctx, world);
} else {
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let delta = (now - last) / 1000;
    last = now;
    if (delta > 0.25) delta = 0.25; // a stalled tab must not fast-forward
    accumulator += delta;

    let steps = 0;
    while (accumulator >= STEP && steps < 5) { // cap catch-up steps per frame
      steps++;
      const one = input.snapshot(0);
      const two = input.snapshot(1);
      if (one.mutePressed) sound.toggleMute();
      if (one.startPressed) {
        sound.unlock();
        sound.play("count");
        if (world.screen === "title" || world.screen === "matchEnd") {
          world.startMatch();
        }
      }
      world.step(one, two);
      input.endStep();
      accumulator -= STEP;
    }
    if (accumulator >= STEP) accumulator = 0; // drop backlog rather than spiral
    renderer.draw(ctx, world);
  }

  requestAnimationFrame(frame);
}
