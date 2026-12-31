# 从豆到杯

一个可交互的网页程序，讲清一杯咖啡从果实到入口的全过程。直接用浏览器打开 `index.html` 就能看，不需要构建，离线可用。

七个视图排成一条链：**总览 → 豆子 → 烘焙 → 研磨 → 意式 / 手冲 → 品尝**。全站共用**同一杯咖啡**：每一站的实验台读取上游的结果，做完再写回去。页面底部的栏里随时能看到这一杯现在的样子和味道。它只存在本机浏览器里。

## 内容

| 视图 | 讲什么 | 能动手做什么 |
|---|---|---|
| 总览 `#home` | 五道关（豆子、烘焙、研磨、水、冲煮）的全景；100 克生豆的去向；四条贯穿的规律：先酸后甜再苦、越小越快、温度是油门、匀比准要紧 | 全链路实验台：同时调五关，看味道、协调度，以及“味道账本”（这个味道是哪一关给的） |
| 豆子 `#bean` | 咖啡果剖面，水洗 / 蜜处理 / 日晒 / 湿刨的流程；海拔与产地；品种与成分 | 选豆台：产地、品种、海拔、处理法 |
| 烘焙 `#roast` | 滚筒与热风烘豆机剖面；回温点、转黄、一爆、发展；曲线怎么读；烘焙度对照；养豆与保存 | 烘焙实验台：入豆温、火力、风门、装载量、发展时间，实时曲线 |
| 研磨 `#grinder` | 锥刀 / 平刀 / 手摇 / 桨叶剖面；粒径分布与均匀度；研磨度对照 | 研磨实验台：间隙、转速、豆量、烘焙度、刀盘磨损、喷水 |
| 意式 `#machine` | 四种加热架构的意式机剖面；为什么高温高压 | 萃取实验台、打奶实验台 |
| 手冲 `#filter` | 手冲 / 法压 / 爱乐压 / 冷萃剖面；过滤与浸泡的区别；水的硬度与碱度 | 冲煮实验台：粉水比、水温、闷蒸、注水、浸泡时间 |
| 品尝 `#taste` | 味觉与嗅觉；风味轮；浓度与萃取率 | 旋钮罗盘、诊断台（选症状，当场试十几种改法并排序）、我的这一杯 |

## 模型

`js/model/` 里是纯函数，浏览器和 Node 共用。都是用来讲清楚趋势的简化模型，参数按常见经验设定，**没有用实测数据拟合**，不能当作预测。

| 文件 | 做什么 |
|---|---|
| `bean.js` | 品种、海拔、处理法 → 酸甜苦醇香的底子、密度、成分、香气倾向；海拔 → 赤道附近的年均气温 |
| `roast.js` | 豆温滞后于炉温，水分蒸发吸热；探针滞后产生回温点；褐变随温度指数加速 → 烘焙度、失重、缺陷；排气与香气随天数衰减 |
| `grinders.js` `grind.js` `grind-advice.js` | 双峰对数正态粒径分布，邦德破碎功 → 扭矩与温升，静电，残粉，粗细不匀的影响 |
| `architectures.js` `extraction.js` `flavor.js` `milk.js` | 泵曲线 × 粉饼阻力，一阶溶出，通道风险；蒸汽加热与奶泡 |
| `water.js` `filter.js` | 硬度助萃取，碱度中和酸；粉按粒径分组各自萃取，过滤式按水位和细粉计算流速，浸泡式趋向平衡；热冲会散热，冷萃一直保持在设定的温度 |
| `sensory.js` | 把豆子、烘焙、萃取、水、新鲜度合成味道分数、香气词和“协调度” |
| `chain.js` | 一份配方跑完整条链；味道账本（逐站换回普通设定，看差多少）；质量去向 |
| `doctor.js` | 对着症状逐个试改法，按改善幅度排序 |

### 核对过的事实

下面几处对照过公开资料；其余细节（各产地风味、发酵时长、养豆天数等）来自一般常识，页面里不确定的都写了“大约”“常见说法”。

- 冲煮用水的硬度与碱度区间（SCA：硬度 50–175 ppm、碱度 40–75 ppm；SCA 原页面已下线）：[Pact Coffee 的转述](https://www.pactcoffee.com/blog/best-water-for-coffee-brewing)
- 一爆约 196°C、二爆约 224°C：[Wikipedia](https://en.wikipedia.org/wiki/Coffee_roasting)；[Coffee Research Institute](https://coffeeresearch.org/coffee/roasting.htm) 给的是约 205°C 和 225–230°C，各家读数不一
- 意式压力 9 ± 1 bar、水温 88 ± 2°C、时间 25 ± 5 秒，是意大利 INEI 认证标准的数字：[Wikipedia: Espresso](https://en.wikipedia.org/wiki/Espresso)
- 阿拉比卡适合年均 18–21°C，能忍到约 24°C：[NOAA Climate.gov](https://www.climate.gov/news-features/climate-and/climate-coffee)。页面上的海拔气温按“海平面 29.4°C，每升高 100 米降 0.61°C”估算
- 苦味主要来自绿原酸内酯和苯基茚满，咖啡因约占 15%：[ScienceDaily, 2007](https://www.sciencedaily.com/releases/2007/08/070821143629.htm)
- 磨豆前加水（0–30 μl/g）减少静电，深烘带电更多：[Harper et al., 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11402325/)
- 意式粉的双峰分布与细粉（<100 μm）：[Scientific Reports, 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10920694/)
- 18–22% 萃取率区间：[Scientific Reports, 2020](https://www.nature.com/articles/s41598-020-73341-4)，以及[对它的质疑](https://coffeechronicler.com/its-time-to-retire-the-golden-cup-standard/)

## 结构

```
index.html            页面骨架；每个视图是一个 <main data-view>
css/                  style.css 通用，site.css 导航与底栏，其余每个视图一份
js/cup.js             全站共用的“这一杯”：读取、修改、保存、广播
js/model/             模型（纯函数，Node 可测）
js/render/stage.js    剖面舞台基类：三层画面、镜头、聚光、标注
js/render/            各台机器的剖面、图表、放大镜
js/ui/scrolly.js      滚动讲解；controls.js 滑块与指标；dock.js 底栏
js/ui/                各视图的交互与文案（*-content.js 是文案）
js/audio.js           WebAudio 合成的声音（默认静音）
js/main.js            初始化与视图路由
test/                 模型、内容与全站链接测试
```

## 测试

```bash
node --test test/*.test.js
```
