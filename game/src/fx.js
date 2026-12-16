// Particles, score floaters, found-rings and wrong-click marks.
// Everything is drawn in canvas space; rings are stamped on BOTH panels so
// the pair always reads as one puzzle. Fever Rush adds a confetti rain and
// a warm vignette pulse handled by the HUD.

import { PANEL_W } from './config.js';

export class Fx {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.wrongMarks = []; // {x, y, panel, born}
    this.ringPops = new Map(); // diffId -> born time
  }

  clear() {
    this.particles.length = 0;
    this.floaters.length = 0;
    this.wrongMarks.length = 0;
    this.ringPops.clear();
  }

  burst(x, y, colours, n = 26, speed = 190) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 70,
        life: 0, ttl: 0.55 + Math.random() * 0.55,
        size: 2.5 + Math.random() * 4.5,
        colour: colours[i % colours.length],
        spin: Math.random() * Math.PI,
      });
    }
  }

  confettiRain(width) {
    const colours = ['#ffc93c', '#ff5d73', '#2ee6a8', '#4cc9f0', '#b388ff'];
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: Math.random() * width, y: -20 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 150,
        life: 0, ttl: 2.2 + Math.random() * 1.4,
        size: 3 + Math.random() * 5,
        colour: colours[i % colours.length],
        spin: Math.random() * Math.PI,
      });
    }
  }

  floater(x, y, text, colour = '#ffc93c', big = false) {
    this.floaters.push({ x, y, text, colour, big, life: 0, ttl: big ? 1.6 : 1.15 });
  }

  wrong(x, y, panel, now) { this.wrongMarks.push({ x, y, panel, born: now }); }
  popRing(id, now) { this.ringPops.set(id, now); }

  update(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.spin += dt * 6;
    }
    this.particles = this.particles.filter((p) => p.life < p.ttl);
    for (const f of this.floaters) { f.life += dt; f.y -= 46 * dt; }
    this.floaters = this.floaters.filter((f) => f.life < f.ttl);
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const a = 1 - p.life / p.ttl;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
  }

  drawFloaters(ctx, fontDisplay) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const t = f.life / f.ttl;
      const scale = f.big ? 1 + Math.sin(Math.min(1, t * 3) * Math.PI) * 0.25 : 1;
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.font = `${Math.round((f.big ? 44 : 30) * scale)}px ${fontDisplay}`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(27,16,53,0.9)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  // Found rings on both panels. panelOrigins: [{x,y},{x,y}] canvas coords.
  drawRings(ctx, diffs, foundIds, panelOrigins, now) {
    for (const diff of diffs) {
      if (!foundIds.has(diff.id)) continue;
      const born = this.ringPops.get(diff.id) ?? -10;
      const age = now - born;
      const pop = age < 0.35 ? 1 + Math.sin((age / 0.35) * Math.PI) * 0.45 : 1;
      const r = Math.max(24, diff.r * 0.78) * pop;
      for (const o of panelOrigins) {
        const cx = o.x + diff.x;
        const cy = o.y + diff.y;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(27,16,53,0.85)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#2ee6a8';
        ctx.stroke();
        // check badge at the ring's top-right
        const bx = cx + r * 0.72;
        const by = cy - r * 0.72;
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fillStyle = '#2ee6a8';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1b1035';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 6, by);
        ctx.lineTo(bx - 1.5, by + 5);
        ctx.lineTo(bx + 6.5, by - 5.5);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#1b1035';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawWrong(ctx, panelOrigins, now) {
    this.wrongMarks = this.wrongMarks.filter((m) => now - m.born < 0.9);
    for (const m of this.wrongMarks) {
      const o = panelOrigins[m.panel];
      const age = now - m.born;
      const a = age < 0.55 ? 1 : 1 - (age - 0.55) / 0.35;
      const s = 17 * (1 + Math.max(0, 0.25 - age) * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(o.x + m.x, o.y + m.y);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(27,16,53,0.85)';
      ctx.beginPath();
      ctx.moveTo(-s, -s); ctx.lineTo(s, s);
      ctx.moveTo(s, -s); ctx.lineTo(-s, s);
      ctx.stroke();
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = '#ff3355';
      ctx.beginPath();
      ctx.moveTo(-s, -s); ctx.lineTo(s, s);
      ctx.moveTo(s, -s); ctx.lineTo(-s, s);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Quadrant hint pulse on both panels (never the exact spot).
  drawHintPulse(ctx, quadrant, panelOrigins, panelH, now, startedAt) {
    const age = now - startedAt;
    const qw = PANEL_W / 2;
    const qh = panelH / 2;
    const qx = (quadrant % 2) * qw;
    const qy = Math.floor(quadrant / 2) * qh;
    const pulse = 0.5 + 0.5 * Math.sin(age * 9);
    for (const o of panelOrigins) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(o.x + qx + 6, o.y + qy + 6, qw - 12, qh - 12);
      ctx.fillStyle = `rgba(255,201,60,${0.10 + pulse * 0.13})`;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 11]);
      ctx.lineDashOffset = -age * 60;
      ctx.strokeStyle = `rgba(255,201,60,${0.55 + pulse * 0.45})`;
      ctx.stroke();
      ctx.restore();
    }
  }
}
