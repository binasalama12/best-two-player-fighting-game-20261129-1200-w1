// Ember Clash — match state: two fighters, projectiles, particles, the
// round clock and the screen flow (title -> fight -> roundEnd -> matchEnd).
// Steps are fixed and deterministic; all randomness comes from the seed.

import {
  FIGHTER_DEFS, FLOOR_Y, MOVES, PROJECTILE_LIFE, PROJECTILE_SPEED,
  ROUND_SECONDS, WINS_NEEDED,
} from "./config.js";
import { Fighter } from "./fighter.js";
import { blankInput } from "./input.js";
import { createRng } from "./rng.js";

const BLANK = blankInput();
const ROUND_END_STEPS = 165;

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class World {
  constructor(seed = 7) {
    this.rng = createRng(seed);
    this.fighters = FIGHTER_DEFS.map((def, i) => new Fighter(def, i));
    this.projectiles = [];
    this.particles = [];
    this.screen = "title";
    this.round = 1;
    this.timerFrames = ROUND_SECONDS * 60;
    this.stateT = 0;
    this.time = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.hitstop = 0;
    this.announce = "";
    this.announceT = 0;
    this.roundWinner = null;
    this.winner = null;
    this.lastKo = false;
    this.sound = null; // (name) => void, wired by main
    this.hooks = {
      sound: (name) => this.emitSound(name),
      spawnProjectile: (fighter) => this.spawnProjectile(fighter),
    };
  }

  emitSound(name) {
    if (this.sound) this.sound(name);
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }

  startMatch() {
    for (const f of this.fighters) {
      f.wins = 0;
      f.meter = 0;
    }
    this.round = 1;
    this.winner = null;
    this.beginRound();
    this.emitSound("round");
  }

  beginRound() {
    const keptMeter = this.fighters.map((f) => f.meter);
    this.fighters[0].reset(FIGHTER_DEFS[0].startX, 1);
    this.fighters[1].reset(FIGHTER_DEFS[1].startX, -1);
    this.fighters.forEach((f, i) => {
      f.meter = keptMeter[i];
    });
    this.projectiles = [];
    this.timerFrames = ROUND_SECONDS * 60;
    this.stateT = 0;
    this.hitstop = 0;
    this.roundWinner = null;
    this.lastKo = false;
    this.screen = "fight";
    this.announce = `Round ${this.round}`;
    this.announceT = 75;
  }

  spawnProjectile(fighter) {
    this.projectiles.push({
      owner: fighter.index,
      x: fighter.x + fighter.facing * 46,
      y: fighter.y - 82,
      vx: fighter.facing * PROJECTILE_SPEED,
      damage: MOVES.special.damage,
      life: PROJECTILE_LIFE,
      color: fighter.def.color,
      light: fighter.def.light,
    });
    this.burst(fighter.x + fighter.facing * 40, fighter.y - 82, fighter.def.light, 6, 2.4);
  }

  burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(0.4, 1) * power;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: this.rng.int(12, 26),
        maxLife: 26,
        size: this.rng.range(2, 5),
        color,
      });
    }
  }

  dust(x, y) {
    this.particles.push({
      x: x + this.rng.range(-14, 14), y,
      vx: this.rng.range(-0.7, 0.7), vy: this.rng.range(-0.9, -0.2),
      life: this.rng.int(14, 24), maxLife: 24,
      size: this.rng.range(3, 6), color: "#9a7f63",
    });
  }

  step(inpA, inpB) {
    this.time++;
    this.stateT++;
    this.updateParticles();
    if (this.shake > 0) {
      this.shake *= 0.82;
      if (this.shake < 0.3) this.shake = 0;
      this.shakeX = this.rng.range(-this.shake, this.shake);
      this.shakeY = this.rng.range(-this.shake, this.shake);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.screen === "title" || this.screen === "matchEnd") {
      this.fighters[0].idleStep(this.fighters[1]);
      this.fighters[1].idleStep(this.fighters[0]);
      return;
    }

    if (this.screen === "roundEnd") {
      this.fighters[0].idleStep(this.fighters[1]);
      this.fighters[1].idleStep(this.fighters[0]);
      if (this.stateT >= ROUND_END_STEPS) {
        if (this.winner) {
          this.screen = "matchEnd";
          this.stateT = 0;
        } else {
          this.round++;
          this.beginRound();
          this.emitSound("round");
        }
      }
      return;
    }

    // screen === "fight"
    if (this.announceT > 0) this.announceT--;
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    this.timerFrames--;

    const [a, b] = this.fighters;
    a.update(inpA, b, this.hooks);
    b.update(inpB, a, this.hooks);
    this.separate();
    this.resolveMelee(a, b);
    this.resolveMelee(b, a);
    this.updateProjectiles();

    if (a.state === "walk" && a.onGround && this.time % 9 === 0) this.dust(a.x, FLOOR_Y);
    if (b.state === "walk" && b.onGround && this.time % 9 === 4) this.dust(b.x, FLOOR_Y);

    if (this.screen === "fight" && this.timerFrames <= 0) {
      const winner = a.health === b.health ? null : a.health > b.health ? a : b;
      this.endRound(winner, false);
    }
  }

  separate() {
    const [a, b] = this.fighters;
    if (a.downed || b.downed) return;
    const minGap = 46;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && Math.abs(a.y - b.y) < 60) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
    }
  }

  resolveMelee(attacker, defender) {
    if (attacker.moveHitDone || defender.downed) return;
    const box = attacker.attackBox();
    if (!box) return;
    if (!overlap(box, defender.bodyRect())) return;
    attacker.moveHitDone = true;
    this.applyHit(attacker.move, attacker, defender, box.x + box.w / 2, box.y + box.h / 2);
  }

  applyHit(move, attacker, defender, atX, atY) {
    const result = defender.takeHit(move, attacker);
    const color = result.blocked ? "#cfe8ff" : defender.def.light;
    this.burst(atX, atY, color, result.blocked ? 6 : 12, result.blocked ? 2 : 3.4);
    this.shake = result.blocked ? 2.5 : 5;
    this.hitstop = result.blocked ? 2 : 5; // a clean hit freezes a beat longer
    this.emitSound(result.blocked ? "block" : "hit");
    if (result.ko) this.endRound(attacker, true);
  }

  updateProjectiles() {
    const alive = [];
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.life--;
      if (this.rng.chance(0.5)) {
        this.particles.push({
          x: p.x, y: p.y + this.rng.range(-5, 5),
          vx: -p.vx * 0.06, vy: this.rng.range(-0.3, 0.3),
          life: 12, maxLife: 12, size: this.rng.range(2, 4), color: p.light,
        });
      }
      const foe = this.fighters[1 - p.owner];
      const owner = this.fighters[p.owner];
      const orb = { x: p.x - 13, y: p.y - 13, w: 26, h: 26 };
      let consumed = p.life <= 0 || p.x < -30 || p.x > 1310;
      if (!consumed && !foe.downed && overlap(orb, foe.bodyRect())) {
        const asMove = { damage: p.damage, knockback: MOVES.special.knockback, meterGain: 0 };
        this.applyHit(asMove, owner, foe, p.x, p.y);
        consumed = true;
      }
      if (!consumed) alive.push(p);
    }
    this.projectiles = alive;
  }

  endRound(winner, byKo) {
    if (this.screen !== "fight") return;
    this.roundWinner = winner;
    this.lastKo = byKo;
    if (winner) winner.wins++;
    this.winner = winner && winner.wins >= WINS_NEEDED ? winner : null;
    this.announce = byKo ? "K.O.!" : winner ? `Time — ${winner.name} takes it` : "Draw";
    this.announceT = ROUND_END_STEPS;
    this.screen = "roundEnd";
    this.stateT = 0;
    this.projectiles = [];
    if (byKo) this.emitSound("ko");
  }

  updateParticles() {
    const alive = [];
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life--;
      if (p.life > 0) alive.push(p);
    }
    this.particles = alive;
  }
}
