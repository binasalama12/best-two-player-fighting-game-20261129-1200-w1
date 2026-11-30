// Ember Clash — shared tuning: arena geometry, fighters, moves, rounds.
// Everything numeric that the rest of the game agrees on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 626; // y of the courtyard stones; fighters stand on it
export const WALL_PAD = 48; // fighters may not cross this margin
export const GRAVITY = 0.82; // per-step pull while airborne
export const STEP = 1 / 60; // fixed simulation step, seconds

export const ROUND_SECONDS = 60;
export const WINS_NEEDED = 2; // best of three rounds
export const METER_MAX = 100;
export const SPECIAL_COST = 50;
export const CHIP_RATIO = 0.15; // blocked hits still deal this share

// Frame data per move: startup -> active -> recovery, at 60 steps a second.
// Jab is quick and short, kick reaches further but recovers slowly, and the
// special trades its melee hitbox for a travelling projectile.
export const MOVES = {
  jab: { damage: 5, range: 64, startup: 5, active: 4, recovery: 9, knockback: 3.4, meterGain: 6, boxY: 34 },
  kick: { damage: 9, range: 88, startup: 11, active: 5, recovery: 15, knockback: 5.6, meterGain: 9, boxY: 62 },
  special: { damage: 14, range: 0, startup: 14, active: 6, recovery: 22, knockback: 6.5, meterGain: 0, boxY: 44 },
};

export const PROJECTILE_SPEED = 7.4;
export const PROJECTILE_LIFE = 140; // steps before the orb fizzles out

export const FIGHTER_DEFS = [
  {
    name: "Ash",
    title: "Ember Monk",
    color: "#e2483d",
    dark: "#8f2318",
    light: "#ffb59d",
    skin: "#f2c094",
    health: 100,
    walkSpeed: 4.4,
    jumpVel: -15.4,
    startX: 372,
  },
  {
    name: "Gale",
    title: "Tide Dancer",
    color: "#2fa39a",
    dark: "#14544e",
    light: "#a7ece2",
    skin: "#e8b98a",
    health: 100,
    walkSpeed: 4.7,
    jumpVel: -15.9,
    startX: 908,
  },
];
