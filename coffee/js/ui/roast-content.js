/* All explanatory text of the roasting view, apart from the code that animates it. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const KINDS = Object.freeze({
    drum: { id: 'drum', name: '滚筒', short: '铁筒横着转，火在下面烧。豆子一边翻滚一边受热，烘一锅约 8–15 分钟。' },
    air: { id: 'air', name: '热风', short: '热风从下往上吹，把豆子托起来翻腾。没有铁筒，几乎全靠热空气加热，通常更快。' },
  });

  const NAMES = {
    drum: {
      hopper: '生豆斗', drum: '滚筒', window: '观察窗', probe: '豆温探头', trier: '取样勺', burner: '燃烧器',
      fan: '抽风机', cyclone: '旋风集尘桶', panel: '控制面板', tray: '冷却盘', bean: '切开的豆子', curve: '温度曲线',
    },
    air: {
      chaff: '银皮收集罩', chamber: '烘焙室', probe: '豆温探头', plate: '网孔板', heater: '电热丝',
      fan: '风机', panel: '控制面板', bean: '切开的豆子', curve: '温度曲线',
    },
  };
  const namesFor = (kind) => NAMES[kind];

  const parts = {
    hopper: {
      role: '装好一锅生豆，等温度到了再放下去。',
      how: '<p>烘豆机要先空着烧热。温度稳定后，拉开斗底的插板，整锅豆子几秒钟内落进滚筒。</p><p>生豆是灰绿色的，很硬，闻起来像干草，含水约 11%。</p>',
      params: ['入豆温', '装载量'],
      tip: '每锅的装豆量尽量一样。豆子少了升温快，多了升温慢，同样的火力会烘出不同的结果。',
    },
    drum: {
      role: '不停转动的铁筒，让每颗豆子轮流受热。',
      how: '<p>筒壁内侧焊着几片<b>叶片</b>，把豆子带到高处再撒下来。豆子大部分时间在翻滚或下落，碰到筒壁只是一瞬间，所以不会粘着一面烤焦。</p><p>热量有三条路：贴着铁筒时的<b>传导</b>、热风吹过时的<b>对流</b>、热铁和火发出的<b>辐射</b>。多数滚筒机里，热风出的力最大。</p>',
      params: ['火力', '风门', '装载量'],
      tip: '转得太慢，豆子堆在筒底被烫；转得太快，豆子贴着筒壁一起转，翻不起来。',
    },
    window: {
      role: '隔着玻璃看豆子的颜色。',
      how: '<p>从灰绿到黄，再到浅棕、深棕，颜色是判断烘到哪一步最直观的线索。</p>',
      params: ['烘焙度'],
      tip: '灯光会骗人。同一锅豆子在黄光和白光下看，深浅能差一档。',
    },
    probe: {
      role: '插在豆堆里的温度计，烘焙曲线就是它画出来的。',
      how: '<p>它是一根细金属管，尖端埋在翻滚的豆子中间。读到的其实是<b>豆子和周围热空气混在一起</b>的温度，而且要慢半拍。</p><p>所以刚倒豆时读数会一路往下掉。豆子并没有变凉，是探头正在从热空气的温度，追到冷豆子的温度。</p>',
      params: ['温度曲线'],
      tip: '探头的粗细和位置不同，读数能差十几度。别人的“196°C 一爆”，搬到你的机器上不一定对。',
    },
    trier: {
      role: '不停机就能舀几颗豆子出来看。',
      how: '<p>一根半圆形的长勺，平时插在滚筒里，抽出来就带着几颗豆子。看颜色、闻气味，再推回去。</p><p>气味变化很清楚：干草 → 烤面包 → 焦糖 → 烟味。</p>',
      params: ['烘焙度'],
      tip: '快下豆的那一分钟，烘豆师往往几秒就抽一次。',
    },
    burner: {
      role: '热量的来源。火力大小决定升温快慢。',
      how: '<p>燃气从一排小孔喷出燃烧，加热铁筒，也加热流过的空气。</p><p>火力不是一直开着不动：前段要大，好把水分赶走；转黄以后通常逐步减小，免得最后冲得太快、来不及反应。</p>',
      params: ['火力', '减火'],
      tip: '铁筒又厚又重，存着很多热。关小火以后，要过几十秒才看得出升温变慢，所以要提前动手。',
    },
    fan: {
      role: '把热空气抽过豆堆，带走烟和水汽。',
      how: '<p>风门开大，流过豆子的热空气多，对流加热更强，烟也排得干净；开得太大，热量会被白白吹走。</p>',
      params: ['风门'],
      tip: '烘到后段烟很大，风太小会让豆子沾上烟味。',
    },
    cyclone: {
      role: '把吹出来的银皮和灰尘甩下来，收进桶里。',
      how: '<p>气流斜着冲进圆筒，贴着壁打转。银皮比空气重，被甩到壁上，顺着锥形的底滑进下面的桶，干净的热气从中间抽走。</p><p><b>银皮</b>是贴在生豆表面的一层薄膜，豆子膨胀时就脱落了。</p>',
      params: ['风门'],
      tip: '银皮又干又轻，很容易着火。清桶是每天必做的事。',
    },
    panel: {
      role: '两个旋钮：火和风。烘焙时能动的主要就这两样。',
      how: '<p>屏幕上是探头读数。烘豆师盯着的还有另一个数：<b>升温速率</b>，也就是每分钟升高几度。它比温度本身更早告诉你接下来会发生什么。</p>',
      params: ['火力', '风门'],
      tip: '下一章专门讲怎么看这条曲线。',
    },
    tray: {
      role: '下豆后马上降温，把反应刹住。',
      how: '<p>两百多度的豆子离开滚筒，自己还会继续烘下去。冷却盘底下有风扇往下抽冷空气，搅拌臂不停翻动，几分钟内降到摸着不烫。</p>',
      params: ['下豆时间'],
      tip: '冷得慢，烘焙度会比你想要的更深，香气也跑得更多。',
    },
    chamber: {
      role: '竖着的玻璃筒，豆子在里面像喷泉一样翻腾。',
      how: '<p>热风从底部冲上来，把豆子从中间托到高处；到了上面风变弱，豆子沿着四周落下来，再被卷进中间。</p><p>每颗豆子四面都被热空气包着，受热均匀，也不会贴着热铁被烫焦。</p>',
      params: ['风门', '装载量'],
      tip: '豆子越烘越轻、越大。同样的风，后段会吹得更高，通常要把风调小一点。',
    },
    plate: {
      role: '让风过去，不让豆子掉下去。',
      how: '<p>布满小孔的金属板。风从孔里均匀地冲上来，豆子没有风的时候就停在它上面。</p>',
      params: ['风门'],
      tip: '孔被碎屑堵住，豆子就会有一边翻不动，烘得一块深一块浅。',
    },
    heater: {
      role: '把吹过的空气加热到两三百度。',
      how: '<p>通电的金属丝发红发热，空气从旁边流过就被烤热。它不直接碰到豆子。</p><p>热风机里没有厚重的铁筒存热，关小电，温度马上就跟着变，好处是听话，坏处是经不起停顿。</p>',
      params: ['火力'],
      tip: '家用爆米花机改的烘豆机，就是这个原理。',
    },
    chaff: {
      role: '拦住吹上来的银皮，让热气出去。',
      how: '<p>银皮很轻，一脱落就被风吹到顶上。细网把它挡下来，积在罩子里。</p>',
      params: [],
      tip: '积得太多会挡住风，豆子就翻不动了，每烘一锅都要倒掉。',
    },
    bean: {
      role: '把一颗豆子切开，看里面发生了什么。',
      how: '<p>小圆点是豆子的<b>细胞</b>。一开始装着水分，偏蓝绿；水从外往里慢慢烤干，再后来细胞被气体撑开，变成一个个空洞。</p><p>中间那道 S 形是豆子折叠起来的缝，里面夹着银皮，磨粉时会看到浅色的碎片。</p>',
      params: ['含水', '膨胀', '烘焙度'],
      tip: '烘好的豆子体积大约是生豆的一倍半，却轻了一成多。它变得疏松，才磨得碎、泡得透。',
    },
    curve: {
      role: '探头读到的温度，随时间连成的线。',
      how: '<p>三种底色是三个阶段：<b>脱水</b>、<b>美拉德</b>、<b>发展</b>。亮的部分是已经走过的，虚线是接下来的计划。</p>',
      params: ['温度曲线'],
      tip: '烘豆师记下每一锅的曲线，下次照着走，才烘得出同样的味道。',
    },
  };

  const partsByKind = {
    air: {
      fan: {
        role: '往上吹风，既托起豆子，也把热带进去。',
        how: '<p>风机把空气压过电热丝，再从网孔板冲进烘焙室。风量必须够大，豆子才飘得起来。</p>',
        params: ['风门'],
        tip: '烘完直接关掉电热丝，让风机继续吹，冷风几分钟就把豆子吹凉，不用另外的冷却盘。',
      },
    },
  };
  const part = (kind, id) => (partsByKind[kind] && partsByKind[kind][id]) || parts[id];

  /* ---------- scroll story ---------- */

  const common = {
    charge: {
      id: 'charge', focus: null, marks: ['probe', 'curve'], zoom: 'all', phase: 'charge', title: '入豆与回温点',
      html: '<p>冷豆子一倒进去，探头读数立刻往下掉，一分多钟后才触底回升。这个最低点叫<b>回温点</b>。</p><p>别被它骗了：豆子从头到尾都在<b>升温</b>。掉下去的只是探头的读数，它正从热空气的温度追到冷豆子的温度。</p>',
      chips: ['入豆温'],
    },
    dry: {
      id: 'dry', focus: 'bean', phase: 'dry', title: '脱水：先把水赶走',
      html: '<p>生豆含水约 11%。头四五分钟，豆子一边升温，一边把水烤成蒸汽，后者要吃掉很大一份热量。看放大的豆子：蓝绿色的水分从外往里消失。</p><p>水还多的时候，豆子升温费劲，后面的变色反应也很难开头。</p>',
      chips: ['含水', '火力'],
    },
    yellow: {
      id: 'yellow', focus: 'bean', phase: 'yellow', title: '转黄：气味从干草变成面包',
      html: '<p>豆温到 150°C 左右，绿色褪去，豆子变成淡黄色。气味也从青草、干草，变成烤吐司。</p><p>这是一个路标：水赶得差不多了，<b>变色的反应</b>要开始了。</p>',
      chips: ['减火'],
    },
    maillard: {
      id: 'maillard', focus: 'bean', phase: 'maillard', title: '美拉德反应：棕色和香气的来源',
      html: '<p>氨基酸遇到糖，受热生成几百种棕色的、有香味的物质。面包皮、煎牛排变香，也是同一类反应，叫<b>美拉德反应</b>。</p><p>同时一部分糖自己变成<b>焦糖</b>。这一段走得慢一点，甜感和厚度通常更足；走得太慢，味道会发闷。</p>',
      chips: ['减火', '升温速率'],
    },
    crack: {
      id: 'crack', focus: 'bean', phase: 'crack', title: '一爆：豆子像爆米花一样响',
      html: '<p>豆子里的水汽和二氧化碳越积越多，外壳撑不住，“啪”的一声裂开。这就是<b>一爆</b>，多在 196–205°C 之间，看机器和探头；本页按 196°C 算。</p><p>豆子一下子胀大，表面的皱褶被撑平。从这时起才算得上能喝的咖啡。</p>',
      chips: ['豆温'],
    },
    develop: {
      id: 'develop', focus: null, marks: ['bean', 'curve'], zoom: 'all', phase: 'develop', title: '发展：决定深浅的一两分钟',
      html: '<p>从一爆到下豆这一段叫<b>发展期</b>。每多十几秒，颜色就深一点：酸往下走，苦往上走，甜在中间最高。</p><p>太短，豆芯还是生的，喝起来有青草味；太长，产地的味道被烘焙味盖住。通常占总时间的 15%–25%。</p>',
      chips: ['发展时间', '烘焙度'],
    },
    second: {
      id: 'second', focus: 'bean', phase: 'second', title: '二爆：开始冒油',
      html: '<p>继续烘到约 224°C，会听到第二阵更细、更密的噼啪声。这次是豆子的骨架本身在断裂。</p><p>油脂顺着裂缝渗到表面，豆子变得油亮。深烘和意式拼配常烘到这附近，再往后就只剩焦苦了。</p>',
      chips: ['发展时间'],
    },
  };

  const STORIES = {
    drum: [
      {
        id: 'hopper', focus: 'hopper', phase: 'idle', title: '先把机器烧热',
        html: '<p>生豆在<b>生豆斗</b>里等着。铁筒先空转预热，烧到两百度左右，再把豆子一次放下去。</p><p>机器不够热，前几分钟升不上温；太热，豆子表面会先烫焦。</p>',
        chips: ['入豆温'],
      },
      {
        id: 'drum', focus: 'drum', phase: 'mix', title: '滚筒：一直在翻',
        html: '<p>把滚筒切开看：里面的<b>叶片</b>把豆子铲到高处，再哗啦啦撒下来。每一颗轮流靠近火，又轮流离开。</p><p>一锅豆子要烘得颜色一致，靠的就是不停地翻。</p>',
        chips: ['装载量'],
      },
      {
        id: 'heat', focus: 'burner', phase: 'mix', title: '热量走三条路',
        html: '<ul><li><b>传导</b>：豆子贴到热铁，直接被烫热。</li><li><b>对流</b>：热空气从豆子中间吹过去，把热带进来。</li><li><b>辐射</b>：热铁和火隔空烤，像冬天的烤火炉。</li></ul><p>多数滚筒机里，热空气出的力最大。火太猛、风又太小，豆子主要靠贴铁受热，容易外焦里生。</p>',
        chips: ['火力', '风门'],
      },
      common.charge,
      common.dry,
      common.yellow,
      common.maillard,
      {
        id: 'air', focus: 'cyclone', phase: 'maillard', title: '风：带走烟和银皮',
        html: '<p>豆子表面有一层薄薄的<b>银皮</b>，受热膨胀后脱落，和烟一起被抽走。</p><p>气流在<b>旋风集尘桶</b>里打转，银皮被甩到壁上落下来，干净的热气从上面排出去。</p>',
        chips: ['风门'],
      },
      {
        id: 'trier', focus: 'trier', phase: 'maillard', title: '抽一勺出来看看',
        html: '<p>温度计只说温度，豆子到底怎样，还得用眼睛和鼻子。烘豆师抽出<b>取样勺</b>，看颜色、闻气味，也透过<b>观察窗</b>随时盯着。</p>',
        chips: [],
      },
      common.crack,
      common.develop,
      common.second,
      {
        id: 'cool', focus: 'tray', phase: 'cool', title: '下豆，赶快冷却',
        html: '<p>打开前门，豆子哗地倒进<b>冷却盘</b>。风扇往下抽冷空气，搅拌臂不停地翻，几分钟内降到室温。</p><p>慢了不行：豆子自己的余热会让它继续变深。</p>',
        chips: ['烘焙度'],
      },
    ],
    air: [
      {
        id: 'chamber', focus: 'chamber', phase: 'mix', title: '用风代替铁筒',
        html: '<p>热风从下面吹上来，把豆子从中间托起，到顶上再沿着玻璃壁落下，像一座喷泉。</p><p>豆子几乎不碰热铁，四面都被热空气包着，所以很少烫焦。</p>',
        chips: ['风门'],
      },
      {
        id: 'heater', focus: 'heater', phase: 'mix', title: '风就是热源',
        html: '<p><b>风机</b>把空气压过发红的<b>电热丝</b>，热风穿过<b>网孔板</b>冲进烘焙室。</p><p>热量几乎全靠对流传给豆子，效率高，烘一锅常常比滚筒快几分钟。味道通常也更干净明亮，厚度稍弱。</p>',
        chips: ['火力', '风门'],
      },
      common.charge,
      common.dry,
      common.yellow,
      common.maillard,
      {
        id: 'chaff', focus: 'chaff', phase: 'crack', title: '银皮被吹到顶上',
        html: '<p>豆子膨胀时，表面的<b>银皮</b>脱落下来，比羽毛还轻，被风直接吹到顶上，拦在网罩里。</p>',
        chips: [],
      },
      common.crack,
      common.develop,
      common.second,
      {
        id: 'cool', focus: 'chamber', phase: 'cool', title: '关掉热，继续吹',
        html: '<p>到了想要的颜色，关掉电热丝，风机不停。冷空气接着把豆子吹得翻腾，几分钟就凉了，不用倒出来。</p>',
        chips: ['烘焙度'],
      },
    ],
  };

  const ENDINGS = {
    drum: '<b>火</b>给热量，<b>滚筒</b>让每颗豆子轮流受热，<b>风</b>带走水汽、烟和银皮，<b>冷却盘</b>在对的时刻喊停。',
    air: '<b>电热丝</b>给热量，<b>风</b>既传热又翻豆，最后还负责冷却。零件少，全看风和火配合得好不好。',
  };

  function storySteps(kind) {
    const steps = STORIES[kind].map((s, i) => ({ ...s, num: String(i + 1).padStart(2, '0') }));
    return [...steps, {
      id: 'all', focus: null, phase: 'full', num: '✓', title: '从头到尾看一遍', labels: true,
      html: `<p>${ENDINGS[kind]}</p><p>十分钟的烘焙压缩成二十几秒。看豆子的颜色、大小，和右下角的曲线一起走。接下来学怎么读这条曲线。</p>`,
      chips: [],
    }];
  }

  /* ---------- what happens at one moment of the curve ---------- */

  /** Title and text for a moment of a roast. */
  function momentText(sim, t) {
    const e = sim.events;
    const s = CM.roast.sampleAt(sim, t);
    if (t <= e.turning.t) {
      return { title: '读数在掉，豆子在升温', text: '虚线是估算的豆子真实温度，一路向上。探头刚从热空气里碰到冷豆子，读数要一分多钟才追得上。两条线快要碰上时，读数触底回升，那就是回温点。' };
    }
    if (!e.yellow || t < e.yellow.t) return { title: '烤干水分', text: '很大一份热量花在蒸发水上。豆子还是绿的，闻起来像干草，没有咖啡味。' };
    if (t < e.yellow.t + 40) return { title: '开始变黄', text: '水赶走了大半，气味像烤吐司。烘豆师通常在这前后开始减火。' };
    if (!e.crack || t < e.crack.t) return { title: '美拉德反应和焦糖化', text: '糖和氨基酸变成棕色的香味物质。绿原酸开始分解，生青味慢慢消失。升温速率应该平稳下降，而不是忽快忽慢。' };
    if (t < e.crack.t + 40) return { title: '一爆', text: '蒸汽和二氧化碳把豆子撑裂，噼啪作响，体积迅速变大。从这里开始计算发展时间。' };
    if (e.crack2 && t >= e.crack2.t) return { title: '二爆', text: '骨架断裂，油脂渗出。苦味和烟熏味快速上升，再烘十几秒味道就大不一样。' };
    return { title: `发展中，现在算${CM.roast.levelOf(s.degree).name}`, text: '每一秒都在用酸换苦。甜味在中烘附近最高，过了就往下掉。什么时候下豆，就在这里决定。' };
  }

  /* ---------- advice after a roast ---------- */

  const BAD = 0.45;
  const SLIGHT = 0.1;

  function findings(sim) {
    const { result: r, params: p } = sim;
    const d = r.defects;
    const level = (v) => (v > BAD ? 'bad' : 'warn');
    const out = [];
    if (d.scorch > SLIGHT) {
      out.push({ level: level(d.scorch), title: '表面烫焦了', text: `入豆 ${p.charge}°C、火力 ${p.heat}%，铁筒太烫，豆子一碰就焦，里面还没热透。会有烟灰一样的焦苦。降低入豆温，或前段火小一点。` });
    }
    if (d.baked > SLIGHT) {
      out.push({ level: level(d.baked), title: '烘闷了', text: `${sim.events.crack ? `到一爆时每分钟只升 ${r.crackRise.toFixed(1)}°C` : '二十分钟都没到一爆'}，热量跟不上，豆子像在慢慢烤干。香气平淡，像麦片。加大火力，或者转黄后少减一点火。` });
    }
    if (d.under > SLIGHT) {
      out.push({ level: level(d.under), title: '没烘透', text: sim.events.crack ? `一爆后只留了 ${r.dtr.toFixed(0)}% 的时间，外面变色了，豆芯还偏生，喝起来有青草味、发涩。把发展时间拉长到 15% 以上。` : '没有经过一爆，豆子还是生的，磨不动也泡不出味道。' });
    }
    if (!out.length) {
      const l = CM.roast.levelOf(r.degree);
      out.push({ level: 'good', title: `一锅正常的${l.name}`, text: `${l.look}；${l.taste}。发展时间占 ${r.dtr.toFixed(0)}%，失重 ${r.weightLoss.toFixed(1)}%。` });
    }
    if (r.dtr > 28 && r.degree < 0.75) {
      out.push({ level: 'warn', title: '发展拖得偏长', text: '到这个深浅用了比较久，酸和花果香会先跑掉一些。想保留产地味道，可以早点下豆。' });
    }
    return out;
  }

  /* ---------- storage ---------- */

  const storageNotes = Object.freeze({
    open: '袋口敞着，或装在不密封的罐子里。氧气随便进出，香气一两周就明显变淡。',
    valve: '袋上有一个小小的单向阀：里面的二氧化碳能出来，外面的氧气进不去。喝之前别倒出来分装，每次取完挤掉空气再封好。',
    freezer: '低温让氧化和挥发都慢下来，可以放好几个月。排气也几乎停了，所以先养好再冻。分成小份、密封，拿出来先回到室温再开封，免得水汽凝在豆子上。',
  });

  CM.roastContent = { KINDS, namesFor, part, storySteps, momentText, findings, storageNotes };
})();
