/* Milk pitcher cross-section during steaming, and a top-down latte-art pour. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp } = U;

  const VW = 800;
  const VH = 550;
  const PX_PER_CM = 30;
  const P = { topY: 120, botY: 500, topL: 262, topR: 548, botL: 232, botR: 578 };
  const CAPACITY = 420; // ml up to the rim

  class Pitcher {
    constructor(canvas) {
      this.canvas = canvas;
      this.time = 0;
      this.state = { volume: 206, air: 0, fineFrac: 1, temp: 5, steaming: false, stretching: false, pressure: 1.5, depth: 0.5 };
      this.bubbles = [];
      this.swirl = [];
      this.spray = [];
      const r = U.rng(4);
      for (let i = 0; i < 90; i++) this.swirl.push({ a: r() * Math.PI * 2, rr: 0.15 + r() * 0.85, y: r(), s: 0.6 + r() * 0.8 });
      U.animate(canvas, (dt) => this.draw(dt));
    }

    set(state) {
      Object.assign(this.state, state);
    }

    wallX(y, side) {
      const f = (y - P.topY) / (P.botY - P.topY);
      return side < 0 ? lerp(P.topL, P.botL, f) : lerp(P.topR, P.botR, f);
    }

    path(ctx) {
      ctx.beginPath();
      ctx.moveTo(P.topL, P.topY);
      ctx.lineTo(P.botL, P.botY - 14);
      ctx.quadraticCurveTo(P.botL + 2, P.botY, P.botL + 16, P.botY);
      ctx.lineTo(P.botR - 16, P.botY);
      ctx.quadraticCurveTo(P.botR - 2, P.botY, P.botR, P.botY - 14);
      ctx.lineTo(P.topR, P.topY);
      ctx.lineTo(P.topR + 46, P.topY - 26);
      ctx.lineTo(P.topR + 4, P.topY - 6);
    }

    surfaceY() {
      const v = clamp(this.state.volume, 0, CAPACITY);
      return P.botY - (v / CAPACITY) * (P.botY - P.topY);
    }

    draw(dt) {
      this.time += dt;
      const { ctx, W, H } = CM.charts.surface(this.canvas);
      const sc = Math.min(W / VW, H / VH);
      ctx.save();
      ctx.translate((W - VW * sc) / 2, (H - VH * sc) / 2);
      ctx.scale(sc, sc);
      const s = this.state;
      const surf = this.surfaceY();
      const foamH = clamp((s.air * 1.25) / CAPACITY * (P.botY - P.topY), 0, 160);
      const stretchDepth = s.depth * PX_PER_CM;
      const tipY = s.steaming ? (s.stretching ? surf + stretchDepth : surf + Math.max(stretchDepth, 1.2 * PX_PER_CM) + 10) : P.topY - 80;
      const tipX = 360;

      // back wall
      ctx.save();
      this.path(ctx);
      ctx.closePath();
      const back = ctx.createLinearGradient(P.botL, 0, P.botR, 0);
      back.addColorStop(0, '#3a3f45');
      back.addColorStop(0.5, '#5b6168');
      back.addColorStop(1, '#2c3035');
      ctx.fillStyle = back;
      ctx.fill();
      ctx.restore();

      // milk body
      ctx.save();
      this.path(ctx);
      ctx.clip();
      const warm = clamp((s.temp - 5) / 60, 0, 1);
      const milk = ctx.createLinearGradient(0, surf, 0, P.botY);
      milk.addColorStop(0, `rgb(${250 - warm * 4},${246 - warm * 8},${236 - warm * 16})`);
      milk.addColorStop(1, `rgb(${228 - warm * 6},${220 - warm * 10},${204 - warm * 16})`);
      ctx.fillStyle = milk;
      ctx.fillRect(0, surf, VW, VH);
      // vortex streaks
      const spin = s.steaming ? s.pressure * (s.stretching ? 0.8 : 1.3) : 0.1;
      const cx = (P.botL + P.botR) / 2 + 18;
      const depthSpan = P.botY - surf - 10;
      ctx.strokeStyle = 'rgba(170,150,120,0.22)';
      ctx.lineWidth = 2;
      for (const q of this.swirl) {
        q.a += spin * q.s * dt * 2.4;
        const y = surf + 12 + q.y * depthSpan;
        const half = (this.wallX(y, 1) - this.wallX(y, -1)) / 2 - 10;
        const rx = half * q.rr;
        const x = cx + Math.cos(q.a) * rx;
        const yy = y + Math.sin(q.a) * 6 * q.rr;
        const front = Math.sin(q.a) > 0;
        ctx.globalAlpha = front ? 0.9 : 0.35;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x - Math.sin(q.a) * 9, yy + Math.cos(q.a) * 1.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // foam layer
      if (foamH > 1) {
        const fine = clamp(s.fineFrac, 0, 1);
        const foam = ctx.createLinearGradient(0, surf, 0, surf + foamH + 10);
        foam.addColorStop(0, '#ffffff');
        foam.addColorStop(0.75, '#fbf7ee');
        foam.addColorStop(1, 'rgba(240,232,214,0)');
        ctx.fillStyle = foam;
        ctx.fillRect(0, surf, VW, foamH + 10);
        // soft boundary between foam and liquid milk
        ctx.strokeStyle = 'rgba(205,190,160,0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(this.wallX(surf + foamH, -1) + 4, surf + foamH);
        ctx.lineTo(this.wallX(surf + foamH, 1) - 4, surf + foamH);
        ctx.stroke();
        ctx.setLineDash([]);
        if (foamH > 14) CM.charts.label(ctx, fine > 0.8 ? '微奶泡' : '粗奶泡', this.wallX(surf, 1) - 14, surf + Math.min(foamH, 40) / 2 + 6, 'rgba(120,100,70,0.8)', 'right', '600 14px -apple-system, sans-serif');
        // glossy sheen for silky microfoam
        if (fine > 0.8) {
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(this.wallX(surf, -1) + 30, surf + 6);
          ctx.quadraticCurveTo((P.topL + P.topR) / 2, surf + 2, this.wallX(surf, 1) - 60, surf + 7);
          ctx.stroke();
        }
        // big bubbles if the foam is coarse
        const r = U.rng(21);
        ctx.strokeStyle = 'rgba(190,175,150,0.75)';
        ctx.lineWidth = 1.2;
        const nBig = Math.round((1 - fine) * 70 + 0);
        for (let i = 0; i < nBig; i++) {
          const y = surf + r() * Math.min(foamH, 60);
          const x = this.wallX(y, -1) + 8 + r() * (this.wallX(y, 1) - this.wallX(y, -1) - 16);
          ctx.beginPath();
          ctx.arc(x, y, 2 + r() * 7 * (1 - fine), 0, Math.PI * 2);
          ctx.stroke();
        }
        // micro texture
        ctx.fillStyle = 'rgba(200,190,170,0.25)';
        for (let i = 0; i < 160; i++) {
          const y = surf + r() * foamH;
          const x = this.wallX(y, -1) + r() * (this.wallX(y, 1) - this.wallX(y, -1));
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // steam jet and bubbles at the tip
      if (s.steaming) {
        const jet = ctx.createRadialGradient(tipX, tipY + 8, 1, tipX, tipY + 8, 28);
        jet.addColorStop(0, 'rgba(255,255,255,0.9)');
        jet.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = jet;
        ctx.beginPath();
        ctx.ellipse(tipX + 6, tipY + 14, 18, 26, -0.4, 0, Math.PI * 2);
        ctx.fill();
        const air = s.stretching && s.depth < 1.3;
        const n = (air ? 30 : 10) * dt * s.pressure;
        for (let i = 0; i < n || Math.random() < n - i; i++) {
          if (i > 6) break;
          const big = air && s.depth < 0.35;
          this.bubbles.push({
            x: tipX + (Math.random() - 0.5) * 10, y: tipY + 10 + Math.random() * 8,
            r: air ? (big ? 3 + Math.random() * 5 : 1 + Math.random() * 1.8) : 1.5 + Math.random(),
            life: air ? 2.5 : 0.35, steam: !air, a: Math.random() * 6,
          });
        }
      }
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.life -= dt;
        if (b.steam) b.r *= 1 - dt * 3; // steam bubbles collapse as they condense
        else {
          b.a += spin * dt * 2.4;
          b.x += Math.cos(b.a) * 40 * dt;
          b.y -= 18 * dt;
          if (b.y < surf + 4) b.y = surf + 4 + Math.random() * 6;
        }
        if (b.life <= 0 || b.r < 0.3) {
          this.bubbles.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = b.steam ? 'rgba(255,255,255,0.8)' : 'rgba(180,165,140,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.bubbles.length > 300) this.bubbles.splice(0, this.bubbles.length - 300);
      ctx.restore();

      // surface line with ripples
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = this.wallX(surf, -1); x <= this.wallX(surf, 1); x += 6) {
        const y = surf + (s.steaming ? Math.sin(x * 0.08 + this.time * 10) * (s.stretching ? 2.4 : 1) : 0);
        if (x === this.wallX(surf, -1)) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // spray when the tip is too shallow ("screaming")
      if (s.steaming && s.stretching && s.depth < 0.3 && Math.random() < dt * 40) {
        this.spray.push({ x: tipX + (Math.random() - 0.5) * 30, y: surf, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 120 });
      }
      ctx.fillStyle = 'rgba(255,252,245,0.9)';
      for (let i = this.spray.length - 1; i >= 0; i--) {
        const d = this.spray[i];
        d.vy += 600 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > surf + 2) {
          this.spray.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // pitcher outline
      ctx.save();
      this.path(ctx);
      const rim = ctx.createLinearGradient(P.botL, 0, P.botR, 0);
      rim.addColorStop(0, '#8e959d');
      rim.addColorStop(0.3, '#f2f4f6');
      rim.addColorStop(0.6, '#a9b0b8');
      rim.addColorStop(1, '#e6e9ec');
      ctx.strokeStyle = rim;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      // handle
      ctx.strokeStyle = '#9aa1a9';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(P.topL + 6, P.topY + 40);
      ctx.bezierCurveTo(P.topL - 90, P.topY + 40, P.topL - 90, P.topY + 220, P.botL + 10, P.topY + 240);
      ctx.stroke();

      // steam wand
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#4a5057';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(150, -10);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = '#e9edf1';
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(150 - 3, -10);
      ctx.lineTo(tipX - 3, tipY);
      ctx.stroke();
      ctx.fillStyle = '#c9ced4';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // depth marker
      if (s.steaming) {
        ctx.strokeStyle = 'rgba(244,194,126,0.7)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tipX + 18, surf);
        ctx.lineTo(tipX + 60, surf);
        ctx.moveTo(tipX + 18, tipY);
        ctx.lineTo(tipX + 60, tipY);
        ctx.stroke();
        ctx.setLineDash([]);
        const cm = Math.max(0, (tipY - surf) / PX_PER_CM);
        const what = s.stretching ? (s.depth < 0.3 ? '进气：尖叫，大泡' : s.depth < 1.3 ? '进气：嘶嘶声，卷入空气' : '太深：吸不进空气') : '打绵：涡流切碎气泡';
        CM.charts.label(ctx, what, VW / 2, 40, '#fff3e2', 'center', '600 18px -apple-system, sans-serif');
        CM.charts.label(ctx, `喷嘴在液面下 ${cm.toFixed(1)} cm`, VW / 2, 64, '#f4c27e', 'center', '600 14px -apple-system, sans-serif');
      }

      // thermometer dial
      const dx = 690;
      const dy = 120;
      ctx.strokeStyle = '#9aa1a9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(dx - 40, dy + 30);
      ctx.lineTo(P.topR - 40, P.botY - 40);
      ctx.stroke();
      ctx.fillStyle = '#e9edf1';
      ctx.beginPath();
      ctx.arc(dx, dy, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbf6ea';
      ctx.beginPath();
      ctx.arc(dx, dy, 46, 0, Math.PI * 2);
      ctx.fill();
      const ang = (v) => (-225 + (clamp(v, 0, 100) / 100) * 270) * (Math.PI / 180);
      ctx.strokeStyle = 'rgba(92,201,139,0.9)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(dx, dy, 38, ang(55), ang(65));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(239,106,90,0.9)';
      ctx.beginPath();
      ctx.arc(dx, dy, 38, ang(70), ang(100));
      ctx.stroke();
      ctx.fillStyle = '#3b3026';
      ctx.font = '600 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      for (const v of [0, 20, 40, 60, 80, 100]) {
        ctx.fillText(String(v), dx + Math.cos(ang(v)) * 26, dy + Math.sin(ang(v)) * 26 + 4);
      }
      ctx.strokeStyle = '#b3261e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(ang(s.temp)) * 40, dy + Math.sin(ang(s.temp)) * 40);
      ctx.stroke();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fill();
      CM.charts.label(ctx, `${s.temp.toFixed(0)}°C`, dx, dy + 76, '#fff3e2', 'center', '700 20px "SF Mono", Menlo, monospace');
      ctx.restore();
    }
  }

  /** Top-down latte art. kind: none | bubbly | blob | cap | heart | tulip. p: pour progress 0..1. */
  function drawArt(canvas, kind, p, cremaColor) {
    const { ctx, W, H } = CM.charts.surface(canvas);
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) / 2 - 4;
    ctx.fillStyle = '#f4f1ec';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ddd8d0';
    ctx.beginPath();
    ctx.arc(cx, cy, R - 5, 0, Math.PI * 2);
    ctx.fill();
    const r = R - 11;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const base = cremaColor || 'rgb(176,108,52)';
    const mixed = kind === 'none' ? 'rgb(196,150,108)' : base;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, mixed);
    g.addColorStop(1, 'rgb(110,62,30)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    const milk = 'rgba(253,250,243,0.97)';
    const e = U.easeInOut(clamp(p, 0, 1));
    ctx.fillStyle = milk;
    if (kind === 'heart' || kind === 'tulip') {
      if (kind === 'tulip') {
        // stacked "wings": each new pour pushes the previous one into a crescent
        const layers = [[0.34, 0.56, 0.3], [0.05, 0.46, 0.24], [-0.19, 0.36, 0.19]];
        layers.forEach(([dy, rx, ry], k) => {
          const f = clamp(e * 3.2 - k, 0, 1);
          if (f <= 0) return;
          if (k > 0) {
            // the new pour pushes into the previous wing and leaves a crescent of crema
            ctx.fillStyle = base;
            ctx.beginPath();
            ctx.ellipse(cx, cy + dy * r + ry * r * 0.22, rx * r * 1.07 * f, ry * r * 1.12 * f, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = milk;
          ctx.beginPath();
          ctx.ellipse(cx, cy + dy * r, rx * r * f, ry * r * f, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        if (e > 0.75) {
          const f = clamp((e - 0.75) / 0.15, 0, 1);
          ctx.fillStyle = base;
          heart(ctx, cx, cy - r * 0.4, r * 0.21 * f);
          ctx.fill();
          ctx.fillStyle = milk;
          heart(ctx, cx, cy - r * 0.42, r * 0.17 * f);
          ctx.fill();
        }
      } else {
        const rr = r * 0.55 * Math.min(1, e * 1.3);
        heart(ctx, cx, cy + r * 0.05, rr);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,90,45,0.35)';
        ctx.lineWidth = 2;
        for (let k = 1; k < 4; k++) {
          heart(ctx, cx, cy + r * 0.05 + k * 2, rr * (1 - k * 0.18));
          ctx.stroke();
        }
      }
      if (e > 0.85) {
        ctx.strokeStyle = milk;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.55);
        ctx.lineTo(cx, cy - r * 0.55 + (e - 0.85) / 0.15 * r * 1.1);
        ctx.stroke();
      }
    } else if (kind === 'blob') {
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.08, cy + r * 0.05, r * 0.5 * e, r * 0.44 * e, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'cap') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82 * e, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bubbly') {
      const rnd = U.rng(13);
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(cx + (rnd() - 0.5) * r * 0.9 * e, cy + (rnd() - 0.5) * r * 0.9 * e, r * (0.12 + rnd() * 0.16) * e, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(160,140,110,0.6)';
      for (let i = 0; i < 30 * e; i++) {
        ctx.beginPath();
        ctx.arc(cx + (rnd() - 0.5) * r * 1.4, cy + (rnd() - 0.5) * r * 1.4, 1 + rnd() * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.4, cy - r * 0.5, r * 0.28, r * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.75);
    ctx.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.7, y - s * 0.95, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 0.95, x + s * 1.25, y - s * 0.05, x, y + s * 0.75);
    ctx.closePath();
  }

  CM.Pitcher = Pitcher;
  CM.latteArt = drawArt;
})();
