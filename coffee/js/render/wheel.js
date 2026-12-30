/* A simplified flavour wheel: groups inside, notes outside. The notes of the
   cup in progress grow outward in proportion to their strength. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { svg } = U;

  const TAU = Math.PI * 2;
  const SIZE = 600;
  const C = SIZE / 2;
  const R = Object.freeze({ hole: 62, group: 138, note: 216, max: 284 });
  const GROUP_COLORS = Object.freeze({
    花与茶: '#d89ab4', 水果: '#e58f4e', 发酵: '#8d3b57', 甜香: '#d09a4c', 坚果可可: '#8a5a3c', 香料草本: '#8f6b3e', 烘烤: '#5a524d', 瑕疵: '#6d6a72',
  });

  const at = (r, a) => [C + Math.sin(a) * r, C - Math.cos(a) * r];

  function sector(r0, r1, a0, a1) {
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = at(r1, a0);
    const [x1, y1] = at(r1, a1);
    const [x2, y2] = at(r0, a1);
    const [x3, y3] = at(r0, a0);
    return `M${x0} ${y0} A${r1} ${r1} 0 ${big} 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 ${big} 0 ${x3} ${y3} Z`;
  }

  function caption(text, r, a, cls) {
    const [x, y] = at(r, a);
    const flip = a > Math.PI;
    const deg = (a * 360) / TAU - 90 + (flip ? 180 : 0);
    return svg('text', { x, y, class: cls, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: `rotate(${deg} ${x} ${y})`, text });
  }

  class Wheel {
    /** @param {(noteId: string) => void} onPick */
    constructor(host, onPick) {
      this.root = svg('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'wheel', role: 'group', 'aria-label': '风味轮' });
      host.append(this.root);
      this.cells = {};
      const groups = Object.keys(GROUP_COLORS).map((name) => ({
        name, notes: Object.entries(CM.sensory.NOTES).filter(([, n]) => n.group === name).map(([id, n]) => ({ id, ...n })),
      }));
      const total = groups.reduce((s, g) => s + g.notes.length, 0);
      let a = 0;
      for (const g of groups) {
        const span = (g.notes.length / total) * TAU;
        this.root.append(svg('path', { d: sector(R.hole, R.group, a + 0.008, a + span - 0.008), fill: GROUP_COLORS[g.name], 'fill-opacity': 0.8 }));
        this.root.append(caption(g.name, (R.hole + R.group) / 2, a + span / 2, 'wheel-group'));
        g.notes.forEach((n, i) => {
          const a0 = a + (i / g.notes.length) * span + 0.008;
          const a1 = a + ((i + 1) / g.notes.length) * span - 0.008;
          const grown = svg('path', { class: 'grown', fill: n.color });
          const cell = svg('g', { class: 'wheel-note', tabindex: 0, role: 'button', 'aria-label': `${n.name}：${n.eg}` }, [
            svg('path', { d: sector(R.group + 3, R.note, a0, a1), fill: n.color, class: 'base' }), grown,
            caption(n.name, (R.group + R.note) / 2 + 2, (a0 + a1) / 2, 'wheel-text'),
          ]);
          const pick = () => onPick(n.id);
          cell.addEventListener('click', pick);
          cell.addEventListener('mouseenter', pick);
          cell.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            pick();
          });
          this.cells[n.id] = { cell, grown, a0, a1 };
          this.root.append(cell);
        });
        a += span;
      }
      this.score = svg('text', { x: C, y: C + 2, class: 'wheel-centre', 'text-anchor': 'middle', 'dominant-baseline': 'central', text: '这一杯' });
      this.root.append(this.score);
    }

    /** Grow the notes of a cup: [{ id, weight }]. */
    setNotes(notes) {
      for (const [id, { cell, grown, a0, a1 }] of Object.entries(this.cells)) {
        const w = notes.find((n) => n.id === id)?.weight || 0;
        grown.setAttribute('d', w ? sector(R.note + 3, R.note + 6 + (R.max - R.note - 6) * Math.min(1, w / 9), a0, a1) : '');
        cell.classList.toggle('in-cup', w > 1.2);
      }
    }

    select(id) {
      for (const [key, { cell }] of Object.entries(this.cells)) cell.classList.toggle('on', key === id);
    }

    /** Dim notes that do not come from this source (null: show all). */
    filter(from) {
      for (const [id, { cell }] of Object.entries(this.cells)) cell.classList.toggle('dim', Boolean(from) && CM.sensory.NOTES[id].from !== from);
    }
  }

  CM.Wheel = Wheel;
})();
