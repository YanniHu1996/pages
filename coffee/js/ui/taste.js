/* Tasting: taste and smell, the flavour wheel, the strength–extraction map,
   the diagnosis bench and the card of the cup in progress. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;
  const { $, html, esc } = U;
  const K = CM.controls;

  const SOURCES = Object.freeze({ bean: '豆子', process: '处理法', roast: '烘焙', defect: '出了问题' });
  const SOURCE_LINKS = Object.freeze({ bean: '#b-variety', process: '#b-story', roast: '#r-levels', defect: '#t-doctor' });

  /* ---------- taste and smell ---------- */

  function initSenses() {
    const host = $('#t-head');
    if (!host) return;
    const head = new CM.Head(host);
    const btn = $('#t-pinch');
    let pinched = false;
    const draw = () => {
      const { cup } = CM.cup.out;
      head.setNotes(cup.notes);
      head.pinch(pinched);
      btn.setAttribute('aria-pressed', String(pinched));
      btn.textContent = pinched ? '松开鼻子' : '捏住鼻子试试';
      $('#t-sense-notes').innerHTML = K.noteChips(cup.notes);
      $('#t-sense-notes').classList.toggle('gone', pinched);
      $('#t-sense-read').innerHTML = pinched
        ? '只剩酸、甜、苦和口感。花香、果香、焦糖香全没了，感冒时喝咖啡没味道就是这个原因。'
        : `这一杯里能闻到的：${cup.notes.slice(0, 3).map((n) => CM.sensory.NOTES[n.id].name).join('、')}。它们不在舌头上，是从喉咙后面飘上去的。`;
    };
    btn.addEventListener('click', () => {
      pinched = !pinched;
      draw();
    });
    U.on('cup', draw);
    draw();
  }

  /* ---------- wheel ---------- */

  function initWheel() {
    const host = $('#t-wheel-host');
    if (!host) return;
    const { NOTES } = CM.sensory;
    let current = null;
    const show = (id) => {
      current = id;
      wheel.select(id);
      const n = NOTES[id];
      const mine = CM.cup.out.cup.notes.find((x) => x.id === id);
      $('#t-note').innerHTML = `<div class="tag">${esc(n.group)}</div><h3><i style="background:${n.color}"></i>${esc(n.name)}</h3>
        <p class="role">像${esc(n.eg)}</p><p>${esc(n.why)}</p>
        ${n.roast ? '<div class="window"></div>' : ''}
        <p class="note">${mine ? `这一杯里有，强度约 ${Math.min(10, mine.weight).toFixed(1)} / 10。` : '这一杯里几乎没有。'}来源：<a href="${SOURCE_LINKS[n.from]}">${SOURCES[n.from]}</a></p>`;
      const win = $('#t-note .window');
      if (win) {
        const [centre, width] = n.roast;
        const degree = CM.cup.recipe.roast.degree;
        const stops = Array.from({ length: 11 }, (_, i) => `rgba(244,194,126,${Math.exp(-(((i / 10 - centre) / width) ** 2)).toFixed(2)}) ${i * 10}%`).join(',');
        win.innerHTML = `<div class="band" style="background:linear-gradient(90deg,${stops})"><b style="left:${Math.min(100, degree * 100)}%"></b></div><div class="scale"><span>浅烘</span><span>越亮越容易出现，竖线是这一杯</span><span>深烘</span></div>`;
      }
    };
    const wheel = new CM.Wheel(host, show);
    const seg = K.segmented('来源', [{ id: '', name: '全部' }, ...Object.entries(SOURCES).map(([id, name]) => ({ id, name }))], '', (id) => wheel.filter(id || null));
    $('#t-wheel-filter').append(seg.el);
    const draw = () => {
      const { notes } = CM.cup.out.cup;
      wheel.setNotes(notes);
      show(current || notes[0]?.id || 'caramel');
    };
    U.on('cup', draw);
    draw();
  }

  /* ---------- compass ---------- */

  const KNOBS = ['finer', 'coarser', 'hotter', 'cooler', 'more', 'less', 'longer', 'shorter'];
  const TRAIL_MAX = 8;

  function initCompass() {
    const canvas = $('#t-map');
    if (!canvas) return;
    const { chain, cup, doctor } = CM;
    const pad = $('#t-knobs');
    let trail = [];
    let undo = [];
    let hover = null;
    let moves = [];

    const back = html('button', { type: 'button', class: 'btn ghost', text: '退回一步' });
    back.addEventListener('click', () => {
      const last = undo[undo.length - 1];
      if (!last) return;
      undo = undo.slice(0, -1);
      trail = trail.slice(0, -1);
      cup.set(last, 'compass');
    });

    const render = () => CM.compass.draw(canvas, {
      now: CM.compass.point(cup.out), trail, moves: moves.map((m) => ({ ...m, on: m.id === hover })), target: cup.out.brew.target,
    });

    function rebuild(evt) {
      if (evt && evt.from !== 'compass') {
        trail = [];
        undo = [];
      }
      const { recipe } = cup;
      moves = doctor.MOVES.filter((m) => KNOBS.includes(m.id)).map((m) => {
        const patch = m.make(recipe);
        return patch && { id: m.id, text: m.text, why: m.why, patch, to: CM.compass.point(chain.run(chain.merge(recipe, patch))) };
      }).filter(Boolean);
      pad.replaceChildren(...moves.map((m) => {
        const b = html('button', { type: 'button', class: 'knob' }, [html('b', { text: m.text }), html('span', { text: m.why })]);
        const enter = () => {
          hover = m.id;
          render();
        };
        b.addEventListener('mouseenter', enter);
        b.addEventListener('focus', enter);
        b.addEventListener('mouseleave', () => {
          hover = null;
          render();
        });
        b.addEventListener('click', () => {
          trail = [...trail, CM.compass.point(cup.out)].slice(-TRAIL_MAX);
          undo = [...undo, cup.recipe].slice(-TRAIL_MAX);
          cup.update(m.patch, 'compass');
        });
        return b;
      }), back);
      back.disabled = undo.length === 0;
      const { brew, cup: c } = cup.out;
      $('#t-map-read').innerHTML = `${esc(cup.summary('brew').title)}：萃取率 <b>${brew.ey.toFixed(1)}%</b>，浓度 <b>${brew.tds.toFixed(brew.tds < 3 ? 2 : 1)}%</b>。${esc(c.text)}`;
      render();
    }
    U.on('cup', rebuild);
    window.addEventListener('resize', render);
    rebuild();
  }

  /* ---------- diagnosis ---------- */

  function initDoctor() {
    const host = $('#t-symptoms');
    if (!host) return;
    const { chain, cup, doctor } = CM;
    const PRACTICE = [
      { name: '我的这一杯', recipe: null },
      ...chain.PRESETS.filter((p) => p.bad).map((p) => ({ name: p.name.replace('翻车：', '练习：'), recipe: p.recipe, bad: true })),
    ];
    let patient = null; // null: the shared cup
    let symptom = 'sour';
    const recipe = () => patient || cup.recipe;

    const who = K.presets(PRACTICE, (p) => {
      patient = p.recipe;
      symptom = worst(recipe());
      draw();
    });
    $('#t-patient').append(who.el);
    who.press(PRACTICE[0]);

    /** The complaint someone would most likely have about this cup. */
    function worst(r) {
      const out = chain.run(r);
      const usual = chain.run(chain.baseline(r.brew.method));
      return doctor.SYMPTOMS.map((s) => ({ id: s.id, excess: s.badness(out) - s.badness(usual) }))
        .reduce((a, b) => (b.excess > a.excess ? b : a)).id;
    }

    const buttons = doctor.SYMPTOMS.map((s) => {
      const b = html('button', { type: 'button', class: 'symptom' }, [html('b', { text: s.name }), html('span', { text: s.hint })]);
      b.addEventListener('click', () => {
        symptom = s.id;
        draw();
      });
      host.append(b);
      return { id: s.id, b };
    });

    function apply(patch) {
      if (patient) {
        patient = chain.merge(patient, patch);
        draw();
      } else cup.update(patch, 'doctor');
    }

    function adviceItem(a, i, before) {
      const el = html('div', { class: 'advice' }, [
        html('span', { class: 'rank', text: String(i + 1) }),
        html('div', { html: `<b>${esc(a.text)}</b><p>${esc(a.why)} <a href="${a.station === 'brew' ? K.brewLink(recipe().brew.method) : K.LINKS[a.station]}">去${K.NAMES[a.station]}看看</a></p>
          <div class="gain"><span>改善</span><i style="width:${Math.min(100, a.gain * 22)}%"></i><em>协调度 ${before} → ${a.score}</em></div>` }),
      ]);
      const btn = html('button', { type: 'button', class: 'icon-btn', text: '试一下' });
      btn.addEventListener('click', () => apply(a.patch));
      el.append(btn);
      return el;
    }

    function draw() {
      for (const { id, b } of buttons) b.setAttribute('aria-pressed', String(id === symptom));
      const out = chain.run(recipe());
      const list = doctor.advise(recipe(), symptom);
      const box = $('#t-advice');
      const now = list.filter((a) => a.now);
      const later = list.filter((a) => !a.now);
      box.replaceChildren();
      for (const [title, part] of [['手上这包豆子，马上能改', now], ['下次买豆子时', later]]) {
        if (!part.length) continue;
        box.append(html('h4', { text: title }), ...part.map((a, i) => adviceItem(a, i, out.cup.score)));
      }
      if (!list.length) box.append(html('p', { class: 'note', text: '这一杯没有这个毛病，或者已经调到头了。换个症状看看，或者挑一个“练习”。' }));
      $('#t-patient-state').innerHTML = `<div class="score"><b>${out.cup.score}</b><span>协调度</span></div><p class="say">${esc(out.cup.text)}</p>${K.tasteBars(out.cup.taste)}`;
    }
    U.on('cup', () => { if (!patient) draw(); });
    symptom = worst(recipe());
    draw();
  }

  /* ---------- the card ---------- */

  /** One line per station, for reading and for copying. */
  function recipeLines(out) {
    const r = out.recipe;
    const o = CM.bean.ORIGINS.find((x) => x.id === r.bean.origin);
    const g = out.grind.result;
    const b = r.brew[out.brew.method];
    const amount = out.brew.method === 'espresso' ? `${b.dose} g 粉，出 ${out.brew.beverage.toFixed(0)} g${b.milk ? `，加 ${b.milk} g 牛奶` : ''}`
      : `${b.dose} g 粉，${Math.round(b.dose * b.ratio)} g 水（1:${b.ratio}）`;
    return [
      { id: 'bean', head: o ? `${o.country} ${o.name}` : '自己搭配的豆子', text: `${CM.bean.VARIETIES[out.bean.variety].name}，海拔 ${out.bean.altitude} 米，${CM.bean.PROCESSES[out.bean.process].name}` },
      { id: 'roast', head: out.roast.level.name, text: `烘好 ${r.roast.days} 天，${CM.roast.STORAGE[r.roast.storage].name}保存。${CM.roast.STAGES[out.fresh.stage].text}` },
      { id: 'grind', head: CM.grinders.TYPES[r.grind.type].name, text: `中位粒径 ${g.d50} μm，细粉 ${g.fines.toFixed(0)}%` },
      { id: 'water', head: '水', text: `硬度 ${r.water.hardness} ppm，碱度 ${r.water.alkalinity} ppm` },
      { id: 'brew', head: CM.chain.methodInfo(out.brew.method).name, text: `${amount}，${b.temp}°C，${CM.cup.time(out.brew.time)}` },
    ];
  }

  function initCard() {
    const host = $('#t-card');
    if (!host) return;
    const draw = () => {
      const { out } = CM.cup;
      host.innerHTML = recipeLines(out).map(({ id, head, text }) => `<li><span class="k">${K.NAMES[id]}</span><div><b>${esc(head)}</b><p>${esc(text)}</p></div><a href="${id === 'brew' ? K.brewLink(out.brew.method) : K.LINKS[id]}">去改</a></li>`).join('');
      const ref = CM.chain.run(CM.chain.baseline(out.brew.method)).cup.taste;
      CM.tasteCharts.radar($('#t-radar'), out.cup.taste, ref);
      $('#t-card-score').innerHTML = `<b>${out.cup.score}</b><span>协调度</span>`;
      $('#t-card-text').textContent = out.cup.text;
      $('#t-card-notes').innerHTML = K.noteChips(out.cup.notes, 6);
    };
    U.on('cup', draw);
    window.addEventListener('resize', draw);
    draw();

    const copy = $('#t-copy');
    copy.addEventListener('click', async () => {
      const { out } = CM.cup;
      const text = [...recipeLines(out).map((l) => `${K.NAMES[l.id]}：${l.head}，${l.text}`), `味道：${out.cup.text}`].join('\n');
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = '已复制';
      } catch {
        copy.textContent = '浏览器不让复制，请手动选取';
      }
      setTimeout(() => { copy.textContent = '复制配方'; }, 1800);
    });
    $('#t-reset').addEventListener('click', () => CM.cup.reset());
  }

  function init() {
    U.safe('senses', initSenses);
    U.safe('wheel', initWheel);
    U.safe('compass', initCompass);
    U.safe('doctor', initDoctor);
    U.safe('card', initCard);
  }

  CM.tasteView = { init };
})();
