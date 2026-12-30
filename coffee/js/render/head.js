/* Cut-away of a head: where taste ends and smell begins. Aroma rises from the
   mouth to the nose from behind; pinching the nose stops it. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { lerp, clamp } = U;
  const TAU = Math.PI * 2;

  const VIEW = Object.freeze({ w: 620, h: 520 });
  const SNIFF = [[78, 246], [128, 232], [190, 214], [250, 196], [296, 160]]; // in through the nostrils
  const RETRO = [[210, 344], [300, 338], [362, 330], [382, 280], [350, 226], [300, 196], [282, 160]]; // up behind the palate
  const SIP = [[44, 346], [112, 336], [190, 308], [300, 312], [386, 372], [402, 480]];

  const face = new Path2D('M300 24 C190 22 126 84 122 168 C120 190 112 204 98 222 C84 240 66 254 70 264 C74 274 92 272 102 276 C96 288 90 296 92 304 C94 312 104 314 104 320 C98 326 92 334 96 344 C100 354 116 352 116 366 C116 392 118 414 146 422 C190 432 238 424 262 438 C280 450 284 480 284 512 L520 512 C516 440 540 390 556 330 C590 200 540 30 300 24 Z');
  const nose = new Path2D('M92 256 C122 244 150 226 176 202 C206 176 254 156 300 156 C346 158 372 188 380 226 C386 262 384 300 380 326 L356 326 C356 300 356 284 340 272 C300 258 200 266 150 272 C124 276 100 272 92 268 Z');
  const mouth = new Path2D('M106 318 C140 300 170 292 210 290 C268 288 316 288 340 296 C356 304 360 322 380 326 C392 356 412 392 416 430 L420 512 L388 512 L384 440 C376 408 352 392 330 392 C260 400 170 404 130 384 C116 372 112 340 106 334 Z');
  const tongue = new Path2D('M128 366 C150 332 204 318 262 322 C318 326 352 348 366 388 C340 398 200 408 146 396 C132 390 122 380 128 366 Z');
  const FACE_BULB = { x: 296, y: 142 };

  class Head {
    constructor(host) {
      this.canvas = U.html('canvas', { class: 'head-view', role: 'img', 'aria-label': '头部剖面：舌头尝味道，香气从口腔后方上升到鼻腔' });
      host.append(this.canvas);
      this.pinched = 0;
      this.target = 0;
      this.time = 0;
      this.colors = ['#f2c14e', '#e7a7c8', '#c98f5a'];
      this.paths = { sniff: U.pipe(SNIFF, 40, 2), retro: U.pipe(RETRO, 46, 2), sip: U.pipe(SIP, 30, 2) };
      const rand = U.rng(5);
      this.puffs = Array.from({ length: 46 }, (_, i) => ({ f: i / 46, side: rand() * 2 - 1, size: 2 + rand() * 3, tone: Math.floor(rand() * 9) }));
      U.animate(this.canvas, (dt) => this.draw(dt));
    }

    pinch(on) { this.target = on ? 1 : 0; }

    /** Colours of the aroma notes that travel to the nose. */
    setNotes(notes) {
      if (notes.length) this.colors = notes.slice(0, 5).map((n) => CM.sensory.NOTES[n.id].color);
    }

    draw(dt) {
      this.time += dt;
      this.pinched = lerp(this.pinched, this.target, 1 - Math.exp(-dt * 6));
      const { ctx, w } = U.fitCanvas(this.canvas);
      const k = w / VIEW.w;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, VIEW.w, VIEW.h);
      this.anatomy(ctx);
      this.drink(ctx);
      this.stream(ctx, this.paths.sniff, 0.2, 14);
      this.stream(ctx, this.paths.retro, 0.24, 32);
      this.receptors(ctx);
      this.fingers(ctx);
      this.captions(ctx);
    }

    anatomy(ctx) {
      const skin = ctx.createLinearGradient(70, 0, 560, 0);
      skin.addColorStop(0, '#8a5b41');
      skin.addColorStop(1, '#4a2e20');
      ctx.fillStyle = skin;
      ctx.fill(face);
      ctx.strokeStyle = 'rgba(255,220,190,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke(face);
      const cave = ctx.createLinearGradient(0, 150, 0, 500);
      cave.addColorStop(0, '#2a1512');
      cave.addColorStop(1, '#1a0d0a');
      ctx.fillStyle = cave;
      ctx.fill(nose);
      ctx.fill(mouth);
      ctx.strokeStyle = 'rgba(255,170,150,0.35)';
      ctx.stroke(nose);
      ctx.stroke(mouth);
      // folds inside the nose
      ctx.strokeStyle = 'rgba(214,122,108,0.55)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      for (const [x0, y0, x1, y1] of [[170, 246, 316, 236], [196, 220, 326, 208], [232, 194, 322, 184]]) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 16, x1, y1);
        ctx.stroke();
      }
      const flesh = ctx.createLinearGradient(0, 318, 0, 400);
      flesh.addColorStop(0, '#d9776b');
      flesh.addColorStop(1, '#8f3d38');
      ctx.fillStyle = flesh;
      ctx.fill(tongue);
      ctx.fillStyle = 'rgba(255,225,215,0.5)';
      const rand = U.rng(3);
      for (let i = 0; i < 70; i++) {
        const u = rand();
        const x = lerp(142, 350, u);
        const top = 366 - Math.sin(u * Math.PI) * 42 + u * 8;
        ctx.beginPath();
        ctx.arc(x, top + 5 + rand() * 9, 1.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#f3e9dc';
      ctx.fillRect(114, 300, 9, 17);
      ctx.fillRect(116, 366, 8, 15);
      // smell receptors sit at the very top, the brain right above
      ctx.fillStyle = 'rgba(244,194,126,0.12)';
      ctx.beginPath();
      ctx.ellipse(400, 104, 128, 66, -0.1, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,194,126,0.4)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    drink(ctx) {
      ctx.save();
      ctx.clip(mouth);
      ctx.strokeStyle = 'rgba(120,58,24,0.85)';
      ctx.lineWidth = 9;
      ctx.setLineDash([46, 22]);
      ctx.lineDashOffset = -this.time * 46;
      ctx.stroke(new Path2D(this.paths.sip.d));
      ctx.restore();
    }

    stream(ctx, path, speed, count) {
      const open = 1 - this.pinched;
      for (const q of this.puffs.slice(0, count)) {
        const f = (q.f * (this.puffs.length / count) + this.time * speed) % 1;
        // with the nose shut the air stands still, so nothing reaches the top
        const reach = f * lerp(0.42, 1, open);
        const [x, y] = U.pointAt(path, reach * path.length);
        const spread = 4 + 9 * f;
        ctx.globalAlpha = clamp(Math.sin(f * Math.PI) * 1.3, 0, 0.9) * lerp(0.3, 1, open);
        ctx.fillStyle = this.colors[q.tone % this.colors.length];
        ctx.beginPath();
        ctx.arc(x + q.side * spread, y + Math.sin(this.time * 2 + q.f * 40) * 3 + q.side * spread * 0.4, q.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    receptors(ctx) {
      const glow = 1 - this.pinched;
      const { x, y } = FACE_BULB;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 48);
      g.addColorStop(0, `rgba(255,220,150,${0.75 * glow})`);
      g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 50, y - 50, 100, 100);
      ctx.fillStyle = '#f4c27e';
      ctx.beginPath();
      ctx.ellipse(x + 6, y - 4, 34, 8, -0.08, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f4c27e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 20 + i * 10, y + 2);
        ctx.lineTo(x - 22 + i * 10, y + 15);
        ctx.stroke();
      }
    }

    fingers(ctx) {
      if (this.pinched < 0.02) return;
      ctx.save();
      ctx.globalAlpha = this.pinched;
      ctx.translate(-26 * (1 - this.pinched), 10 * (1 - this.pinched));
      ctx.fillStyle = '#b98261';
      ctx.strokeStyle = 'rgba(60,30,18,0.7)';
      ctx.lineWidth = 2;
      for (const [x, y, rot] of [[60, 236, -0.35], [62, 282, 0.3]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.roundRect(-62, -15, 108, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,225,205,0.65)';
        ctx.beginPath();
        ctx.roundRect(20, -9, 20, 13, 6);
        ctx.fill();
        ctx.fillStyle = '#b98261';
        ctx.restore();
      }
      ctx.restore();
    }

    captions(ctx) {
      const tag = (text, x, y, align = 'left') => CM.charts.label(ctx, text, x, y, 'rgba(255,240,222,0.92)', align, '600 15px -apple-system, "PingFang SC", sans-serif');
      const rule = (x0, y0, x1, y1) => {
        ctx.strokeStyle = 'rgba(255,240,222,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      };
      rule(326, 132, 356, 108);
      tag('嗅觉感受器', 360, 106);
      rule(384, 262, 424, 250);
      tag('鼻后通道', 428, 255);
      rule(330, 352, 430, 336);
      tag('舌头：酸甜苦咸鲜', 434, 341);
      tag('咖啡', 4, 352);
      if (this.pinched < 0.5) tag('闻', 40, 222);
    }
  }

  CM.Head = Head;
})();
