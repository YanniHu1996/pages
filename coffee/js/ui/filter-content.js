/* All explanatory text of the filter and immersion view. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const names = {
    pourover: { kettle: '手冲壶', dripper: '滤杯', paper: '滤纸', slurry: '水位', bed: '粉床', hole: '出水孔', server: '分享壶', scale: '电子秤', side: '俯视图', grains: '放大镜' },
    frenchpress: { pot: '玻璃壶身', plunger: '压杆', mesh: '金属滤网', crust: '浮粉层', brew: '咖啡液', sediment: '粉渣', side: '时钟', grains: '放大镜' },
    aeropress: { tube: '冲煮筒', plunger: '压筒', seal: '橡胶塞', brew: '粉和水', puck: '粉层', cap: '滤盖与滤纸', mug: '杯子', side: '时钟', grains: '放大镜' },
    coldbrew: { fridge: '冰箱', lid: '密封盖', jar: '玻璃罐', brew: '咖啡液', core: '滤芯和粉', side: '时钟', grains: '放大镜' },
  };
  const namesFor = (method) => names[method];

  const GRAINS_HOW = '<p>几粒大小不同的粉：<b>深色的芯</b>还没被水萃到，外圈变浅的部分已经溶掉了。黄点是先出来的酸，橙点是甜，棕点是后出来的苦。</p><p>最小的细粉早早变白，最大的那颗到最后芯还是深的。</p>';

  const shared = {
    grains: {
      role: '把粉粒放大，看味道怎么被水带走。',
      how: GRAINS_HOW, params: ['研磨度', '水温', '时间'],
      tip: '同一壶水里，细粉和粗粒的进度差很多，所以磨得匀很重要。',
    },
    clock: {
      role: '外圈是时间进度，中间的颜色是咖啡的浓度。',
      how: '<p>一开始浓度涨得快，后面越来越慢：水里的味道越多，粉里的味道就越难出来。</p>',
      params: ['浸泡时间'], tip: '',
    },
  };

  const parts = {
    pourover: {
      kettle: {
        role: '控制水流的粗细和落点。',
        how: '<p>细长的<b>鹅颈</b>让水流又细又稳，想浇哪里就浇哪里。水流粗、落得高，冲击就大，粉被搅得厉害，萃取更快，细粉也更容易被冲到下面。</p>',
        params: ['水温', '注水速度'],
        tip: '没有手冲壶也能冲：用小水壶，贴近水面慢慢倒。',
      },
      dripper: {
        role: '托住滤纸和粉，让咖啡从下面流走。',
        how: '<p>图里剖开了它。内壁的<b>导流肋</b>把滤纸撑开一点，空气才能从缝里跑掉，水才流得下来。</p><p>锥形滤杯的粉床厚、水往中间汇；平底滤杯的粉床薄而平，水走得更均匀，容错高一些。</p>',
        params: ['流速'],
        tip: '大孔的锥形滤杯自己不限速，快慢几乎全看研磨度和你怎么倒水。',
      },
      paper: {
        role: '拦住粉渣，也拦住大部分油脂。',
        how: '<p>纸纤维之间的缝很小，细粉和油都过不去，所以手冲喝起来<b>干净、清爽</b>，也没有金属滤网那种厚重感。</p>',
        params: [],
        tip: '先用热水冲一遍滤纸：洗掉纸味，顺便把滤杯和壶预热。',
      },
      slurry: {
        role: '粉床上面的那层水，它的高度推着水往下走。',
        how: '<p>水越高，压力越大，流得越快。但这点压力很小：几厘米水柱，还不到意式机 9 bar 的千分之一，所以粉要粗得多。</p>',
        params: ['注水次数', '注水速度'],
        tip: '几次注水的间隔里水位会回落。每次都别让粉床完全露干，水温更稳。',
      },
      bed: {
        role: '水要穿过的那层粉。',
        how: '<p>水从粉粒的缝隙间流过，一边走一边把味道带下去。粉越细、细粉越多，缝越小，水走得越慢，接触的时间也越长。</p>',
        params: ['研磨度', '粉量'],
        tip: '冲完看一眼：粉床平整，说明水走得匀；一边塌下去一个坑，多半是水偏着流了。',
      },
      hole: {
        role: '咖啡从这里流出去。',
        how: '<p>先是一股细流，后来变成一滴一滴。刚开始流下来的最浓，越往后越淡，因为粉里的味道快被带完了。</p>',
        params: ['流速'],
        tip: '最后滴得很慢的那一点又淡又涩，可以不等它，直接拿走滤杯。',
      },
      server: {
        role: '接住咖啡，让前后浓淡混在一起。',
        how: '<p>先下来的浓、后下来的淡。喝之前摇一摇壶，味道才均匀。</p>',
        params: [], tip: '',
      },
      scale: {
        role: '显示倒了多少水，旁边是计时。',
        how: '<p>手冲靠两个数字复现：<b>一共倒多少水</b>，<b>一共用多久</b>。同样 15 克粉、225 克水，今天三分钟、明天一分半，味道会完全不同。</p>',
        params: ['粉水比', '时间'],
        tip: '倒进去 225 克水，杯子里只有约 195 克：剩下的留在湿粉里了，1 克粉大约吸住 2 克水。',
      },
      side: {
        role: '从正上方看粉床。',
        how: '<p>白点是水落下的位置。慢慢画圈，让每一处的粉都被浇到。水位降下去以后，纸上会留下一圈粉，叫<b>粉墙</b>。</p>',
        params: ['注水手法'],
        tip: '别直接往滤纸上浇：水会从纸和滤杯之间溜走，根本没碰到粉。',
      },
      grains: shared.grains,
    },
    frenchpress: {
      pot: {
        role: '粉和水全程待在一起的地方。',
        how: '<p>玻璃散热快，四分多钟里水温会掉十来度。先用热水把壶烫一遍，或者用双层的不锈钢壶，会好很多。</p>',
        params: ['水温'], tip: '',
      },
      plunger: {
        role: '最后把滤网压下去，把粉和咖啡分开。',
        how: '<p>压的时候不产生多大压力，只是把粉赶到底下。所以它叫“压”，其实是<b>过滤</b>，和意式的高压萃取是两回事。</p>',
        params: [],
        tip: '压不动，说明磨得太细了，别硬压，热水可能喷出来。',
      },
      mesh: {
        role: '拦住粗粒，放过细粉和油脂。',
        how: '<p>金属网的孔比滤纸大得多。油脂和一部分细粉会进到杯子里，所以法压喝起来<b>厚、有重量感</b>，杯底也常有一点泥。</p>',
        params: ['研磨度'],
        tip: '倒完别喝最后一口，那里沉的都是细粉。',
      },
      crust: {
        role: '刚倒水时浮在上面的一层粉。',
        how: '<p>粉里有二氧化碳，像小救生圈一样把粉托着。一会儿气跑光了，粉吸饱水，就慢慢沉下去。</p>',
        params: ['新鲜度'],
        tip: '一分钟左右搅几下，让浮着的粉都沾到水。',
      },
      brew: {
        role: '越来越浓的咖啡。',
        how: '<p>水没有流走，溶出来的味道全留在里面。浓度越高，粉里的味道越不愿意出来，最后几乎停住。</p>',
        params: ['时间', '粉水比'],
        tip: '所以法压多泡一分钟，变化没有手冲那么大，比较不容易失手。',
      },
      sediment: {
        role: '沉到底下的粉。',
        how: '<p>压下去以后粉还泡在水里，还在慢慢出苦味。压完就倒出来，别留在壶里。</p>',
        params: [], tip: '',
      },
      side: shared.clock,
      grains: shared.grains,
    },
    aeropress: {
      tube: {
        role: '粉和水混合的塑料筒。',
        how: '<p>筒小、保温好、摔不坏。粉和水先在里面泡，然后被推出去，所以它一半像浸泡、一半像过滤。</p>',
        params: ['粉水比'], tip: '',
      },
      plunger: {
        role: '用手的力气把咖啡推出去。',
        how: '<p>压筒和橡胶塞像注射器。手能加的压力比意式机小很多倍，但足够让细一些的粉也能很快滤完。</p>',
        params: ['下压速度'],
        tip: '慢慢压，大约半分钟。听到“嘶”的漏气声就停，后面出来的又苦又涩。',
      },
      seal: {
        role: '贴紧筒壁，不漏气也不漏水。',
        how: '<p>塞子放进去以后，下面被它“吸”住，水就不会一直往下滴，粉可以安心泡着。</p>',
        params: [], tip: '用完把塞子推到底再收，免得橡胶一直被挤着变形。',
      },
      brew: {
        role: '泡着的粉和水。',
        how: '<p>粉磨得比手冲细，溶得快，一两分钟就够了。中间搅几下，粉和水接触得更均匀。</p>',
        params: ['研磨度', '浸泡时间'], tip: '',
      },
      puck: {
        role: '压到最后，粉被挤成一块饼。',
        how: '<p>咖啡穿过这层粉的时候还会再萃取一点。压完拧开盖子，一推就掉进垃圾桶，很好收拾。</p>',
        params: ['粉量'], tip: '',
      },
      cap: {
        role: '一张小圆滤纸，拦住粉和油。',
        how: '<p>用滤纸，味道接近手冲，干净；换成金属滤片，油脂和细粉会多一些，口感更厚。</p>',
        params: [], tip: '',
      },
      mug: {
        role: '直接压进杯子里。',
        how: '<p>如果用很少的水做得很浓，再兑热水或牛奶，就能得到接近美式或拿铁的一杯。它不是意式浓缩，没有那层油脂。</p>',
        params: [], tip: '杯子要够结实，压的时候手会用力。',
      },
      side: shared.clock,
      grains: shared.grains,
    },
    coldbrew: {
      fridge: {
        role: '低温，慢，但不容易坏。',
        how: '<p>室温泡得快一些，冰箱里更慢、更稳，通常要多泡几个小时。咖啡液是会变质的饮料，室温泡好之后要尽快冷藏。</p>',
        params: ['水温', '时间'], tip: '冷藏的冷萃最好几天内喝完。',
      },
      lid: {
        role: '密封，少接触空气，也不串冰箱的味。',
        how: '<p>滤芯挂在盖子下面，泡好以后连盖子一起提出来，粉就和咖啡分开了。</p>',
        params: [], tip: '',
      },
      jar: {
        role: '装得下一两天的量。',
        how: '<p>粉和水的比例比热冲更浓，喝的时候可以加冰、加水或加奶。</p>',
        params: ['粉水比'], tip: '',
      },
      brew: {
        role: '从滤芯往外慢慢变深。',
        how: '<p>没有热、也没有水流，味道只能靠<b>扩散</b>一点点散开。中途摇一摇罐子，会快一些。</p>',
        params: ['时间'], tip: '',
      },
      core: {
        role: '细密的滤网筒，里面装着粗粉。',
        how: '<p>粉太细会漏出来，也会让咖啡浑浊，所以冷萃用粗粉，靠时间来补。</p>',
        params: ['研磨度'], tip: '',
      },
      side: shared.clock,
      grains: shared.grains,
    },
  };
  const part = (method, id) => parts[method][id];

  /* ---------- scroll stories ---------- */

  const STORIES = {
    pourover: [
      {
        id: 'paper', focus: 'dripper', phase: 'paper', title: '滤杯和滤纸',
        html: '<p>把<b>滤纸</b>放进<b>滤杯</b>。滤杯内壁有一条条凸起的肋，把纸撑开一点，好让空气跑掉。</p><p>先用热水把滤纸冲一遍，洗掉纸味，也把杯子烫热。</p>',
        chips: ['滤杯形状'],
      },
      {
        id: 'bed', focus: 'bed', phase: 'bed', title: '粉床',
        html: '<p>倒进约 15 克<b>中等粗细</b>的粉，轻轻拍平。水等会儿要从这层粉里穿过去，厚薄不一，水就会挑薄的地方走。</p><p>这里没有泵，只有水自己的重量，所以粉粒要有意式的两倍多大。</p>',
        chips: ['研磨度', '粉量'],
      },
      {
        id: 'bloom', focus: null, marks: ['bed', 'side'], zoom: 'all', phase: 'bloom', title: '闷蒸：先让气跑掉',
        html: '<p>先倒一点水，大约粉的两三倍，然后等半分钟。粉会鼓起来、冒泡：那是烘焙时留在豆子里的<b>二氧化碳</b>。</p><p>不把气放走，它会把水顶开，后面有的粉泡不透。豆子越新鲜，泡越多；放久了的几乎不冒泡，见 <a href="#r-fresh">养豆与保存</a>。</p>',
        chips: ['闷蒸时间', '新鲜度'],
      },
      {
        id: 'pour', focus: 'side', zoom: 'all', phase: 'pour', title: '注水：画着圈慢慢倒',
        html: '<p>剩下的水分几次倒，从中间往外画圈，再绕回来。看<b>俯视图</b>：白点走过的地方，粉都被翻动、浸透。</p><p>每一次都是<b>新鲜的水</b>，所以粉里的味道一直有地方可去。</p>',
        chips: ['水温', '注水次数'],
      },
      {
        id: 'grains', focus: 'grains', zoom: 'all', phase: 'pour', title: '味道怎么出来',
        html: '<p>水钻进粉粒的小孔，把能溶的东西溶掉，再带着它们扩散出来。<b>深色的芯</b>一点点缩小。</p><p>小颗粒路短，很快就空了；大颗粒路长，冲完了芯还是深的。先出来的偏酸，然后是甜，最后才是苦。</p>',
        chips: ['研磨度', '时间'],
      },
      {
        id: 'flow', focus: null, marks: ['slurry', 'hole'], zoom: 'all', phase: 'flow', title: '水位：流得快还是慢',
        html: '<p>水位降得多快，由粉的缝隙决定。动画会放两遍：第一遍是<b>磨得匀</b>的粉，第二遍是桨叶打出来的粉。</p><p>第二遍里，橙色的<b>细粉</b>被冲到底下，糊住滤纸，水位迟迟下不去，时间一长就又苦又涩。原因见 <a href="#g-why">为什么要磨匀</a>。</p>',
        chips: ['细粉', '流速'],
      },
      {
        id: 'channel', focus: null, marks: ['bed', 'side'], zoom: 'all', phase: 'channel', title: '倒歪了会怎样',
        html: '<p>如果水一直浇在边上，就会冲出一条近路，沿着滤纸直接溜下去。这条路上的粉被冲过头，别处的粉却没泡够。</p><p>水位升得太高，粉还会挂在纸上，变成一圈<b>粉墙</b>，后面的水再也够不着。</p>',
        chips: ['注水手法'],
      },
      {
        id: 'drain', focus: 'server', phase: 'drain', title: '滴完，摇匀',
        html: '<p>水流变成水滴，就差不多了，整杯大约三分钟。最后那几滴很淡，还带涩，不必等。</p><p>秤上倒了 225 克水，壶里约 195 克。先流下来的浓，后流下来的淡，喝之前摇一摇。</p>',
        chips: ['粉水比', '时间'],
      },
    ],
    frenchpress: [
      {
        id: 'fill', focus: null, marks: ['crust'], zoom: 'all', phase: 'fill', title: '粉和水一起倒进去',
        html: '<p>粗粉放进壶里，把热水一次倒满。粉会先<b>浮在上面</b>，因为里面还有气。</p><p>不用画圈，不用分次，这是最省事的一种。</p>',
        chips: ['粉水比'],
      },
      {
        id: 'steep', focus: 'brew', phase: 'steep', title: '等四分多钟',
        html: '<p>粉吸饱了水，一点点沉下去，咖啡越来越深。粉和水<b>一直待在一起</b>，所以叫浸泡。</p><p>泡的时间长，粉就要粗，不然会苦。</p>',
        chips: ['时间', '研磨度'],
      },
      {
        id: 'level', focus: 'side', zoom: 'all', phase: 'level', title: '越浓，出得越慢',
        html: '<p>看中间的浓度：前一分钟涨得最快，后面越来越慢。</p><p>水里的味道多了，粉里外的差距就小了，味道也就不急着出来。所以法压<b>不太容易过头</b>，多泡一会儿影响不大。</p>',
        chips: ['浓度'],
      },
      {
        id: 'press', focus: 'mesh', phase: 'press', title: '压下滤网',
        html: '<p>慢慢把<b>金属滤网</b>压到底，粉被赶到下面。</p><p>网孔比滤纸大，油脂和一些细粉会留在咖啡里，所以口感厚，杯底会有一点泥。</p>',
        chips: ['细粉', '油脂'],
      },
      {
        id: 'grains', focus: 'grains', zoom: 'all', phase: 'level', title: '颗粒里发生了什么',
        html: '<p>没有新水冲过来，颗粒外面的水越来越浓。大颗粒的深色芯缩得很慢，到最后还剩不少。</p>',
        chips: ['研磨度'],
      },
    ],
    aeropress: [
      {
        id: 'fill', focus: 'tube', phase: 'fill', title: '一支大号注射器',
        html: '<p>底下拧上带滤纸的<b>盖子</b>，粉和热水倒进筒里，再插上压筒。橡胶塞把上面封住，水就不会一直漏。</p>',
        chips: ['粉水比'],
      },
      {
        id: 'steep', focus: 'brew', phase: 'steep', title: '短短泡一会儿',
        html: '<p>粉比手冲细，溶得快，泡一分半左右就行。水温也可以低一点，八十多度就够，苦味更少。</p>',
        chips: ['水温', '时间'],
      },
      {
        id: 'press', focus: null, marks: ['plunger', 'puck'], zoom: 'all', phase: 'press', title: '慢慢推下去',
        html: '<p>用手的力气把咖啡<b>推过</b>粉层和滤纸。细粉让水难走，但有人推，就不会堵住。</p><p>这点压力远小于意式机的 9 bar，所以做不出那层油脂。</p>',
        chips: ['下压速度'],
      },
      {
        id: 'cap', focus: 'cap', phase: 'press', title: '滤纸决定口感',
        html: '<p>隔着滤纸，喝起来干净，接近手冲；换成金属滤片，油脂多，接近法压。</p><p>粗细、水温、时间都能随便试，它是几种方法里<b>最宽容</b>的一种。</p>',
        chips: ['研磨度'],
      },
    ],
    coldbrew: [
      {
        id: 'fill', focus: 'core', phase: 'fill', title: '粗粉加冷水',
        html: '<p>粗粉装进<b>滤芯</b>，倒进凉水，盖好。粉的比例比热冲高，因为冷水的力气小。</p>',
        chips: ['粉水比', '研磨度'],
      },
      {
        id: 'steep', focus: 'side', zoom: 'all', phase: 'steep', title: '然后等上大半天',
        html: '<p>热水几分钟能做完的事，凉水要十几个小时。温度低，溶解和扩散都慢下来。</p><p>时钟转过一圈是十二小时，天色也跟着变。</p>',
        chips: ['时间', '水温'],
      },
      {
        id: 'grains', focus: 'grains', zoom: 'all', phase: 'level', title: '冷水带走的不一样',
        html: '<p>凉水也能溶出甜味和咖啡因，但很多<b>香气和酸</b>出来得少。所以冷萃喝起来顺滑、低酸，香气也没有热咖啡那么冲。</p>',
        chips: ['水温'],
      },
      {
        id: 'press', focus: null, marks: ['core'], zoom: 'all', phase: 'press', title: '提出滤芯',
        html: '<p>到时间把滤芯提出来，不然还会继续萃。剩下的咖啡放冰箱，几天内喝完。</p><p>太浓就加冰或加水，也可以兑牛奶。</p>',
        chips: ['时间'],
      },
    ],
  };

  const ENDINGS = {
    pourover: '<b>水壶</b>控制水，<b>粉床</b>决定快慢，<b>滤纸</b>拦住渣和油，<b>秤和钟</b>帮你下次做得一样。',
    frenchpress: '<b>粉和水</b>一起泡，<b>时间</b>做完大部分工作，<b>金属网</b>最后把粉压下去。',
    aeropress: '先<b>泡</b>，再<b>推</b>。一支筒、一张小滤纸，两分钟一杯。',
    coldbrew: '粗粉、凉水、<b>很长的时间</b>。温度省下的，都由时间补回来。',
  };

  function storySteps(method) {
    const steps = STORIES[method].map((s, i) => ({ ...s, num: String(i + 1).padStart(2, '0') }));
    return [...steps, {
      id: 'all', focus: null, phase: 'all', num: '✓', title: '全程', labels: true, chips: [],
      html: `<p>${ENDINGS[method]}</p><p>切换上方的冲法看看区别，或者点任意部件。接下来看看“过滤”和“浸泡”到底差在哪。</p>`,
    }];
  }

  /* ---------- how to choose ---------- */

  const CHOICES = {
    espresso: { press: '约 9 bar', filter: '金属粉碗', taste: '浓、厚，有油脂', suits: '想做拿铁，愿意花钱和时间折腾机器' },
    pourover: { press: '只有水的重量', filter: '滤纸', taste: '干净，能喝出豆子的特点', suits: '喜欢浅烘和花果香，享受动手的过程' },
    frenchpress: { press: '几乎没有', filter: '金属网', taste: '厚实，带一点细粉', suits: '早上没睡醒，倒水、等、压，就好了' },
    aeropress: { press: '手的力气', filter: '小滤纸', taste: '介于手冲和法压之间', suits: '出差、办公室，一个人喝' },
    coldbrew: { press: '没有', filter: '金属网', taste: '顺滑、低酸', suits: '夏天，前一晚做好，第二天直接喝' },
  };

  CM.filterContent = { namesFor, part, storySteps, CHOICES };
})();
