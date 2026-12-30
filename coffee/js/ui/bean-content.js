/* All explanatory text of the bean page. Kept apart from the code that animates it. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});

  const partNames = {
    skin: '果皮',
    pulp: '果肉',
    mucilage: '果胶',
    parchment: '羊皮纸',
    silver: '银皮',
    seed: '种子',
    embryo: '胚芽',
    whole: '另一颗种子',
    scene: '现场',
    gauge: '含水率',
  };

  /* Steps of each process in order, as shown under the moisture gauge. */
  const FLOWS = Object.freeze({
    washed: ['采摘', '去皮', '发酵', '冲洗', '晾晒', '脱壳', '生豆'],
    honey: ['采摘', '去皮', '带胶晒', '脱壳', '生豆'],
    natural: ['采摘', '整颗晒', '脱壳', '生豆'],
    wethulled: ['采摘', '去皮', '洗净', '半干', '湿刨', '再晒', '生豆'],
  });

  const parts = {
    skin: {
      role: '最外面一层，薄而韧。',
      how: '<p>没熟时是绿的，熟透变红，也有的品种熟了是黄色或橙色。颜色是采摘工人判断成熟度的主要依据。</p><p>去皮机剥下来的果皮大多堆成肥料，也有人晒干了泡水喝，叫<b>果皮茶</b>。</p>',
      params: ['成熟度'],
      tip: '同一根枝条上的果子熟得有早有晚。只摘红果要来回摘好几遍，费工，但甜感和干净度差别很大。',
    },
    pulp: {
      role: '薄薄一层，清甜多汁。',
      how: '<p>咖啡果看着像樱桃，果肉却少得可怜，大部分空间都被种子占了。所以没人把它当水果吃。</p><p>水洗和蜜处理第一天就把它去掉；日晒则让它裹着种子一起变干。</p>',
      params: ['处理法'],
      tip: '',
    },
    mucilage: {
      role: '贴在壳外的一层黏液，又滑又甜。',
      how: '<p>主要是水、糖和果胶质。它粘得很牢，用水冲不掉，要靠<b>发酵</b>把它分解，或者用机器刮。</p><p>留多少果胶在豆子上晒，是几种处理法最大的区别：水洗全去掉，蜜处理留一部分，日晒全留着。</p>',
      params: ['处理法', '发酵'],
      tip: '“蜜处理”和蜂蜜无关，说的就是这层黏糊糊的东西。',
    },
    parchment: {
      role: '一层硬壳，晒干后又薄又脆，像羊皮纸。',
      how: '<p>学名叫内果皮。它替种子挡住磕碰和潮气，所以晒干以后，产地往往先<b>带着壳</b>存放，等要出口了再脱掉。</p>',
      params: [],
      tip: '',
    },
    silver: {
      role: '贴在种子表面的一层银色薄膜。',
      how: '<p>脱壳时会掉一部分，剩下的一直带到烘豆机里。豆子受热膨胀，它就碎成轻飘飘的皮屑，被风吹走。</p><p>豆子中缝里那条白线，也是它。</p>',
      params: [],
      tip: '烘豆机旁边那个收集皮屑的桶，接的就是银皮。',
    },
    seed: {
      role: '我们说的“咖啡豆”，其实是种子。',
      how: '<p>图里左边这颗切开了，能看到它像一张卷起来的厚片，中间的缝就是豆子那条中线。</p><p>里面是留给幼苗的养料：糖、脂肪、蛋白质，还有咖啡因和绿原酸，后两样被认为能防虫。香味此时几乎没有，要等烘焙。</p>',
      params: ['海拔', '品种'],
      tip: '一颗果子通常有两粒种子，面对面挤着，所以各有一面是平的。少数只长了一粒，滚圆，叫<b>圆豆</b>。',
    },
    embryo: {
      role: '种子里真正会发芽的那一小点。',
      how: '<p>它只有几毫米长，靠周围的养料过日子。含水太高它可能萌动，养料就被消耗掉；太干太热，它就死了，豆子也老得更快。</p>',
      params: ['含水率'],
      tip: '',
    },
    whole: {
      role: '同一颗果子里的另一粒，没有切开。',
      how: '<p>左边那粒是剖面，右边这粒是外观。对照着看，每一层什么时候还在、什么时候没了，一目了然。</p>',
      params: [],
      tip: '',
    },
    scene: {
      role: '这一步在哪里做。',
      how: '<p>左边是一颗果子里面的变化，这里是同一时刻农场里的样子。</p>',
      params: [],
      tip: '',
    },
    gauge: {
      role: '种子里还剩多少水。',
      how: '<p>刚采下来时，水占了一半以上。要晒到约 <b>10–12%</b> 才能存放：再湿会发霉，再干则变脆、容易走味。</p><p>产地用一个小仪器量，也有老师傅用牙咬，凭硬度判断。</p>',
      params: ['晾晒'],
      tip: '晒太快，表面干了里面还湿；晒太慢，会发霉。所以要不停翻动，中午太晒时还得盖起来。',
    },
  };

  const part = (_process, id) => parts[id];

  /* ---------- scroll story ---------- */

  const opening = [
    {
      id: 'ripen', focus: 'skin', zoom: 'all', phase: 'ripen', title: '咖啡是一种水果',
      html: '<p>咖啡树开白花，花谢后结果。果子从绿到红，要长<b>七到十个月</b>，种得越高熟得越慢。</p><p>红透的才甜。一颗果子不过樱桃大小，大约要五六斤鲜果，才能得到一斤生豆。</p>',
      chips: ['海拔'],
    },
    {
      id: 'inside', focus: null, marks: ['skin', 'pulp', 'mucilage', 'parchment', 'silver', 'seed'], zoom: 'all', phase: 'inside', title: '切开看：六层',
      html: '<p>从外到里：<b>果皮、果肉、果胶、羊皮纸、银皮</b>，最里面才是<b>种子</b>，也就是咖啡豆。</p><p>左边那粒切开了，右边那粒是完整的。点任意一层看它是做什么的。</p>',
      chips: [],
    },
    {
      id: 'embryo', focus: 'embryo', phase: 'inside', title: '它是活的',
      html: '<p>靠近底部有一个小小的<b>胚芽</b>，埋进土里能长成一棵树。</p><p>接下来几周的工作，就是把种子从果子里取出来、弄干，又不能弄坏它。做法不同，味道就不同，这叫<b>处理法</b>。</p>',
      chips: ['处理法'],
    },
  ];

  const pulping = {
    id: 'pulp', focus: null, marks: ['scene', 'mucilage'], zoom: 'all', phase: 'pulp', title: '去皮：把种子挤出来',
    html: '<p>果子送进<b>去皮机</b>。滚筒表面有凸点，和旁边的挡板留着一条缝，果子被挤过去，滑溜溜的种子就蹦了出来。</p><p>果皮和果肉没了，种子外面还裹着一层洗不掉的<b>果胶</b>。</p>',
    chips: [],
  };

  const STORIES = {
    washed: [
      pulping,
      {
        id: 'ferment', focus: null, marks: ['mucilage', 'scene'], zoom: 'all', phase: 'ferment', title: '发酵：让微生物来洗',
        html: '<p>把豆子堆进池子，放十几到三十几个小时。酵母和细菌以糖为食，把黏糊糊的果胶<b>分解</b>掉。</p><p>时间要看天气：天热就快。放过头，会带上酸臭味。</p>',
        chips: ['发酵时间', '温度'],
      },
      {
        id: 'wash', focus: null, marks: ['scene', 'parchment'], zoom: 'all', phase: 'wash', title: '冲洗：洗到不滑手',
        html: '<p>用清水把分解了的果胶冲走。手一抓，豆子之间沙沙作响，不再打滑，就算洗干净了。</p><p>水渠还能顺便分级：密实的豆子沉下去，空的浮起来被冲走。</p>',
        chips: ['用水量'],
      },
      {
        id: 'dry', focus: null, marks: ['gauge'], zoom: 'all', phase: 'dry', title: '晾晒：从湿到干',
        html: '<p>带着羊皮纸铺在<b>晒架</b>上，薄薄一层，每天翻好几遍，晒一到两周。</p><p>含水从五成多降到约 11%。种子变硬，颜色从灰白转成青绿。</p>',
        chips: ['含水率'],
      },
      {
        id: 'hull', focus: null, marks: ['scene', 'parchment', 'silver'], zoom: 'all', phase: 'hull', title: '脱壳：露出生豆',
        html: '<p>干透的羊皮纸很脆，机器一搓就碎，风一吹就走。</p>',
        chips: [],
      },
      {
        id: 'done', focus: null, zoom: [40, 70, 660, 422.4], phase: 'done', title: '水洗生豆',
        html: '<p>青绿色，表面干净，中缝发白。</p><p>果肉和果胶早早就去掉了，味道主要来自种子本身。所以水洗豆喝起来<b>干净、酸得明亮</b>，最容易喝出品种和产地的差别。</p>',
        chips: ['干净', '明亮'],
      },
    ],
    honey: [
      pulping,
      {
        id: 'dry', focus: null, marks: ['mucilage', 'scene'], zoom: 'all', phase: 'dry', title: '不洗，直接晒',
        html: '<p>去皮之后不发酵、不水洗，带着果胶就铺开晒。果胶越晒越黏，颜色也越来越深，像裹了一层糖浆。</p><p>留得少、晒得快，颜色浅，叫<b>黄蜜</b>；留得多、晒得慢，依次是<b>红蜜、黑蜜</b>。</p>',
        chips: ['果胶保留量'],
      },
      {
        id: 'inside2', focus: null, marks: ['mucilage'], zoom: 'all', phase: 'inside2', title: '甜感从哪来',
        html: '<p>蜜处理的豆子常被形容为更甜、更厚。一种常见说法是糖从果胶渗进了种子。</p><p>不过隔着羊皮纸，能渗进去多少<b>还有争议</b>。也有人认为，是慢慢晒干的过程里，微生物和种子自己产生了新的香气物质。动画只是示意。</p>',
        chips: ['甜感', '醇厚'],
      },
      {
        id: 'turn', focus: null, marks: ['scene'], zoom: 'all', phase: 'dry', title: '黏，所以难伺候',
        html: '<p>裹着糖浆的豆子会粘成一团，也容易发霉、招虫子。头几天要勤翻，有时一小时一遍。</p>',
        chips: ['人工'],
      },
      {
        id: 'hull', focus: null, marks: ['scene', 'parchment', 'silver'], zoom: 'all', phase: 'hull', title: '脱壳',
        html: '<p>晒到约 11% 后脱壳。干掉的果胶粘在羊皮纸上，一起被搓掉。</p>',
        chips: [],
      },
      {
        id: 'done', focus: null, zoom: [40, 70, 660, 422.4], phase: 'done', title: '蜜处理生豆',
        html: '<p>比水洗豆略黄，表面常带一点残留的银皮。</p><p>味道介于水洗和日晒之间：酸比水洗柔和，<b>甜感和厚度更明显</b>，又比日晒干净。</p>',
        chips: ['甜', '柔和'],
      },
    ],
    natural: [
      {
        id: 'dry', focus: null, marks: ['gauge'], zoom: 'all', phase: 'dry', title: '整颗果子直接晒',
        html: '<p>最古老的做法：不去皮，不用水，摘下来就铺开晒。果子慢慢皱缩、发黑，像葡萄干。</p><p>果肉厚，水分难出来，要晒<b>三到五周</b>，是水洗的两倍还多。</p>',
        chips: ['含水率'],
      },
      {
        id: 'inside2', focus: null, marks: ['pulp', 'mucilage'], zoom: 'all', phase: 'inside2', title: '果味从哪来',
        html: '<p>几周里，果肉一直裹着种子，酵母在里面忙着发酵，产生带<b>莓果、酒香</b>的气味。</p><p>这些香气怎么进到种子里，留下了多少，研究还没有定论。动画只是示意。能确定的是：同一批果子，日晒出来的果香通常更浓。</p>',
        chips: ['莓果', '酒香'],
      },
      {
        id: 'turn', focus: null, marks: ['scene'], zoom: 'all', phase: 'dry', title: '最考验天气',
        html: '<p>果子堆厚了、翻少了，或者赶上下雨，里面就会过度发酵甚至发霉，杯子里就是烂水果味。</p><p>所以日晒最怕潮湿，多见于干燥的产区，比如<b>埃塞俄比亚和巴西</b>。</p>',
        chips: ['天气', '人工'],
      },
      {
        id: 'hull', focus: null, marks: ['scene', 'silver'], zoom: 'all', phase: 'hull', title: '一次全脱掉',
        html: '<p>果皮、果肉、果胶、羊皮纸，已经干成一整层硬壳，一次搓掉。</p>',
        chips: [],
      },
      {
        id: 'done', focus: null, zoom: [40, 70, 660, 422.4], phase: 'done', title: '日晒生豆',
        html: '<p>颜色偏黄，中缝里留着不少黄褐色的银皮。</p><p><b>果香浓、口感厚、酸低一些</b>。好的日晒像果酱，差的像馊了的水果，两头差得很远。</p>',
        chips: ['果香', '厚实'],
      },
    ],
    wethulled: [
      pulping,
      {
        id: 'ferment', focus: null, marks: ['mucilage', 'scene'], zoom: 'all', phase: 'ferment', title: '过一夜，洗干净',
        html: '<p>小农自己在家去皮，放桶里过一夜，第二天早上把果胶洗掉。</p>',
        chips: ['发酵时间'],
      },
      {
        id: 'half', focus: null, marks: ['gauge'], zoom: 'all', phase: 'half', title: '只晒到半干',
        html: '<p>苏门答腊潮湿多雨，想一口气晒干太难。于是只晒两三天，含水还有<b>三四成</b>，就卖给收豆子的人。</p>',
        chips: ['含水率'],
      },
      {
        id: 'hull', focus: null, marks: ['scene', 'parchment', 'silver'], zoom: 'all', phase: 'hull', title: '湿着就脱壳',
        html: '<p>别处都是晒干了再脱壳，这里<b>湿着就脱</b>。羊皮纸还软，紧贴着种子，得用力才搓得下来，豆子常被压扁，甚至裂个口。</p>',
        chips: [],
      },
      {
        id: 'dry', focus: null, marks: ['gauge'], zoom: 'all', phase: 'dry', title: '没有壳，再晒一次',
        html: '<p>没了壳，水分散得快，几天就能晒到约 12%。但种子也直接暴露在空气、尘土和微生物里。</p>',
        chips: ['含水率'],
      },
      {
        id: 'done', focus: null, zoom: [40, 70, 660, 422.4], phase: 'done', title: '湿刨生豆',
        html: '<p>深绿偏蓝，一眼就能认出来。</p><p><b>酸低、厚重</b>，带草本、香料、泥土的味道。这就是曼特宁的招牌风味，喜欢和不喜欢的人都很多。</p>',
        chips: ['低酸', '厚重'],
      },
    ],
  };

  const ENDINGS = {
    washed: '<b>去皮 → 发酵 → 冲洗 → 晒干 → 脱壳</b>。最费水，味道最干净。',
    honey: '<b>去皮 → 带着果胶晒 → 脱壳</b>。省水，甜感和厚度居中。',
    natural: '<b>整颗晒 → 脱壳</b>。步骤最少，时间最长，果味最重，风险也最大。',
    wethulled: '<b>去皮 → 洗净 → 半干 → 脱壳 → 再晒</b>。为多雨的天气想出来的办法，味道厚重。',
  };

  function storySteps(process) {
    const steps = [...opening, ...STORIES[process]].map((s, i) => ({ ...s, num: String(i + 1).padStart(2, '0') }));
    return [...steps, {
      id: 'all', focus: null, zoom: 'all', phase: 'done', num: '✓', title: '回头看',
      html: `<p>${ENDINGS[process]}</p><p>切换上方的处理法，看看顺序有什么不同。接下来看看，豆子长在哪里、是什么品种，又会带来什么。</p>`,
      chips: [],
    }];
  }

  /* ---------- what is inside, and what becomes of it ---------- */

  const COMPONENTS = Object.freeze([
    { id: 'sucrose', now: '一般占阿拉比卡干重的 6–9%，罗布斯塔更少。', later: '烘焙时大部分会分解，变成焦糖香和颜色，还生成一些新的酸。', link: ['#r-curve', '看烘焙曲线'] },
    { id: 'cga', now: '植物用来防虫的物质，罗布斯塔更多。', later: '烘得越久分解越多，产物带来苦和涩。', link: ['#r-curve', '看烘焙曲线'] },
    { id: 'protein', now: '约一成。', later: '和糖一起受热变成棕色，生出坚果、烤面包、可可的香气。', link: ['#r-story', '看烘焙原理'] },
    { id: 'lipid', now: '阿拉比卡更多。', later: '烘焙中变化不大。意式高压能把它带进杯子，让口感更滑；放久了会氧化出陈味。', link: ['#lab', '去萃取实验台'] },
    { id: 'caffeine', now: '罗布斯塔约为阿拉比卡的两倍。', later: '烘焙几乎不影响它。它是苦的，但咖啡的苦主要不来自它。', link: ['#lab', '去萃取实验台'] },
    { id: 'acid', now: '柠檬酸、苹果酸等，高海拔的豆子通常更多。', later: '浅烘时保留得多，喝起来像水果；越烘越少。', link: ['#r-levels', '看烘焙度对照'] },
    { id: 'polysaccharide', now: '约一半，是细胞壁的骨架。', later: '让豆子又硬又脆，才能磨成粉。一小部分溶进水里，带来厚实感。', link: ['#g-story', '看磨豆原理'] },
  ]);

  /** A sentence about how two cups differ, in the order of what stands out. */
  function compare(now, before) {
    const names = { acid: ['更酸亮', '酸更低'], sweet: ['更甜', '甜感弱些'], bitter: ['更苦', '苦更少'], body: ['更厚实', '更轻盈'], aroma: ['香气更足', '香气淡些'] };
    const diffs = Object.entries(names)
      .map(([id, [up, down]]) => ({ size: Math.abs(now[id] - before[id]), text: now[id] > before[id] ? up : down }))
      .filter((d) => d.size > 0.35)
      .sort((a, b) => b.size - a.size)
      .slice(0, 3);
    return diffs.length ? `和刚才那支比：${diffs.map((d) => d.text).join('，')}。` : '和刚才那支比，差别不大。';
  }

  CM.beanContent = { partNames, FLOWS, part, storySteps, COMPONENTS, compare };
})();
