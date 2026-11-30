// World: the match. Owns both fighters, projectiles, particles,
// the round timer, best-of-3 rounds, and the autopilot AI that plays
// either side (CPU opponent, and the deterministic demo for shots).
// This build: longer hitstop on clean hits, denser sparks, and the
// autopilot occasionally dashes in instead of only walking.
import { FIGHTERS, ROUND_TIME, ROUNDS_TO_WIN, FLOOR_Y } from './config.js';
import { Fighter, ST } from './fighter.js';
import { mulberry32, chance } from './rng.js';
import { sfx } from './audio.js';

export const PHASE = { INTRO: 'intro', FIGHT: 'fight', ROUND_END: 'round_end', MATCH_END: 'match_end' };
const NO_INPUT = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false, dashLeft: false, dashRight: false };

export class World {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.a = new Fighter(FIGHTERS[0], 440, 1);
    this.b = new Fighter(FIGHTERS[1], 840, -1);
    this.projectiles = [];
    this.particles = [];
    this.floaters = []; // damage numbers
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerTick = 0;
    this.phase = PHASE.INTRO;
    this.phaseT = 0;
    this.winner = null; // fighter of the round just won
    this.matchWinner = null;
    this.hitstop = 0;
    this.shake = 0;
    this.announce = 'ROUND 1';
    this.cpu = { a: false, b: false }; // which side the AI plays
    this.pendingShots = []; // {fighter, at}
  }
  reset(seed = 1) {
    const cpu = this.cpu;
    const fresh = new World(seed);
    fresh.cpu = cpu;
    Object.assign(this, fresh);
  }
  startRound() {
    this.a.reset(440, 1);
    this.b.reset(840, -1);
    this.projectiles = []; this.particles = []; this.floaters = [];
    this.timer = ROUND_TIME; this.timerTick = 0;
    this.phase = PHASE.INTRO; this.phaseT = 0;
    this.announce = `ROUND ${this.round}`;
    this.winner = null; this.hitstop = 0; this.shake = 0;
    this.pendingShots = [];
  }
  startMatch(cpuB) {
    this.cpu = { a: false, b: !!cpuB };
    this.a.roundsWon = 0; this.b.roundsWon = 0;
    this.round = 1; this.matchWinner = null;
    this.startRound();
  }
  spawnProjectile(f) {
    const dir = f.facing;
    this.projectiles.push({
      x: f.x + dir * 60, y: f.y - 105, vx: dir * f.cfg.special.speed,
      dmg: f.cfg.special.dmg, owner: f, color: f.cfg.color, r: 17, life: 140,
    });
    sfx.special();
  }
  addSparks(x, y, color, n, big) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = (big ? 7.5 : 4.5) * (0.5 + this.rng());
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: big ? 18 : 11, max: big ? 18 : 11, color, size: big ? 5 : 3 });
    }
  }
  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 44 });
  }
  resolveHit(att, def) {
    const box = att.attackBox;
    if (!box || att.hasHit) return;
    const bb = def.bodyBox;
    const hit = box.x < bb.x + bb.w && box.x + box.w > bb.x && box.y < bb.y + bb.h && box.y + box.h > bb.y;
    if (!hit) return;
    att.hasHit = true;
    const blocked = def.blockingNow || (def.state === ST.BLOCKSTUN);
    const cx = def.x - def.facing * 20;
    def.takeHit(box.dmg, box.kb, blocked);
    att.meter = Math.min(100, att.meter + 13);
    this.hitstop = blocked ? 3 : (box.kind === 'kick' ? 6 : 4);
    this.shake = box.kind === 'kick' ? 8 : 5;
    this.addSparks(cx, box.y + 16, blocked ? '#9fd8ff' : '#ffd23f', blocked ? 8 : 16, box.kind === 'kick');
    this.addFloater(def.x, def.y - 170, blocked ? 'BLOCK' : `-${box.dmg}`, blocked ? '#9fd8ff' : '#ffffff');
  }
  resolveProjectile(p) {
    const foe = p.owner === this.a ? this.b : this.a;
    const bb = foe.bodyBox;
    if (p.x > bb.x - 10 && p.x < bb.x + bb.w + 10 && p.y > bb.y - 10 && p.y < bb.y + bb.h + 10) {
      const blocked = foe.blockingNow;
      foe.takeHit(p.dmg, 5, blocked);
      this.addSparks(p.x, p.y, blocked ? '#9fd8ff' : p.color, 18, true);
      this.hitstop = 5; this.shake = 7;
      return true;
    }
    return false;
  }
  /** Simple autopilot: approach, strike in range, block sometimes, special when far with meter. */
  autopilot(me, foe) {
    const dist = Math.abs(foe.x - me.x);
    const r = this.rng;
    const inp = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false, dashLeft: false, dashRight: false };
    if (me.state === ST.KO || me.state === ST.WIN) return inp;
    if (foe.state === ST.JAB || foe.state === ST.KICK || foe.state === ST.SPECIAL) {
      if (r() < 0.35) { inp.block = true; return inp; }
    }
    if (dist > 260) {
      if (me.meter >= 50 && r() < 0.06) { inp.special = true; return inp; }
      if (chance(r, 0.05)) { if (foe.x > me.x) inp.dashRight = true; else inp.dashLeft = true; return inp; }
      if (r() < 0.02) inp.jump = true;
      if (foe.x > me.x) inp.right = true; else inp.left = true;
      return inp;
    }
    if (dist > 130) {
      if (foe.x > me.x) inp.right = true; else inp.left = true;
      if (r() < 0.015) inp.jump = true;
      return inp;
    }
    // In range: pick a move.
    const roll = r();
    if (roll < 0.10) inp.jab = true;
    else if (roll < 0.16) inp.kick = true;
    else if (roll < 0.19 && me.meter >= 50) inp.special = true;
    else if (roll < 0.23) inp.block = true;
    else if (roll < 0.26) inp.jump = true;
    else if (roll < 0.30) { if (foe.x > me.x) inp.left = true; else inp.right = true; }
    return inp;
  }
  endRound(winner, loser) {
    winner.roundsWon += 1;
    winner.state = ST.WIN; winner.t = 0;
    loser.state = ST.KO; loser.t = 0;
    this.winner = winner;
    this.phase = PHASE.ROUND_END; this.phaseT = 0;
    this.announce = winner.roundsWon >= ROUNDS_TO_WIN ? 'K.O.!' : 'K.O.!';
    sfx.ko();
    if (winner.roundsWon >= ROUNDS_TO_WIN) this.matchWinner = winner;
  }
  step(inpA, inpB) {
    this.phaseT += 1;
    if (this.phase === PHASE.INTRO) {
      if (this.phaseT === 1) sfx.round();
      if (this.phaseT > 70) { this.phase = PHASE.FIGHT; this.phaseT = 0; this.announce = 'FIGHT!'; sfx.bell(); }
      return;
    }
    if (this.phase === PHASE.ROUND_END) {
      if (this.phaseT > 150) {
        if (this.matchWinner) { this.phase = PHASE.MATCH_END; this.phaseT = 0; }
        else { this.round += 1; this.startRound(); }
      }
      // Let the loser lie and the winner pose; particles settle.
      this.a.update(NO_INPUT, this.b);
      this.b.update(NO_INPUT, this.a);
      this.updateParticles();
      return;
    }
    if (this.phase === PHASE.MATCH_END) return;
    // FIGHT
    if (this.hitstop > 0) { this.hitstop -= 1; return; }
    this.timerTick += 1;
    if (this.timerTick >= 60) { this.timerTick = 0; this.timer -= 1; }
    const ia = this.cpu.a ? this.autopilot(this.a, this.b) : inpA;
    const ib = this.cpu.b ? this.autopilot(this.b, this.a) : inpB;
    this.a.update(ia, this.b);
    this.b.update(ib, this.a);
    for (const f of [this.a, this.b]) {
      if (f.state === ST.SPECIAL && f.t === f.cfg.special.startup) this.spawnProjectile(f);
    }
    this.resolveHit(this.a, this.b);
    this.resolveHit(this.b, this.a);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx; p.life -= 1;
      this.particles.push({ x: p.x, y: p.y, vx: (this.rng() - 0.5) * 2, vy: -1, life: 9, max: 9, color: p.color, size: 4 });
      if (this.resolveProjectile(p) || p.life <= 0 || p.x < 20 || p.x > 1260) this.projectiles.splice(i, 1);
    }
    this.updateParticles();
    if (this.shake > 0) this.shake -= 1;
    // Round end by KO or timeout.
    if (this.a.hp <= 0) this.endRound(this.b, this.a);
    else if (this.b.hp <= 0) this.endRound(this.a, this.b);
    else if (this.timer <= 0) {
      if (this.a.hp === this.b.hp) { // draw: both lose a round pip is unfair; replay the round
        this.announce = 'DRAW';
        this.phase = PHASE.ROUND_END; this.phaseT = 0; this.winner = null;
      } else if (this.a.hp > this.b.hp) this.endRound(this.a, this.b);
      else this.endRound(this.b, this.a);
    }
  }
  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 1;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.y -= 1.2; f.life -= 1;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    // Ambient embers drifting up over the dojo.
    if (this.particles.length < 72 && this.rng() < 0.32) {
      this.particles.push({ x: 60 + this.rng() * 1160, y: FLOOR_Y + 10, vx: (this.rng() - 0.5) * 0.6, vy: -0.5 - this.rng(), life: 120, max: 120, color: '#ff9a3c', size: 2, ember: true });
    }
  }
}
