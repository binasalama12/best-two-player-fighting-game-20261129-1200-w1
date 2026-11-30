// Fighter: one combatant. A small state machine — idle, walk, jump,
// crouch-block, jab, kick, special, hitstun, blockstun, KO — with
// per-move startup / active / recovery frames, ranges and knockback.
// All tuning lives in config.js; this file is the rules of a body.
// This build adds a double-tap dash with a cooldown (config DASH_*).
import { FLOOR_Y, DASH_COOLDOWN, DASH_SPEED } from './config.js';
import { sfx } from './audio.js';

export const ST = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', BLOCK: 'block',
  JAB: 'jab', KICK: 'kick', SPECIAL: 'special',
  HIT: 'hit', BLOCKSTUN: 'blockstun', KO: 'ko', WIN: 'win',
};

export class Fighter {
  constructor(cfg, x, facing) {
    this.cfg = cfg;
    this.x = x; this.y = FLOOR_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.w = 56; this.h = 150;
    this.hp = cfg.hp; this.maxHp = cfg.hp;
    this.meter = 0;
    this.state = ST.IDLE;
    this.t = 0; // frames spent in this state
    this.anim = 0; // global animation clock
    this.onGround = true;
    this.blocking = false;
    this.hasHit = false; // this attack already connected
    this.roundsWon = 0;
    this.flash = 0; // white hit flash frames
    this.dashCd = 0; // frames until the next dash is allowed
  }
  reset(x, facing) {
    this.x = x; this.y = FLOOR_Y; this.vx = 0; this.vy = 0;
    this.facing = facing; this.hp = this.maxHp; this.meter = 0;
    this.state = ST.IDLE; this.t = 0; this.onGround = true;
    this.blocking = false; this.hasHit = false; this.flash = 0;
    this.dashCd = 0;
  }
  get busy() {
    return [ST.JAB, ST.KICK, ST.SPECIAL, ST.HIT, ST.BLOCKSTUN, ST.KO, ST.WIN].includes(this.state);
  }
  get attackBox() {
    // The active hitbox of the current attack, in world coords, or null.
    if (this.state === ST.JAB) {
      const m = this.cfg.jab;
      if (this.t < m.startup || this.t >= m.startup + m.active) return null;
      return { x: this.x + (this.facing === 1 ? this.w / 2 : -this.w / 2 - m.reach), y: this.y - 118, w: m.reach, h: 34, dmg: m.dmg, kb: m.kb, kind: 'jab' };
    }
    if (this.state === ST.KICK) {
      const m = this.cfg.kick;
      if (this.t < m.startup || this.t >= m.startup + m.active) return null;
      return { x: this.x + (this.facing === 1 ? this.w / 2 : -this.w / 2 - m.reach), y: this.y - 96, w: m.reach, h: 36, dmg: m.dmg, kb: m.kb, kind: 'kick' };
    }
    return null;
  }
  get bodyBox() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  get blockingNow() { return this.state === ST.BLOCK && this.onGround; }

  startAttack(kind) {
    if (kind === 'jab') { this.state = ST.JAB; this.t = 0; this.hasHit = false; }
    if (kind === 'kick') { this.state = ST.KICK; this.t = 0; this.hasHit = false; }
  }
  startSpecial() {
    if (this.meter < this.cfg.special.cost) return null;
    this.meter -= this.cfg.special.cost;
    this.state = ST.SPECIAL; this.t = 0;
    return { spawnAt: this.cfg.special.startup };
  }
  tryDash(dir) {
    if (this.dashCd > 0 || !this.onGround) return false;
    this.vx = dir * DASH_SPEED * this.cfg.weight;
    this.dashCd = DASH_COOLDOWN;
    this.state = ST.WALK; this.t = 0;
    sfx.dash();
    return true;
  }
  takeHit(dmg, kb, blocked) {
    if (blocked) {
      this.hp = Math.max(1, this.hp - Math.ceil(dmg * 0.15)); // chip damage
      this.meter = Math.min(100, this.meter + 9);
      this.state = ST.BLOCKSTUN; this.t = 0;
      this.vx = this.facing * -kb * 0.7;
      sfx.block();
    } else {
      this.hp = Math.max(0, this.hp - dmg);
      this.meter = Math.min(100, this.meter + 11);
      this.state = this.hp <= 0 ? ST.KO : ST.HIT; this.t = 0;
      this.vx = this.facing * -kb;
      this.flash = 6;
      if (this.hp <= 0) sfx.ko(); else if (dmg >= 8) sfx.kick(); else sfx.jab();
    }
  }
  update(inp, foe) {
    this.anim += 1;
    if (this.flash > 0) this.flash -= 1;
    if (this.dashCd > 0) this.dashCd -= 1;
    this.t += 1;
    // Face the foe on the ground.
    if (this.onGround && this.state !== ST.KO && this.state !== ST.WIN) {
      this.facing = foe.x >= this.x ? 1 : -1;
    }
    switch (this.state) {
      case ST.KO: case ST.WIN: break;
      case ST.HIT:
        if (this.t >= 11) { this.state = ST.IDLE; this.t = 0; }
        break;
      case ST.BLOCKSTUN:
        if (this.t >= 8) { this.state = ST.IDLE; this.t = 0; }
        break;
      case ST.JAB: {
        const m = this.cfg.jab;
        if (this.t >= m.startup + m.active + m.recover) { this.state = ST.IDLE; this.t = 0; }
        break;
      }
      case ST.KICK: {
        const m = this.cfg.kick;
        if (this.t >= m.startup + m.active + m.recover) { this.state = ST.IDLE; this.t = 0; }
        break;
      }
      case ST.SPECIAL: {
        const m = this.cfg.special;
        if (this.t >= m.startup + m.recover) { this.state = ST.IDLE; this.t = 0; }
        break;
      }
      default: {
        // Idle / walk / jump / block: free control.
        if (!this.onGround) this.state = ST.JUMP;
        else if (inp.block) { this.state = ST.BLOCK; this.blocking = true; }
        else this.blocking = false;
        if (this.state === ST.BLOCK && !inp.block) { this.state = ST.IDLE; this.t = 0; }
        if (this.state !== ST.BLOCK) {
          if (inp.jab) this.startAttack('jab');
          else if (inp.kick) this.startAttack('kick');
          else if (inp.special) this.startSpecial();
          else if (inp.dashLeft) this.tryDash(-1);
          else if (inp.dashRight) this.tryDash(1);
          else if (inp.jump && this.onGround) {
            this.vy = this.cfg.jump; this.onGround = false; this.state = ST.JUMP; sfx.jump();
          } else if (inp.left || inp.right) {
            const dir = inp.left ? -1 : 1;
            // Holding away from the foe while on the ground = block.
            if (dir === -this.facing && this.onGround) { this.state = ST.BLOCK; this.blocking = true; }
            else { this.state = ST.WALK; this.vx = dir * this.cfg.speed; }
          } else if (this.onGround) this.state = ST.IDLE;
        }
        break;
      }
    }
    // Physics: gravity, floor, arena walls.
    if (!this.onGround || this.vy !== 0) {
      this.vy += 0.75;
      this.y += this.vy;
      if (this.y >= FLOOR_Y) { this.y = FLOOR_Y; this.vy = 0; this.onGround = true; if (this.state === ST.JUMP) { this.state = ST.IDLE; this.t = 0; } }
    }
    this.x += this.vx;
    this.vx *= 0.85;
    if (Math.abs(this.vx) < 0.1) this.vx = 0;
    this.x = Math.max(48, Math.min(1232, this.x));
    // Bodies never overlap: push apart.
    const overlap = (this.w / 2 + foe.w / 2) - Math.abs(this.x - foe.x);
    if (overlap > 0 && Math.abs(this.y - foe.y) < 120) {
      const push = overlap / 2 * (this.x < foe.x ? -1 : 1);
      this.x += push; foe.x -= push;
      this.x = Math.max(48, Math.min(1232, this.x));
      foe.x = Math.max(48, Math.min(1232, foe.x));
    }
  }
}
