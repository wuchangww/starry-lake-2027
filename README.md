# 星夜花火 · 2027

[打开湖边夜景](https://wuchangww.github.io/starry-lake-2027/) · [从星光汇成 2026 开始](https://wuchangww.github.io/starry-lake-2027/#2026) · [从许愿开始看压轴](https://wuchangww.github.io/starry-lake-2027/#wish)

轻触湖面，和小黑猫一起看第一束光画出左岸。花火从水边升起，融进星空和远山的笔触。等画里的光汇成 2026，再沿四条弧线收成湖心的一颗星，按住屏幕许个愿，再松手。

<p>
  <img width="31%" alt="栈道上的灯与猫" src="art/opening.png">
  <img width="31%" alt="漩涡中的笔触逐一亮起" src="art/bloom.png">
  <img width="31%" alt="余烬汇成新年" src="art/embers.png">
</p>

以上是浏览器渲染截图。[四幕美术概念图](art/sequence.png) 用于对照画面设计。

## 怎么玩

| 动作 | 反馈 |
| --- | --- |
| 轻触开场 | 开始演出和声音 |
| 点天空 / 点湖面 | 发射花火，为附近的夜景添色 / 泛起涟漪 |
| 拖动 / 双指缩放或滚轮 | 环顾湖面 / 调整远近 |
| 轻触黑猫 | 让它追逐萤火 |
| 出现「长按许愿」后按住，看到「松手绽放」后放开 | 升起压轴花火 |
| 结束后轻点或拨动 2027 | 星点散开后重新归位 |

右上角可以静音或暂停。桌面端可用空格启动、放烟花和长按许愿，Esc 暂停。体验不读取系统日期，不用摄像头或麦克风。

## 体验流程

```mermaid
flowchart TD
  A[静谧星夜] -->|轻触| B[0–6 秒 从两岸到湖心]
  B --> C[6–15 秒 火星沿着细纹爬上夜空]
  C --> D[15–20 秒 漩涡深处接住最后一束光]
  D --> E[20–31 秒 月光和星光汇成 2026，再收成一颗星]
  E --> F[静候许愿 · 演出计时暂停]
  F -->|短触或取消| F
  F -->|长按再松手| G[31–37 秒 金光升空]
  G --> H[37–43 秒 漩涡中的笔触逐一亮起]
  H --> I[43–56 秒 从笔触中飘出的金光汇成 2027]
  I --> J[自由探索]
  J -->|再看一次| B
```

全程约 56 秒，另加许愿等待。主场景通过 Three.js 实时渲染，前景、船和猫为程序化模型。天空和弧形远岸使用油画贴图，水面由第二台反射相机和 GLSL 着色器绘制。

压轴的火光钻进漩涡，沿着两条旋臂逐笔传递。用结构张量估计笔触的局部方向，以亮脊为种子做分水岭分割，得到 4,072 个候选片段。其中 2,297 段位于旋臂附近，按各自轮廓、轴向和延迟在着色器里发光。暗缝保留，最后金光从笔触中飘出，汇成新年的数字。

序幕最多升起八束花火。火星沿原画的局部切线向两端行进，遇到旋臂就跟着转弯。每一笔只排一次着色时间，内部再按纵向距离与横向细纹错开亮度变化。塔与村落的笔触更短，湖面使用错开的横向笔触。如果你提前点亮某个落点，演出就会跳过那一束。

浏览器直接读取 public/strokes.bin 和 public/landscape.bin，无需安装图像分析工具。更换天空时可使用 Python 3.10、NumPy、SciPy 和 opencv-python-headless 运行 `python tools/detect_strokes.py` 和 `python tools/landscape.py` 重新提取笔触，并在 src/flow.js 和 src/sky.js 中调整旋臂路线与漩涡中心。

## 开发和验证

使用 Node.js 22.12+ 或 24，需支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium --only-shell
npm run qa
node tests/live.mjs
node tests/wish.mjs
```

- `npm run qa` 在开发模式验证触控、暂停、镜头、许愿、粒子和重播。
- `node tests/views.mjs` 输出各阶段截图至未纳入版本控制的 test-results。
- 设置环境变量 `FULL=1` 后运行 `node tests/live.mjs` 可走完实际时长。默认测试构建产物，设置 `SITE_URL` 可检查部署站点。
- 将构建所得 dist 目录发布到静态站点。此项目使用 GitHub Pages 的 gh-pages 分支 /docs 目录，采用相对路径，资源随项目一起提供。
- 调整节目请看 src/show.js。src/world.js 负责天空、湖水和镜面，src/pier.js 负责近景，src/threads.js 计算火星轨迹，src/fireworks.js 负责烟花及年份变形，src/audio.js 负责声音，src/main.js 绑定输入与镜头。

## 作品来源与许可

项目代码及本项目可授权的原创资源采用 [MIT](LICENSE)。天空和远山纹理由 OpenAI 图像工具为项目生成，原始 PNG 放在 art，网页使用 WebP。原创器乐配乐由 OpenAI Sound 生成，网页使用 MP3。湖水声、升空声、火星细响和远岸回声使用 Web Audio 实时合成。

中文提示使用 Ma Shan Zheng 字体子集，遵循 [SIL OFL 1.1](public/OFL.txt)。Three.js 遵循 [MIT](public/THREE-LICENSE.txt)。第三方组件各自保留原许可。
