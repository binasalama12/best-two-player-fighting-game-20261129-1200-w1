// Ember Clash — one fighter: body, physics, move phases and taking hits.
// The fighter knows its own states; the world decides when blows connect.

import {
  CHIP_RATIO, FLOOR_Y, GRAVITY, METER_MAX, MOVES, SPECIAL_COST, VIEW_W, WALL_PAD,
} from "./config.js";
import { blankInput } from "./input.js";

const IDLE_INPUT = blankInput();

export class Fighter {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.name = def.name;
    this.w = 54;
    this.h = 116;
    this.wins = 0;
    this.meter = 0;
    this.reset(def.startX, index === 0 ? 1 : -1);
  }

  reset(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.kx = 0; // knockback shove, decays every step
    this.facing = facing;
    this.health = this.def.health;
    this.state = "idle"; // idle | walk | attack | hitstun | blockstun | ko
    this.stateT = 0;
    this.moveName = null;
    this.moveFrame = 0;
    this.moveHitDone = true;
    this.projectileSpawned = true;
    this.blocking = false;
    this.onGround = true;
    this.flash = 0;
    this.walkCycle = 0;
  }

  get move() {
    return this.moveName ? MOVES[this.moveName] : null;
  }

  get downed() {
    return this.state === "ko";
  }

  phase() {
    const m = this.move;
    if (this.state !== "attack" || !m) return null;
    if (this.moveFrame < m.startup) return "startup";
    if (this.moveFrame < m.startup + m.active) return "active";
    return "recovery";
  }

  bodyRect() {
    return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
  }

  // The striking limb's reach while the move is in its active frames.
  attackBox() {
    const m = this.move;
    if (this.state !== "attack" || this.phase() !== "active" || !m || m.range <= 0) return null;
    const front = this.x + this.facing * (this.w / 2 - 6);
    return {
      x: this.facing > 0 ? front : front - m.range,
      y: this.y - this.h + m.boxY,
      w: m.range,
      h: 40,
    };
  }

  gainMeter(amount) {
    this.meter = Math.max(0, Math.min(METER_MAX, this.meter + amount));
  }

  startAttack(name, hooks) {
    this.moveName = name;
    this.moveFrame = 0;
    this.moveHitDone = false;
    this.projectileSpawned = false;
    this.state = "attack";
    this.stateT = 0;
    if (name !== "special") hooks.sound("whiff");
  }

  // Advance one fixed step. hooks: { sound(name), spawnProjectile(fighter) }.
  update(inp, foe, hooks) {
    if (this.flash > 0) this.flash--;
    this.stateT++;

    if (this.state === "ko") {
      this.integrate();
      return;
    }

    if (this.state === "hitstun" || this.state === "blockstun") {
      const limit = this.state === "hitstun" ? this.stunFrames : this.blockFrames;
      if (this.stateT >= limit) {
        this.state = "idle";
        this.stateT = 0;
      }
      this.integrate();
      return;
    }

    if (this.state === "attack") {
      const m = this.move;
      this.moveFrame++;
      if (this.moveName === "special" && !this.projectileSpawned && this.moveFrame === m.startup + 1) {
        this.projectileSpawned = true;
        hooks.spawnProjectile(this);
        hooks.sound("special");
      }
      const total = m.startup + m.active + m.recovery;
      if (this.moveFrame >= total) {
        this.state = "idle";
        this.moveName = null;
        this.stateT = 0;
      }
      this.vx = 0;
      this.integrate();
      return;
    }

    // Free states: face the opponent, then read the input.
    if (foe && foe.x !== this.x) this.facing = foe.x > this.x ? 1 : -1;
    this.blocking = Boolean(inp.block && this.onGround);

    if (this.blocking) {
      this.vx = 0;
      this.state = "idle";
    } else if (inp.left && !inp.right) {
      this.vx = -this.def.walkSpeed;
      this.state = "walk";
      this.walkCycle++;
    } else if (inp.right && !inp.left) {
      this.vx = this.def.walkSpeed;
      this.state = "walk";
      this.walkCycle++;
    } else {
      this.vx = 0;
      this.state = "idle";
    }

    if (inp.jumpPressed && this.onGround && !this.blocking) {
      this.vy = this.def.jumpVel;
      this.onGround = false;
      hooks.sound("jump");
    }

    if (this.onGround && !this.blocking) {
      if (inp.jabPressed) this.startAttack("jab", hooks);
      else if (inp.kickPressed) this.startAttack("kick", hooks);
      else if (inp.specialPressed && this.meter >= SPECIAL_COST) {
        this.meter -= SPECIAL_COST;
        this.startAttack("special", hooks);
      }
    }

    this.integrate();
  }

  integrate() {
    this.x += this.vx + this.kx;
    this.kx *= 0.78;
    if (Math.abs(this.kx) < 0.05) this.kx = 0;
    if (!this.onGround || this.vy !== 0) {
      this.y += this.vy;
      this.vy += GRAVITY;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.onGround = true;
      }
    }
    if (this.x < WALL_PAD) this.x = WALL_PAD;
    if (this.x > VIEW_W - WALL_PAD) this.x = VIEW_W - WALL_PAD;
  }

  // Suffer a connected move. Returns what the world needs for effects.
  takeHit(move, attacker) {
    if (this.state === "ko") return { dealt: 0, blocked: false, ko: false };
    const blocked = this.blocking && this.onGround;
    const dealt = blocked ? Math.max(1, Math.ceil(move.damage * CHIP_RATIO)) : move.damage;
    this.health = Math.max(0, this.health - dealt);
    this.moveName = null;
    this.flash = 6;
    this.kx = attacker.facing * move.knockback * (blocked ? 0.35 : 1);
    this.gainMeter(blocked ? 4 : 7);
    attacker.gainMeter(move.meterGain || 0);

    if (this.health <= 0) {
      this.state = "ko";
      this.stateT = 0;
      this.vy = -6.5;
      this.onGround = false;
      this.kx *= 1.7;
      return { dealt, blocked, ko: true };
    }
    if (blocked) {
      this.state = "blockstun";
      this.blockFrames = 8;
    } else {
      this.state = "hitstun";
      this.stunFrames = 9 + move.damage;
      if (!this.onGround) this.vy = Math.min(this.vy, -2.5);
    }
    this.stateT = 0;
    return { dealt, blocked, ko: false };
  }

  idleStep(foe) {
    this.update(IDLE_INPUT, foe, { sound() {}, spawnProjectile() {} });
  }
}
