// Render: everything on the canvas. Fighters are original vector
// characters drawn from primitives — distinct silhouettes and colours,
// thick outlines so they read at a glance when shrunk. The HUD shows
// both health bars, names, round pips, the timer and the meter bars.
// This build draws fighters a touch larger and pulses the sun's halo.
import { CANVAS_W, CANVAS_H, FLOOR_Y, STAGE, GAME_TITLE, GAME_TAGLINE } from './config.js';
import { PHASE } from './world.js';
import { ST } from './fighter.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function bar(ctx, x, y, w, h, frac, fill, back) {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = back; ctx.fill();
  if (frac > 0) { rr(ctx, x, y, Math.max(h, w * frac), h, h / 2); ctx.fillStyle = fill; ctx.fill(); }
}

export function drawStage(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, STAGE.skyTop); g.addColorStop(0.55, STAGE.skyMid); g.addColorStop(1, STAGE.skyBot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Sun, with a halo that breathes slowly.
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath(); ctx.arc(640, 330, 92, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,210,63,0.25)';
  ctx.beginPath(); ctx.arc(640, 330, 120 + Math.sin(t / 50) * 7, 0, Math.PI * 2); ctx.fill();
  // Mountains.
  ctx.fillStyle = STAGE.mountain;
  ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(180, 380); ctx.lineTo(360, 520); ctx.lineTo(560, 400);
  ctx.lineTo(760, 520); ctx.lineTo(980, 370); ctx.lineTo(1280, 520); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  // Dojo silhouette with gate.
  ctx.fillStyle = STAGE.dojo;
  ctx.fillRect(0, 470, 1280, 130);
  ctx.fillRect(90, 380, 26, 110); ctx.fillRect(1164, 380, 26, 110);
  ctx.fillRect(60, 368, 1160, 18); ctx.fillRect(110, 340, 1060, 16);
  ctx.fillStyle = '#6b3d22'; ctx.fillRect(540, 470, 200, 130);
  ctx.fillStyle = '#2c1608'; ctx.fillRect(600, 500, 80, 100);
  // Lanterns.
  for (const lx of [210, 1070]) {
    const sway = Math.sin(t / 40 + lx) * 4;
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 392); ctx.lineTo(lx + sway, 420); ctx.stroke();
    ctx.fillStyle = STAGE.lantern;
    rr(ctx, lx + sway - 16, 420, 32, 40, 8); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('火', lx + sway, 449);
  }
  // Floor.
  ctx.fillStyle = STAGE.floor; ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
  ctx.fillStyle = STAGE.floorLine;
  for (let y = FLOOR_Y + 26; y < CANVAS_H; y += 30) ctx.fillRect(0, y, CANVAS_W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, FLOOR_Y, CANVAS_W, 4);
}

function drawFighter(ctx, f) {
  const c = f.cfg;
  const bob = f.state === ST.IDLE ? Math.sin(f.anim / 16) * 3 : 0;
  ctx.save();
  ctx.translate(f.x, f.y - bob);
  ctx.scale(f.facing * 1.14, 1.14);
  if (f.state === ST.KO) {
    // Lying flat on the floor.
    ctx.translate(0, -14); ctx.rotate(-Math.PI / 2 * 0.94);
  }
  ctx.lineWidth = 4; ctx.strokeStyle = '#1c0f08'; ctx.lineJoin = 'round';
  const flash = f.flash > 0;
  const skin = flash ? '#ffffff' : c.skin;
  const main = flash ? '#ffffff' : c.color;
  const dark = flash ? '#eeeeee' : c.dark;
  const trim = flash ? '#ffffff' : c.trim;
  const legSwing = f.state === ST.WALK ? Math.sin(f.anim / 6) * 14 : 0;
  const crouch = f.state === ST.BLOCK ? 14 : 0;
  const lean = f.state === ST.HIT ? -14 : f.state === ST.KICK || f.state === ST.JAB ? 8 : 0;
  // Legs.
  ctx.fillStyle = dark; ctx.strokeStyle = '#1c0f08';
  if (f.state === ST.JUMP) {
    rr(ctx, -16, -58, 14, 40, 6); ctx.fill(); ctx.stroke();
    rr(ctx, 4, -52, 14, 34, 6); ctx.fill(); ctx.stroke();
  } else if (f.state === ST.KICK) {
    rr(ctx, -18, -62, 16, 62, 7); ctx.fill(); ctx.stroke();
    // Extended kick leg, horizontal.
    ctx.save(); ctx.translate(8, -78); ctx.rotate(-0.12);
    rr(ctx, 0, -9, 96, 18, 9); ctx.fillStyle = main; ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; rr(ctx, 82, -11, 18, 22, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else {
    rr(ctx, -18 + legSwing * 0.4, -64 + crouch, 16, 64 - crouch, 7); ctx.fill(); ctx.stroke();
    rr(ctx, 4 - legSwing * 0.4, -64 + crouch, 16, 64 - crouch, 7); ctx.fill(); ctx.stroke();
  }
  // Torso.
  ctx.save(); ctx.translate(lean, -crouch);
  ctx.fillStyle = main;
  rr(ctx, -26, -128, 52, 68, 12); ctx.fill(); ctx.stroke();
  // Belt / trim.
  ctx.fillStyle = trim; ctx.fillRect(-26, -72, 52, 10);
  ctx.fillStyle = dark; ctx.fillRect(-26, -62, 52, 6);
  // Arms by state.
  ctx.fillStyle = main;
  if (f.state === ST.JAB) {
    // Rear arm guard, front arm extended punch.
    rr(ctx, -30, -122, 14, 40, 7); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(20, -108); ctx.rotate(0.06);
    rr(ctx, 0, -9, 84, 18, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; rr(ctx, 74, -12, 16, 24, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (f.state === ST.SPECIAL) {
    ctx.save(); ctx.translate(18, -112);
    rr(ctx, 0, -9, 62, 18, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(72, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    rr(ctx, -32, -122, 14, 40, 7); ctx.fill(); ctx.stroke();
  } else if (f.state === ST.BLOCK) {
    // Both forearms crossed in front.
    ctx.save(); ctx.translate(14, -118); ctx.rotate(0.7);
    rr(ctx, 0, -8, 44, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(12, -96); ctx.rotate(-0.5);
    rr(ctx, 0, -8, 44, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
  } else if (f.state === ST.WIN) {
    // Fist raised.
    ctx.save(); ctx.translate(16, -126); ctx.rotate(-2.4);
    rr(ctx, 0, -8, 46, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    rr(ctx, -32, -122, 14, 40, 7); ctx.fill(); ctx.stroke();
  } else if (f.state === ST.HIT) {
    ctx.save(); ctx.translate(-20, -122); ctx.rotate(0.9);
    rr(ctx, 0, -8, 40, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(18, -118); ctx.rotate(-0.8);
    rr(ctx, 0, -8, 40, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
  } else {
    // Guard: fists up.
    ctx.save(); ctx.translate(16, -118); ctx.rotate(-0.5);
    rr(ctx, 0, -8, 34, 16, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    rr(ctx, -30, -120, 14, 38, 7); ctx.fill(); ctx.stroke();
  }
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(2, -146, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Hair / headgear: Ash has flame hair, Gale a headband + topknot.
  ctx.fillStyle = flash ? '#ffffff' : c.hair;
  if (c.name === 'ASH') {
    ctx.beginPath(); ctx.moveTo(-18, -150); ctx.quadraticCurveTo(-26, -186, -6, -172);
    ctx.quadraticCurveTo(2, -190, 10, -172); ctx.quadraticCurveTo(24, -184, 20, -150);
    ctx.quadraticCurveTo(0, -160, -18, -150); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(2, -164, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; ctx.fillRect(-18, -158, 40, 7);
  }
  // Eye.
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath(); ctx.arc(12, -148, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
  // Name tag under the fighter.
  ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const tw = ctx.measureText(c.name).width + 18;
  rr(ctx, f.x - tw / 2, f.y + 12, tw, 24, 12); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(c.name, f.x, f.y + 29);
}

function drawHUD(ctx, w) {
  const a = w.a, b = w.b;
  ctx.textAlign = 'left';
  // Health bars.
  bar(ctx, 40, 32, 480, 24, a.hp / a.maxHp, '#ff5340', '#3a0d08');
  ctx.save(); ctx.translate(1240, 32); ctx.scale(-1, 1);
  bar(ctx, 0, 0, 480, 24, b.hp / b.maxHp, '#ff5340', '#3a0d08');
  ctx.restore();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  rr(ctx, 40, 32, 480, 24, 12); ctx.stroke();
  rr(ctx, 760, 32, 480, 24, 12); ctx.stroke();
  // Names above the bars + round pips below the bars.
  ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left'; ctx.fillText(a.cfg.name, 44, 24);
  ctx.textAlign = 'right'; ctx.fillText(b.cfg.name, 1236, 24);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath(); ctx.arc(56 + i * 26, 84, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < a.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)'; ctx.fill();
    ctx.beginPath(); ctx.arc(1224 - i * 26, 84, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < b.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)'; ctx.fill();
  }
  // Meter bars.
  ctx.textAlign = 'left';
  bar(ctx, 40, 62, 480, 8, a.meter / 100, a.cfg.color, 'rgba(0,0,0,0.5)');
  bar(ctx, 760, 62, 480, 8, b.meter / 100, b.cfg.color, 'rgba(0,0,0,0.5)');
  ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#ffd23f';
  if (a.meter >= 50) ctx.fillText('SPECIAL READY — press H', 40, 106);
  ctx.textAlign = 'right';
  if (b.meter >= 50) ctx.fillText('SPECIAL READY — press /', 1240, 106);
  // Timer.
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath(); ctx.arc(640, 52, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = w.timer <= 10 ? '#ff8a75' : '#ffffff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(w.timer))), 640, 64);
  ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#ffd23f';
  ctx.fillText(`ROUND ${w.round}`, 640, 104);
}

function drawProjectiles(ctx, w) {
  for (const p of w.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r + 12);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
function drawParticles(ctx, w) {
  for (const p of w.particles) {
    ctx.globalAlpha = Math.max(0, p.life / (p.max || 10));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of w.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / 44);
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
function banner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18;
  ctx.fillStyle = color || '#ffd23f';
  ctx.fillText(text, 640, 330);
  ctx.shadowBlur = 0;
  if (sub) { ctx.font = 'bold 28px sans-serif'; ctx.fillStyle = '#ffffff'; ctx.fillText(sub, 640, 380); }
  ctx.restore();
}

export function drawWorld(ctx, w, t) {
  ctx.save();
  if (w.shake > 0) ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
  drawStage(ctx, t);
  drawProjectiles(ctx, w);
  drawFighter(ctx, w.a);
  drawFighter(ctx, w.b);
  drawParticles(ctx, w);
  ctx.restore();
  drawHUD(ctx, w);
  if (w.phase === PHASE.INTRO) banner(ctx, w.announce, 'First to win 2 rounds takes the match', '#ffffff');
  else if (w.phase === PHASE.FIGHT && w.phaseT < 40) banner(ctx, 'FIGHT!', '', '#ffd23f');
  else if (w.phase === PHASE.ROUND_END && w.winner) {
    banner(ctx, 'K.O.!', `${w.winner.cfg.full} takes round ${w.round}`, '#ff5340');
  } else if (w.phase === PHASE.ROUND_END && !w.winner) {
    banner(ctx, 'DRAW', 'Round replayed', '#ffffff');
  } else if (w.phase === PHASE.MATCH_END && w.matchWinner) {
    banner(ctx, `${w.matchWinner.cfg.name} WINS!`, `${w.matchWinner.cfg.full} is the Ember Champion — press R for a rematch`, '#ffd23f');
  }
}

export function drawTitle(ctx, w, t, hover) {
  drawStage(ctx, t);
  // The two fighters posed, facing each other, clear of the buttons.
  const fa = { ...w.a, x: 340, y: FLOOR_Y, state: ST.IDLE, anim: t, facing: 1, flash: 0, cfg: w.a.cfg };
  const fb = { ...w.b, x: 940, y: FLOOR_Y, state: ST.IDLE, anim: t + 30, facing: -1, flash: 0, cfg: w.b.cfg };
  drawFighter(ctx, fa);
  drawFighter(ctx, fb);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,8,40,0.55)'; rr(ctx, 240, 66, 800, 150, 18); ctx.fill();
  ctx.font = 'bold 84px sans-serif'; ctx.fillStyle = '#ffd23f';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 16;
  ctx.fillText(GAME_TITLE, 640, 140);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 24px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(GAME_TAGLINE, 640, 182);
  ctx.restore();
  const buttons = [
    { id: '2p', label: '2 PLAYERS — same keyboard', sub: 'P1: A/D move · W jump · S block · F jab · G kick · H fireball', y: 250 },
    { id: 'cpu', label: 'VS CPU — you are Ash', sub: 'P1 only, the storm fights back', y: 345 },
    { id: 'how', label: 'HOW TO PLAY', sub: 'P2: arrows move · ↑ jump · ↓ block · , jab · . kick · / wind slash', y: 440 },
  ];
  ctx.save(); ctx.textAlign = 'center';
  for (const b of buttons) {
    const hot = hover && hover.x > 390 && hover.x < 890 && hover.y > b.y && hover.y < b.y + 56;
    ctx.fillStyle = hot ? '#ffd23f' : 'rgba(20,8,40,0.75)';
    rr(ctx, 390, b.y, 500, 56, 12); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; rr(ctx, 390, b.y, 500, 56, 12); ctx.stroke();
    ctx.fillStyle = hot ? '#1c0f08' : '#ffffff'; ctx.font = 'bold 24px sans-serif';
    ctx.fillText(b.label, 640, b.y + 36);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '15px sans-serif';
    ctx.fillText(b.sub, 640, b.y + 78);
  }
  ctx.restore();
  ctx.save(); ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '15px sans-serif';
  ctx.fillText('Best of 3 rounds · 62 seconds · double-tap to dash · block to chip less · meter fills as you fight · M mutes sound', 640, 560);
  ctx.fillText('An original game — no borrowed characters, art or music.', 640, 586);
  ctx.restore();
  return buttons;
}

export function drawHow(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,4,24,0.88)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 44px sans-serif'; ctx.fillText('HOW TO PLAY', 640, 120);
  ctx.fillStyle = '#ffffff'; ctx.font = '20px sans-serif';
  const lines = [
    'Two fighters share one keyboard on one screen.',
    '',
    'P1 — ASH (left):  A / D move · W jump · S block · F jab · G heavy kick · H ember fireball (needs 50 meter)',
    'P2 — GALE (right):  ← / → move · ↑ jump · ↓ block · , jab · . heavy kick · / storm slash (needs 50 meter)',
    '',
    'Jab is fast with short reach. Kick is slower, longer, harder.',
    'Double-tap a direction to dash — it cools down for about half a second.',
    'Specials fly across the stage. Blocking eats only chip damage.',
    'Meter fills when you hit and when you get hit. First to 2 rounds wins.',
    'Hold AWAY from your foe to block. Press M to mute, P to pause, R to rematch.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 640, 180 + i * 32));
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Click anywhere or press any key to go back', 640, 580);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif'; ctx.fillText('PAUSED', 640, 360);
  ctx.font = '20px sans-serif'; ctx.fillText('Press P to resume', 640, 410);
  ctx.restore();
}
