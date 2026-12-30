/* The opening panorama: beans travel from the branch to the cup along one
   path and change on the way. Drawn on a single canvas, 1400 × 430. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { lerp, clamp, rgba, mixRgb, hexToRgb } = U;
  const TAU = Math.PI * 2;

  const VIEW = Object.freeze({ w: 1400, h: 430 });
  const PATH = [[96, 176], [150, 300], [330, 300], [398, 282], [520, 236], [560, 196], [640, 196], [700, 250], [806, 118], [852, 118], [852, 300], [930, 330], [1040, 330], [1090, 150], [1090, 262], [1150, 352], [1270, 352], [1306, 268]];
  const COUNT = 46;
  const SPEED = 62; // px/s along the path

  /* Where along the path (0–1) the traveller becomes something else. */
  const STAGES = Object.freeze([
    { id: 'cherry', until: 0.14 }, { id: 'green', until: 0.33 }, { id: 'roast', until: 0.47 },
    { id: 'bean', until: 0.615 }, { id: 'grounds', until: 0.79 }, { id: 'drop', until: 1 },
  ]);

  const RED = hexToRgb('#b3202c');
  const GREEN = hexToRgb('#a9b58a');

  function ellipse(ctx, x, y, rx, ry, rot, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    ctx.fill();
  }

  function bean(ctx, x, y, size, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ellipse(ctx, 0.6, 1.4, size / 2, size * 0.34, 0, 'rgba(0,0,0,0.35)');
    ellipse(ctx, 0, 0, size / 2, size * 0.34, 0, rgba(color));
    ellipse(ctx, -size * 0.08, -size * 0.12, size * 0.28, size * 0.1, 0, 'rgba(255,240,215,0.22)');
    ctx.strokeStyle = 'rgba(20,10,4,0.6)';
    ctx.lineWidth = Math.max(0.8, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(-size * 0.42, 0);
    ctx.quadraticCurveTo(-size * 0.1, size * 0.12, 0, 0);
    ctx.quadraticCurveTo(size * 0.1, -size * 0.12, size * 0.42, 0);
    ctx.stroke();
    ctx.restore();
  }

  function cherry(ctx, x, y, r, ripe = 1) {
    const base = mixRgb(hexToRgb('#7d9a3f'), RED, ripe);
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, rgba(mixRgb(base, [255, 235, 220], 0.5)));
    g.addColorStop(0.4, rgba(base));
    g.addColorStop(1, rgba(mixRgb(base, [30, 5, 10], 0.55)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ellipse(ctx, x + r * 0.1, y + r * 0.82, r * 0.18, r * 0.1, 0, 'rgba(40,10,10,0.6)');
  }

  function steel(ctx, x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    for (const [o, c] of [[0, '#565d65'], [0.22, '#eef1f4'], [0.5, '#a3aab2'], [0.75, '#dfe3e7'], [1, '#5b626a']]) g.addColorStop(o, c);
    return g;
  }

  class Journey {
    constructor(host) {
      this.canvas = U.html('canvas', { class: 'journey', role: 'img', 'aria-label': '从咖啡树、处理、烘焙、研磨、冲煮到一杯咖啡的全景' });
      host.append(this.canvas);
      this.path = U.pipe(PATH, 46, 2);
      this.time = 0;
      const rand = U.rng(12);
      this.items = Array.from({ length: COUNT }, (_, i) => ({
        s: (i / COUNT) * this.path.length, rot: rand() * TAU, tone: rand(), side: rand() * 2 - 1, vr: rand() * 4 - 2,
      }));
      this.leaves = Array.from({ length: 11 }, () => ({ a: rand(), b: rand(), c: rand() }));
      this.setRoast(0.35);
      U.animate(this.canvas, (dt) => this.draw(dt));
    }

    setRoast(degree) {
      this.brown = CM.grains.roastRgb(degree);
    }

    draw(dt) {
      this.time += dt;
      const { ctx, w } = U.fitCanvas(this.canvas);
      const k = w / VIEW.w;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, VIEW.w, VIEW.h);
      this.trail(ctx);
      this.branch(ctx);
      this.bed(ctx);
      this.roaster(ctx);
      this.grinder(ctx);
      this.dripper(ctx);
      this.travellers(ctx, dt);
      this.cup(ctx);
    }

    trail(ctx) {
      ctx.save();
      ctx.strokeStyle = 'rgba(227,154,91,0.16)';
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 9]);
      ctx.lineCap = 'round';
      ctx.lineDashOffset = -this.time * 22;
      ctx.stroke(new Path2D(this.path.d));
      ctx.restore();
      ellipse(ctx, 700, 398, 660, 18, 0, 'rgba(0,0,0,0.35)');
    }

    branch(ctx) {
      const sway = Math.sin(this.time * 0.8) * 2;
      ctx.strokeStyle = '#5a4028';
      ctx.lineCap = 'round';
      for (const [width, x1, y1] of [[8, 214, 92], [5, 60, 188]]) {
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(18, 60);
        ctx.quadraticCurveTo(90, 86 + sway, x1, y1 + sway);
        ctx.stroke();
      }
      this.leaves.forEach((l, i) => {
        const x = 24 + i * 19;
        const y = 66 + i * 3 + sway + (i % 2 ? -26 : 26) * (0.7 + l.a * 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i % 2 ? -0.7 : 0.8) + l.b * 0.5 + sway * 0.01);
        const g = ctx.createLinearGradient(-34, 0, 34, 0);
        g.addColorStop(0, '#1f4a2a');
        g.addColorStop(1, '#4f8a45');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.quadraticCurveTo(0, -20, 36, 0);
        ctx.quadraticCurveTo(0, 20, -34, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(190,225,160,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-32, 0);
        ctx.lineTo(34, 0);
        ctx.stroke();
        ctx.restore();
      });
      for (const [x, y, r, ripe] of [[70, 112, 14, 1], [94, 128, 15, 1], [118, 116, 13, 0.75], [84, 148, 14, 1], [144, 126, 12, 0.35], [108, 150, 14, 1], [166, 112, 11, 0.1], [132, 148, 13, 0.95]]) {
        cherry(ctx, x, y + sway, r, ripe);
      }
    }

    /** Raised drying bed under the sun. */
    bed(ctx) {
      const sun = ctx.createRadialGradient(330, 92, 6, 330, 92, 86);
      sun.addColorStop(0, 'rgba(255,214,130,0.95)');
      sun.addColorStop(0.24, 'rgba(255,190,90,0.5)');
      sun.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(230, 0, 200, 190);
      ctx.fillStyle = '#7a5532';
      for (const x of [238, 330, 422]) ctx.fillRect(x - 4, 322, 8, 70);
      ctx.fillStyle = '#a57a4a';
      ctx.fillRect(222, 312, 216, 11);
      const rand = U.rng(4);
      for (let i = 0; i < 74; i++) {
        const x = 230 + rand() * 200;
        const y = 311 - rand() * 12;
        bean(ctx, x, y, 13, rand() * TAU, mixRgb(GREEN, [214, 196, 140], rand() * 0.7));
      }
      ctx.strokeStyle = 'rgba(255,230,190,0.28)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const y0 = 292 - ((this.time * 16 + i * 22) % 88);
        ctx.globalAlpha = clamp((y0 - 204) / 60, 0, 1);
        ctx.beginPath();
        for (let t = 0; t < 26; t += 2) ctx.lineTo(262 + i * 44 + Math.sin(t * 0.32 + this.time * 2 + i) * 4, y0 - t);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    roaster(ctx) {
      const [cx, cy, R] = [600, 226, 82];
      ctx.fillStyle = '#26292d';
      ctx.fillRect(cx - 104, 330, 208, 14);
      for (const x of [cx - 92, cx + 80]) ctx.fillRect(x, 340, 12, 54);
      // burner
      for (let i = 0; i < 7; i++) {
        const x = cx - 54 + i * 18;
        const h = 17 + Math.sin(this.time * 11 + i * 1.7) * 4;
        const g = ctx.createLinearGradient(0, 330, 0, 330 - h);
        g.addColorStop(0, 'rgba(90,150,255,0.9)');
        g.addColorStop(0.5, 'rgba(255,150,60,0.85)');
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 6, 330);
        ctx.quadraticCurveTo(x, 330 - h * 1.7, x + 6, 330);
        ctx.fill();
      }
      ctx.fillStyle = steel(ctx, cx - R - 14, cx + R + 14);
      ctx.beginPath();
      ctx.arc(cx, cy, R + 13, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#17100c';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#5e656d';
      ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const a = this.time * 1.9 + (i / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        ctx.lineTo(Math.cos(a + 0.22) * (R - 21), Math.sin(a + 0.22) * (R - 21));
        ctx.stroke();
      }
      ctx.restore();
      const rand = U.rng(6);
      for (let i = 0; i < 54; i++) {
        // beans ride up one side of the drum and tumble down
        const phase = (rand() + this.time * (0.24 + rand() * 0.14)) % 1;
        const lane = 0.45 + rand() * 0.5;
        const a = lerp(2.5, 0.05, phase) + (phase > 0.8 ? (phase - 0.8) * 6 : 0);
        const f = phase > 0.8 ? lerp(lane, 0.3, (phase - 0.8) * 5) : lane;
        const shade = mixRgb(GREEN, this.brown, 0.35 + rand() * 0.65);
        bean(ctx, cx + Math.cos(a) * (R - 10) * f, cy + Math.sin(a) * (R - 10) * f, 15, a * 3 + i, shade);
      }
      ctx.fillStyle = steel(ctx, cx - 40, cx + 40);
      ctx.beginPath();
      ctx.moveTo(cx - 44, 92);
      ctx.lineTo(cx + 44, 92);
      ctx.lineTo(cx + 17, 136);
      ctx.lineTo(cx - 17, 136);
      ctx.fill();
    }

    grinder(ctx) {
      const cx = 852;
      ctx.fillStyle = 'rgba(255,233,207,0.09)';
      ctx.strokeStyle = 'rgba(255,233,207,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 62, 96);
      ctx.lineTo(cx + 62, 96);
      ctx.lineTo(cx + 24, 168);
      ctx.lineTo(cx - 24, 168);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const rand = U.rng(9);
      for (let i = 0; i < 38; i++) {
        const f = rand();
        bean(ctx, cx + (rand() * 2 - 1) * lerp(44, 14, f), 118 + f * 46, 14, rand() * TAU, mixRgb(this.brown, [20, 8, 2], rand() * 0.3));
      }
      ctx.fillStyle = steel(ctx, cx - 54, cx + 54);
      ctx.beginPath();
      ctx.roundRect(cx - 54, 168, 108, 222, 14);
      ctx.fill();
      ctx.fillStyle = '#17100c';
      ctx.beginPath();
      ctx.roundRect(cx - 44, 178, 88, 104, 9);
      ctx.fill();
      ctx.fillStyle = steel(ctx, cx - 34, cx + 34);
      ctx.beginPath();
      ctx.moveTo(cx - 7, 184);
      ctx.lineTo(cx + 7, 184);
      ctx.lineTo(cx + 34, 268);
      ctx.lineTo(cx - 34, 268);
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = this.time * 5 + (i / 9) * TAU;
        if (Math.cos(a) < 0) continue;
        ctx.strokeStyle = `rgba(25,28,32,${0.25 + 0.55 * Math.cos(a)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let t = 0; t <= 6; t++) ctx.lineTo(cx + Math.sin(a + t * 0.18) * lerp(7, 34, t / 6), 184 + t * 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#8f979f';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 44, 184);
        ctx.lineTo(cx + s * 26, 184);
        ctx.quadraticCurveTo(cx + s * 24, 232, cx + s * 38, 268);
        ctx.lineTo(cx + s * 44, 268);
        ctx.fill();
      }
    }

    dripper(ctx) {
      const cx = 1090;
      ctx.fillStyle = 'rgba(240,248,255,0.12)';
      ctx.strokeStyle = 'rgba(235,245,255,0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 68, 158);
      ctx.lineTo(cx + 68, 158);
      ctx.lineTo(cx + 13, 252);
      ctx.lineTo(cx - 13, 252);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const level = 186 + Math.sin(this.time * 0.9) * 5;
      const half = (y) => lerp(64, 12, (y - 158) / 94);
      ctx.fillStyle = 'rgba(120,70,32,0.82)';
      ctx.beginPath();
      ctx.moveTo(cx - half(level), level);
      ctx.lineTo(cx + half(level), level);
      ctx.lineTo(cx + 12, 250);
      ctx.lineTo(cx - 12, 250);
      ctx.fill();
      ctx.fillStyle = rgba(mixRgb(this.brown, [30, 14, 6], 0.35));
      ctx.beginPath();
      ctx.moveTo(cx - half(210), 210);
      ctx.quadraticCurveTo(cx, 222, cx + half(210), 210);
      ctx.lineTo(cx + 12, 250);
      ctx.lineTo(cx - 12, 250);
      ctx.fill();
      // kettle spout with its stream
      const swing = Math.sin(this.time * 1.8) * 20;
      ctx.strokeStyle = '#c3c9cf';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 150 + swing, 66);
      ctx.bezierCurveTo(cx + 104 + swing, 112, cx + 74 + swing, 26, cx + 16 + swing, 56);
      ctx.stroke();
      ctx.fillStyle = steel(ctx, cx + 128 + swing, cx + 214 + swing);
      ctx.beginPath();
      ctx.moveTo(cx + 144 + swing, 26);
      ctx.lineTo(cx + 206 + swing, 26);
      ctx.lineTo(cx + 218 + swing, 94);
      ctx.lineTo(cx + 132 + swing, 94);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,225,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 14 + swing, 58);
      ctx.lineTo(cx + 9 + swing, level);
      ctx.stroke();
      ctx.fillStyle = '#cfd5db';
      ctx.fillRect(cx - 40, 252, 80, 7);
      ctx.fillStyle = 'rgba(225,240,255,0.08)';
      ctx.strokeStyle = 'rgba(225,240,255,0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 52, 262, 104, 124, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(92,42,16,0.88)';
      ctx.beginPath();
      ctx.roundRect(cx - 48, 338, 96, 44, [4, 4, 13, 13]);
      ctx.fill();
    }

    travellers(ctx, dt) {
      const { length } = this.path;
      const sorted = this.items;
      for (const q of sorted) {
        q.s = (q.s + SPEED * dt) % length;
        q.rot += q.vr * dt;
        const f = q.s / length;
        const [x, y] = U.pointAt(this.path, q.s);
        const stage = STAGES.find((s) => f <= s.until).id;
        const px = x + q.side * 7;
        const py = y + q.side * 5;
        // inside a machine the crowd drawn there takes over
        if (stage === 'cherry') cherry(ctx, px, py, 9);
        else if (stage === 'green') bean(ctx, px, py, 16, q.rot, GREEN);
        else if (stage === 'roast') bean(ctx, px, py, 17, q.rot, mixRgb(GREEN, this.brown, clamp((f - 0.36) / 0.09, 0, 1)));
        else if (stage === 'bean') bean(ctx, px, py, 18, q.rot, this.brown);
        else if (stage === 'grounds') {
          ctx.fillStyle = rgba(mixRgb(this.brown, [199, 146, 87], 0.25 + q.tone * 0.3));
          for (let i = 0; i < 6; i++) {
            const a = q.rot + i * 1.9;
            const r = 3 + ((i * 37) % 7);
            ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.6, 2.6);
          }
        } else ellipse(ctx, x, y, 3.4, 4.6, 0, 'rgba(150,84,38,0.95)');
      }
    }

    cup(ctx) {
      const cx = 1306;
      ellipse(ctx, cx, 384, 78, 12, 0, '#d9d3c8');
      ctx.strokeStyle = '#f4f0e8';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(cx + 57, 322, 21, -1.35, 1.6);
      ctx.stroke();
      const g = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
      g.addColorStop(0, '#cfc7b9');
      g.addColorStop(0.3, '#fffdf8');
      g.addColorStop(1, '#b9b0a1');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - 60, 284);
      ctx.bezierCurveTo(cx - 58, 356, cx - 38, 380, cx, 380);
      ctx.bezierCurveTo(cx + 38, 380, cx + 58, 356, cx + 60, 284);
      ctx.fill();
      ellipse(ctx, cx, 284, 60, 14, 0, '#efe9dd');
      ellipse(ctx, cx, 286, 53, 11, 0, '#3f1c0c');
      ellipse(ctx, cx - 12, 284, 26, 4, 0, 'rgba(200,120,60,0.45)');
      ctx.strokeStyle = 'rgba(255,240,220,0.35)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let t = 0; t <= 60; t += 4) {
          ctx.globalAlpha = 0.5 * (1 - t / 60);
          ctx.lineTo(cx - 24 + i * 24 + Math.sin(t * 0.11 + this.time * 1.8 + i * 2) * 6, 266 - t);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  CM.Journey = Journey;
})();
