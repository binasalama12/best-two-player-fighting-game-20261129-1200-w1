// Ember Clash — deterministic staging for screenshots.
// Reads ?shot= and ?seed= from the page URL and rehearses a scene with
// scripted inputs, so a given seed always produces the same frame.

import { blankInput } from "./input.js";

export function readShotParams() {
  const query = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(query.get("seed") || "7", 10);
  return {
    shot: query.get("shot"),
    seed: Number.isFinite(seed) ? seed : 7,
  };
}

// A tiny choreography: at a given step index, which buttons are "held".
function scripted(step, plan) {
  const inp = blankInput();
  for (const [from, to, action] of plan) {
    if (step >= from && step < to) inp[action] = true;
    if (step === from && action.endsWith("Pressed")) inp[action] = true;
  }
  return inp;
}

const PRESS = (action) => action; // readability helper for plans below

function runSteps(world, steps, planA, planB) {
  for (let i = 0; i < steps; i++) {
    world.step(scripted(i, planA), scripted(i, planB));
  }
}

export function stageScene(world, shot) {
  if (shot === "start") {
    // Title screen over the idle courtyard; a few steps settle the lanterns.
    runSteps(world, 24, [], []);
    return;
  }

  if (shot === "play") {
    world.startMatch();
    // Both fighters close in, trade a jab and a kick, then Ash jabs again
    // right at the end so the frozen frame catches an active strike.
    runSteps(world, 156,
      [[0, 60, "right"], [68, 69, PRESS("jabPressed")], [100, 101, PRESS("kickPressed")]],
      [[0, 54, "left"], [78, 79, PRESS("kickPressed")], [118, 146, "block"]]);
    const jabA = blankInput();
    jabA.jabPressed = true;
    world.step(jabA, blankInput());
    // Long enough for the hit flash to fade, short enough that Gale is
    // still reeling from the jab when the frame freezes.
    for (let i = 0; i < 18; i++) world.step(blankInput(), blankInput());
    return;
  }

  if (shot === "special") {
    world.startMatch();
    const [ash, gale] = world.fighters;
    ash.meter = 100;
    ash.x = 330;
    gale.x = 950;
    runSteps(world, 18, [], [[0, 18, "left"]]);
    const cast = blankInput();
    cast.specialPressed = true;
    world.step(cast, blankInput());
    // Startup plus a short flight: the orb should be mid-courtyard, lit.
    for (let i = 0; i < 34 && world.projectiles.length === 0; i++) world.step(blankInput(), blankInput());
    for (let i = 0; i < 22; i++) world.step(blankInput(), blankInput());
    return;
  }

  if (shot === "end") {
    world.startMatch();
    const [ash, gale] = world.fighters;
    ash.wins = 1; // match point
    gale.health = 5; // one clean jab ends it
    ash.x = 700;
    gale.x = 792;
    const jab = blankInput();
    jab.jabPressed = true;
    world.step(jab, blankInput());
    for (let i = 0; i < 14; i++) world.step(blankInput(), blankInput());
    // Ride through the round-end pause into the winner screen.
    for (let i = 0; i < 200 && world.screen !== "matchEnd"; i++) {
      world.step(blankInput(), blankInput());
    }
    for (let i = 0; i < 12; i++) world.step(blankInput(), blankInput());
    return;
  }

  // Unknown scene name: fall back to the title screen.
  runSteps(world, 12, [], []);
}
