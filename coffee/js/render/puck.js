/* Magnified cross-section of the puck during a shot: grains, the wetting
   front, water threading between grains and picking up solubles, and a
   channel when the puck cracks. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { clamp, lerp } = U;

  class Puck {
    constructor(canvas) {
      this.canvas = canvas;
      this.grind = 280;
      this.channel = 0;
      this.sample = null;
      this.flowDots = [];
      this.drops = [];
      this.time = 0;
      this.layout();
      U.animate(canvas, (dt) => this.draw(dt));
    }

    setRecipe(params, channel) {
      this.grind = params.grind;
      this.dose = params.dose;
      this.channel = channel;
      this.layout();
    }

    setSample(sample) {
      this.sample = sample;
    }

    layout() {
      const r = U.rng(Math.round(this.grind));
      const size = clamp(this.grind / 280, 0.55, 1.8);
      this.grains = [];
      const cols = Math.round(46 / size);
      const rows = Math.round(16 / size);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const fx = (i + 0.5 + (r() - 0.5) * 0.7) / cols;
          const fy = (j + 0.5 + (r() - 0.5) * 0.7) / rows;
          const big = 0.65 + r() * 0.7;
          this.grains.push({ fx, fy, rr: big / cols, shade: r() });
          if (r() < 0.35) this.grains.push({ fx: fx + (r() - 0.5) / cols, fy: fy + (r() - 0.5) / rows, rr: 0.28 / cols, shade: r(), fine: true });
        }
      }
      this.crack = [];
      let x = 0.58;
      for (let y = 0; y <= 1.0001; y += 0.05) {
        x += (r() - 0.5) * 0.06;
        this.crack.push([x, y]);
      }
    }

    draw(dt) {
      this.time += dt;
      const { ctx, W, H } = CM.charts.surface(this.canvas);
      const s = this.sample || { saturation: 0, extracted: 0, pressure: 0, flow: 0, pumping: false, preinfusion: false };
      const pad = 16;
      const top = 48;
      const puckH = H - top - 52;
      const left = pad + 10;
      const right = W - pad - 10;
      const pw = right - left;
      // basket walls
      ctx.fillStyle = '#0d0907';
      ctx.fillRect(left - 8, top - 30, pw + 16, puckH + 52);
      ctx.fillStyle = '#9aa1a9';
      ctx.fillRect(left - 8, top - 30, 4, puckH + 48);
      ctx.fillRect(right + 4, top - 30, 4, puckH + 48);
      // shower screen
      ctx.fillStyle = '#c9ced4';
      ctx.fillRect(left - 4, top - 30, pw + 8, 5);
      ctx.fillStyle = '#2a2d31';
      for (let x = left; x < right; x += 9) ctx.fillRect(x, top - 29, 2, 3);
      CM.charts.label(ctx, '分水网', left, top - 36, 'rgba(243,233,220,0.6)', 'left', '11px -apple-system, sans-serif');
      CM.charts.label(ctx, `${s.pressure.toFixed(1)} bar`, right, top - 36, '#5cc98b', 'right', '600 12px "SF Mono", Menlo, monospace');

      const flowing = s.pumping && s.pressure > 0.3;
      const hot = U.tempRgb(s.temp || 93);
      // headspace water
      if (flowing || s.saturation > 0.02) {
        ctx.fillStyle = U.rgba(hot, flowing ? 0.35 : 0.15);
        ctx.fillRect(left - 4, top - 25, pw + 8, 25);
      }
      if (flowing) {
        ctx.strokeStyle = U.rgba(U.mixRgb(hot, [255, 255, 255], 0.4), 0.7);
        ctx.lineWidth = 1;
        for (let x = left + 1; x < right; x += 9) {
          const o = (this.time * 60 + x) % 18;
          ctx.beginPath();
          ctx.moveTo(x, top - 25 + o * 0.6);
          ctx.lineTo(x, top - 21 + o * 0.6);
          ctx.stroke();
        }
      }

      // grains
      const wetY = top + puckH * clamp(s.saturation, 0, 1);
      const ex = clamp(s.extracted, 0, 1);
      const swell = 1 + 0.12 * clamp(s.saturation, 0, 1);
      for (const g of this.grains) {
        const x = left + g.fx * pw;
        const y = top + g.fy * puckH;
        const r = g.rr * pw * swell;
        const wet = y < wetY;
        let c;
        if (wet) {
          const nearCrack = this.channel > 0.15 && Math.abs(g.fx - this.crackX(g.fy)) < 0.06;
          const e = clamp(ex * (g.fine ? 1.4 : 0.9) + (nearCrack ? this.channel * 0.6 : 0), 0, 1);
          c = U.mixRgb([46, 24, 12], [150, 104, 64], e * 0.5);
        } else {
          c = U.mixRgb([126, 86, 54], [152, 108, 70], g.shade);
        }
        ctx.fillStyle = U.rgba(c, 1);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
        ctx.fill();
        if (wet && r > 2.5) {
          ctx.fillStyle = 'rgba(255,230,200,0.12)';
          ctx.beginPath();
          ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // wetting front
      if (s.saturation > 0.01 && s.saturation < 0.995) {
        ctx.strokeStyle = 'rgba(120,190,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(left, wetY);
        ctx.lineTo(right, wetY);
        ctx.stroke();
        ctx.setLineDash([]);
        CM.charts.label(ctx, '水锋', right - 4, wetY - 4, 'rgba(160,210,255,0.8)', 'right', '11px -apple-system, sans-serif');
      }
      // channel
      if (this.channel > 0.15 && s.saturation > 0.3) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,190,120,${0.35 + 0.5 * this.channel})`;
        ctx.shadowColor = 'rgba(255,160,80,0.8)';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2 + 3 * this.channel;
        ctx.beginPath();
        this.crack.forEach(([fx, fy], i) => {
          const x = left + fx * pw;
          const y = top + fy * Math.min(1, s.saturation) * puckH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
        CM.charts.label(ctx, '通道', left + this.crack[6][0] * pw + 10, top + puckH * 0.35, '#ffcf9a', 'left', '600 12px -apple-system, sans-serif');
      }
      // water threading through the bed, picking up colour
      if (flowing) {
        const rate = (s.flow + 0.6) * 22;
        const n = rate * dt;
        for (let i = 0; i < n || Math.random() < n - i; i++) {
          if (i > 12) break;
          const viaCrack = this.channel > 0.15 && Math.random() < this.channel * 0.5;
          this.flowDots.push({ fx: viaCrack ? this.crackX(0) : Math.random(), fy: 0, crack: viaCrack, v: viaCrack ? 1.4 : 0.35 + Math.random() * 0.3 });
        }
      }
      for (let i = this.flowDots.length - 1; i >= 0; i--) {
        const d = this.flowDots[i];
        const limit = clamp(s.saturation, 0, 1);
        d.fy = Math.min(d.fy + d.v * dt * (0.5 + s.flow * 0.4), d.crack ? 1.05 : limit + 0.02);
        if (d.crack) d.fx = this.crackX(d.fy);
        else d.fx += (Math.random() - 0.5) * dt * 0.25;
        if (d.fy >= 1.02 || (!flowing && Math.random() < dt * 2)) {
          this.flowDots.splice(i, 1);
          continue;
        }
        const pick = clamp(d.fy * (1 - ex * 0.7), 0, 1);
        const c = d.crack ? [255, 215, 160] : U.mixRgb([120, 190, 255], [196, 120, 54], pick);
        ctx.fillStyle = U.rgba(c, 0.9);
        ctx.beginPath();
        ctx.arc(left + d.fx * pw, top + d.fy * puckH, d.crack ? 1.8 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.flowDots.length > 500) this.flowDots.splice(0, this.flowDots.length - 500);

      // basket floor with holes
      const floor = top + puckH + 4;
      ctx.fillStyle = '#9aa1a9';
      ctx.fillRect(left - 4, floor, pw + 8, 4);
      ctx.fillStyle = '#0d0907';
      for (let x = left + 3; x < right; x += 7) ctx.fillRect(x, floor, 2, 4);
      CM.charts.label(ctx, '粉碗滤孔', left, floor + 20, 'rgba(243,233,220,0.6)', 'left', '11px -apple-system, sans-serif');
      // drips below
      if (s.flow > 0.03 && Math.random() < s.flow * dt * 18) {
        this.drops.push({ x: left + 10 + Math.random() * (pw - 20), y: floor + 6, vy: 10 });
      }
      const col = U.mixRgb([40, 18, 8], [200, 140, 80], ex);
      ctx.fillStyle = U.rgba(col, 0.95);
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.vy += 300 * dt;
        d.y += d.vy * dt;
        if (d.y > H) {
          this.drops.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 1.6, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const stage = !s.pumping ? (s.saturation > 0.5 ? '已停止' : '待萃取')
        : s.preinfusion ? '预浸泡：低压浸湿' : s.saturation < 0.98 ? '加压：继续浸透' : '萃取中';
      CM.charts.label(ctx, stage, W / 2, top - 36, '#f4c27e', 'center', '600 12px -apple-system, sans-serif');
    }

    crackX(fy) {
      const i = clamp(Math.floor(fy / 0.05), 0, this.crack.length - 1);
      return this.crack[i][0];
    }
  }

  CM.Puck = Puck;
})();
