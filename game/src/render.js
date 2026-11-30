// Ember Clash — canvas drawing: the dusk temple courtyard, both fighters,
// projectiles, sparks, and every HUD element and overlay screen.

import { FLOOR_Y, METER_MAX, SPECIAL_COST, VIEW_H, VIEW_W, WINS_NEEDED } from "./config.js";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pagoda(ctx, baseX, baseY, scale, color) {
  ctx.fillStyle = color;
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const w = (150 - i * 26) * scale;
    const y = baseY - i * 34 * scale;
    ctx.beginPath(); // flared roof
    ctx.moveTo(baseX - w / 2 - 14 * scale, y);
    ctx.lineTo(baseX, y - 16 * scale);
    ctx.lineTo(baseX + w / 2 + 14 * scale, y);
    ctx.lineTo(baseX + w / 2, y + 5 * scale);
    ctx.lineTo(baseX - w / 2, y + 5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(baseX - w / 2 + 8 * scale, y + 5 * scale, w - 16 * scale, 22 * scale);
  }
  ctx.fillRect(baseX - 2 * scale, baseY - tiers * 34 * scale - 22 * scale, 4 * scale, 16 * scale);
}

export class Renderer {
  draw(ctx, world) {
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    this.drawStage(ctx, world);
    ctx.save();
    ctx.translate(world.shakeX, world.shakeY);
    for (const p of world.projectiles) this.drawProjectile(ctx, p);
    for (const f of world.fighters) this.drawFighter(ctx, f, world.time);
    this.drawParticles(ctx, world);
    ctx.restore();
    this.drawHud(ctx, world);
    this.drawOverlays(ctx, world);
    ctx.restore();
  }

  drawStage(ctx, world) {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#2c1a4d");
    sky.addColorStop(0.45, "#8a3b5e");
    sky.addColorStop(0.78, "#e2703a");
    sky.addColorStop(1, "#f7a54b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, FLOOR_Y);

    // Low sun, half sunk behind the ridge.
    const sunGrad = ctx.createRadialGradient(640, 470, 10, 640, 470, 150);
    sunGrad.addColorStop(0, "rgba(255, 214, 130, 0.95)");
    sunGrad.addColorStop(0.35, "rgba(255, 166, 77, 0.55)");
    sunGrad.addColorStop(1, "rgba(255, 166, 77, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(440, 270, 400, 400);
    ctx.fillStyle = "#ffd982";
    ctx.beginPath();
    ctx.arc(640, 470, 58, 0, Math.PI * 2);
    ctx.fill();

    // Distant ridge and pagodas.
    ctx.fillStyle = "#4a2350";
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(0, 520);
    ctx.lineTo(210, 470);
    ctx.lineTo(430, 528);
    ctx.lineTo(700, 478);
    ctx.lineTo(950, 530);
    ctx.lineTo(1280, 486);
    ctx.lineTo(1280, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    pagoda(ctx, 168, 520, 1.05, "#3a1a44");
    pagoda(ctx, 1124, 528, 0.8, "#43204c");

    // Courtyard stones.
    ctx.fillStyle = "#241428";
    ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
    ctx.fillStyle = "#31203a";
    ctx.fillRect(0, FLOOR_Y, VIEW_W, 8);
    ctx.strokeStyle = "rgba(255, 170, 90, 0.14)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 145;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 12);
      ctx.lineTo(x - 26, VIEW_H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y + 46);
    ctx.lineTo(VIEW_W, FLOOR_Y + 46);
    ctx.stroke();

    // Lanterns at the courtyard edge, gently breathing with time.
    for (const lx of [70, 1210]) {
      const glow = 0.65 + 0.2 * Math.sin(world.time * 0.06 + lx);
      const g = ctx.createRadialGradient(lx, FLOOR_Y - 66, 2, lx, FLOOR_Y - 66, 44);
      g.addColorStop(0, `rgba(255, 190, 90, ${0.75 * glow})`);
      g.addColorStop(1, "rgba(255, 190, 90, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(lx - 44, FLOOR_Y - 110, 88, 88);
      ctx.fillStyle = "#17101f";
      ctx.fillRect(lx - 3, FLOOR_Y - 96, 6, 96);
      ctx.fillStyle = "#ffca7a";
      roundRect(ctx, lx - 10, FLOOR_Y - 102, 20, 26, 5);
      ctx.fill();
    }
  }

  drawFighter(ctx, f, time) {
    const d = f.def;
    // Ground shadow.
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 12, 40, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);

    if (f.downed) {
      this.drawDowned(ctx, d);
      ctx.restore();
      return;
    }

    const bob = f.state === "walk" ? Math.sin(f.walkCycle * 0.55) * 3 : Math.sin(time * 0.05 + f.index * 2) * 1.6;
    const lean = f.state === "hitstun" ? -0.22 : f.state === "attack" ? 0.1 : 0;
    ctx.translate(0, bob - (f.onGround ? 0 : 6));
    ctx.rotate(lean);

    const flash = f.flash > 0;
    const body = flash ? "#ffffff" : d.color;
    const dark = flash ? "#f2f2f2" : d.dark;
    const skin = flash ? "#ffffff" : d.skin;

    // Legs: a simple two-segment stance, scissoring while walking.
    ctx.strokeStyle = dark;
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    const stride = f.state === "walk" ? Math.sin(f.walkCycle * 0.55) * 13 : 7;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(stride, -26);
    ctx.lineTo(stride + 4, 0);
    ctx.moveTo(0, -52);
    ctx.lineTo(-stride, -26);
    ctx.lineTo(-stride - 4, 0);
    ctx.stroke();

    // Torso.
    ctx.fillStyle = body;
    roundRect(ctx, -21, -104, 42, 56, 10);
    ctx.fill();
    ctx.fillStyle = dark; // belt
    ctx.fillRect(-21, -58, 42, 8);

    // Arms by state.
    ctx.strokeStyle = body;
    ctx.lineWidth = 10;
    ctx.beginPath();
    if (f.blocking) {
      ctx.moveTo(8, -96);
      ctx.lineTo(24, -78);
      ctx.lineTo(18, -58);
      ctx.moveTo(8, -90);
      ctx.lineTo(26, -66);
    } else if (f.state === "attack" && f.moveName === "jab") {
      const ext = f.phase() === "active" ? 46 : f.phase() === "startup" ? 14 : 26;
      ctx.moveTo(10, -94);
      ctx.lineTo(14 + ext, -88);
      ctx.moveTo(6, -88);
      ctx.lineTo(18, -64);
    } else if (f.state === "attack" && f.moveName === "kick") {
      ctx.moveTo(10, -94);
      ctx.lineTo(22, -74);
    } else if (f.state === "attack" && f.moveName === "special") {
      const ext = f.phase() === "recovery" ? 30 : 40;
      ctx.moveTo(8, -94);
      ctx.lineTo(ext, -84);
      ctx.moveTo(8, -88);
      ctx.lineTo(ext, -70);
    } else if (f.state === "hitstun") {
      ctx.moveTo(6, -94);
      ctx.lineTo(-16, -106);
      ctx.moveTo(6, -88);
      ctx.lineTo(-12, -66);
    } else {
      const sway = Math.sin(time * 0.07 + f.index) * 3;
      ctx.moveTo(10, -94);
      ctx.lineTo(24, -76 + sway);
      ctx.moveTo(8, -88);
      ctx.lineTo(20, -66 - sway);
    }
    ctx.stroke();

    // Kicking leg extended during a kick's active frames.
    if (f.state === "attack" && f.moveName === "kick" && f.phase() === "active") {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(2, -50);
      ctx.lineTo(52, -58);
      ctx.lineTo(84, -54);
      ctx.stroke();
    }

    // Head with a coloured headband.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(2, -122, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.color;
    ctx.fillRect(-13, -132, 30, 7);
    ctx.fillRect(14, -132, 12, 16); // band tail

    // Attack sheen: a bright arc on the striking side while active.
    if (f.state === "attack" && f.phase() === "active" && f.moveName !== "special") {
      ctx.strokeStyle = "rgba(255, 240, 190, 0.85)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(30, -78, f.moveName === "kick" ? 62 : 44, -0.7, 0.7);
      ctx.stroke();
    }
    if (f.blocking) {
      ctx.strokeStyle = "rgba(160, 210, 255, 0.75)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(26, -80, 34, -1.1, 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDowned(ctx, d) {
    ctx.rotate(0);
    ctx.fillStyle = d.dark;
    roundRect(ctx, -52, -22, 74, 20, 9);
    ctx.fill();
    ctx.fillStyle = d.color;
    roundRect(ctx, -30, -24, 40, 16, 7);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(34, -14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-44, -6);
    ctx.lineTo(-66, 0);
    ctx.moveTo(-16, -4);
    ctx.lineTo(-30, 2);
    ctx.stroke();
    // Little dizzy stars.
    ctx.fillStyle = "#ffd982";
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      ctx.fillRect(34 + Math.cos(a) * 18 - 2, -38 + Math.sin(a) * 5, 4, 4);
    }
  }

  drawProjectile(ctx, p) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
    g.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    g.addColorStop(0.3, p.light);
    g.addColorStop(0.65, p.color);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, world) {
    const [a, b] = world.fighters;
    this.drawHealthBar(ctx, a, 36, 26, 1);
    this.drawHealthBar(ctx, b, VIEW_W - 36, 26, -1);
    this.drawMeter(ctx, a, 36, 84, 1);
    this.drawMeter(ctx, b, VIEW_W - 36, 84, -1);

    // Round timer in the middle.
    ctx.fillStyle = "rgba(16, 8, 24, 0.82)";
    roundRect(ctx, VIEW_W / 2 - 44, 18, 88, 62, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 190, 110, 0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = world.timerSeconds <= 10 && world.screen === "fight" ? "#ff7a5c" : "#ffe9c4";
    ctx.font = "700 38px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(world.timerSeconds), VIEW_W / 2, 50);

    ctx.fillStyle = "#ffd9a0";
    ctx.font = "600 15px Verdana, sans-serif";
    ctx.fillText(`ROUND ${world.round}`, VIEW_W / 2, 100);

    this.drawPips(ctx, a, VIEW_W / 2 - 70, 100);
    this.drawPips(ctx, b, VIEW_W / 2 + 70, 100);
  }

  drawHealthBar(ctx, f, edgeX, y, dir) {
    const w = 470;
    const x = dir > 0 ? edgeX : edgeX - w;
    ctx.fillStyle = "rgba(12, 6, 18, 0.8)";
    roundRect(ctx, x - 4, y - 4, w + 8, 30, 7);
    ctx.fill();
    ctx.fillStyle = "#571d24";
    ctx.fillRect(x, y, w, 22);
    const frac = Math.max(0, f.health / f.def.health);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, f.def.light);
    grad.addColorStop(1, f.def.color);
    ctx.fillStyle = grad;
    const fw = w * frac;
    ctx.fillRect(dir > 0 ? x : x + (w - fw), y, fw, 22);
    ctx.fillStyle = "#fff4e0";
    ctx.font = "700 19px Georgia, serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = dir > 0 ? "left" : "right";
    ctx.fillText(`${f.name} · ${f.def.title}`, dir > 0 ? x + 2 : x + w - 2, y + 38);
  }

  drawMeter(ctx, f, edgeX, y, dir) {
    const w = 300;
    const x = dir > 0 ? edgeX : edgeX - w;
    ctx.fillStyle = "rgba(12, 6, 18, 0.7)";
    roundRect(ctx, x - 3, y - 3, w + 6, 15, 5);
    ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.fillRect(x, y, w, 9);
    const frac = f.meter / METER_MAX;
    ctx.fillStyle = f.meter >= SPECIAL_COST ? "#6fd3ff" : "#3f7fbf";
    const fw = w * frac;
    ctx.fillRect(dir > 0 ? x : x + (w - fw), y, fw, 9);
    // A tick marks the exact point where a special becomes affordable.
    const tickX = dir > 0 ? x + (w * SPECIAL_COST) / METER_MAX : x + w - (w * SPECIAL_COST) / METER_MAX;
    ctx.fillStyle = "rgba(255, 244, 224, 0.85)";
    ctx.fillRect(tickX - 1, y - 2, 2, 13);
    if (f.meter >= SPECIAL_COST) {
      ctx.fillStyle = "rgba(190, 240, 255, 0.9)";
      ctx.font = "600 11px Verdana, sans-serif";
      ctx.textAlign = dir > 0 ? "left" : "right";
      ctx.textBaseline = "top";
      ctx.fillText("SPECIAL READY", dir > 0 ? x + 2 : x + w - 2, y + 13);
    }
  }

  drawPips(ctx, f, cx, cy) {
    for (let i = 0; i < WINS_NEEDED; i++) {
      ctx.beginPath();
      ctx.arc(cx + (f.index === 0 ? -i * 22 : i * 22), cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < f.wins ? f.def.color : "rgba(255, 255, 255, 0.18)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 220, 170, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  drawOverlays(ctx, world) {
    ctx.textAlign = "center";
    if (world.screen === "fight" && world.announceT > 0) {
      ctx.fillStyle = "rgba(255, 233, 196, 0.96)";
      ctx.font = "700 54px Georgia, serif";
      ctx.textBaseline = "middle";
      ctx.fillText(world.announce, VIEW_W / 2, 210);
      if (world.announceT < 40) {
        ctx.font = "700 40px Georgia, serif";
        ctx.fillStyle = "#ffb59d";
        ctx.fillText("FIGHT!", VIEW_W / 2, 268);
      }
    }

    if (world.screen === "roundEnd") {
      ctx.fillStyle = "rgba(20, 8, 26, 0.35)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = world.lastKo ? "#ffdf6b" : "#ffe9c4";
      ctx.font = "700 84px Georgia, serif";
      ctx.textBaseline = "middle";
      ctx.fillText(world.announce, VIEW_W / 2, 300);
    }

    if (world.screen === "title") {
      ctx.fillStyle = "rgba(18, 7, 26, 0.55)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = "#ffb347";
      ctx.font = "700 96px Georgia, serif";
      ctx.textBaseline = "middle";
      ctx.fillText("EMBER CLASH", VIEW_W / 2, 190);
      ctx.fillStyle = "#ffe9c4";
      ctx.font = "400 24px Georgia, serif";
      ctx.fillText("Ash the Ember Monk  vs  Gale the Tide Dancer", VIEW_W / 2, 262);
      ctx.font = "700 30px Verdana, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Press Enter to start", VIEW_W / 2, 330);
      ctx.font = "400 20px Verdana, sans-serif";
      ctx.fillStyle = "#e8d5ff";
      ctx.fillText("Player 1 — A/D move · W jump · S block · F jab · G kick · H special", VIEW_W / 2, 420);
      ctx.fillText("Player 2 — Arrows move / jump / block · , jab · . kick · / special", VIEW_W / 2, 452);
      ctx.fillStyle = "#ffd9a0";
      ctx.fillText("First to win 2 rounds takes the match · M mutes", VIEW_W / 2, 500);
    }

    if (world.screen === "matchEnd" && world.winner) {
      ctx.fillStyle = "rgba(18, 7, 26, 0.5)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = world.winner.def.light;
      ctx.font = "700 80px Georgia, serif";
      ctx.textBaseline = "middle";
      ctx.fillText(`${world.winner.name.toUpperCase()} WINS`, VIEW_W / 2, 250);
      ctx.fillStyle = "#ffe9c4";
      ctx.font = "400 26px Georgia, serif";
      ctx.fillText(`${world.winner.def.title} takes the courtyard`, VIEW_W / 2, 320);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 26px Verdana, sans-serif";
      ctx.fillText("Press Enter for a rematch", VIEW_W / 2, 392);
    }
  }
}
