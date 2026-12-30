# 星夜花火 · 2027

[打开湖边夜景](https://wuchangww.github.io/starry-lake-2027/)

一场在手心里展开的 3D 烟花秀。轻触湖面，陪小黑猫坐一会儿。当 2026 最后一粒光落进湖里，按住屏幕许个愿，再松手。

<p>
  <img width="31%" alt="栈道上的灯与猫" src="art/opening.png">
  <img width="31%" alt="湖上压轴花火" src="art/bloom.png">
  <img width="31%" alt="余烬汇成新年" src="art/embers.png">
</p>

以上是浏览器渲染截图。[四幕美术概念图](art/sequence.png) 用于对照画面设计。

## 怎么玩

| 动作 | 反馈 |
| --- | --- |
| 轻触开场 | 开始演出和声音 |
| 点天空 / 点湖面 | 发射花火 / 泛起涟漪 |
| 拖动 / 双指缩放或滚轮 | 环顾湖面 / 调整远近 |
| 按住约半秒，指尖亮起后再移动 | 星轨跟随指尖。画一颗爱心，松手放出粉金双色花火 |
| 轻触黑猫 | 让它追逐萤火 |
| 出现「长按许愿」后按住，看到「松手绽放」后放开 | 升起压轴花火 |
| 结束后轻点或快速拨动 2027 | 星点散开后重新归位。长按数字也能画心 |

右上角可以静音或暂停。桌面端可用空格启动、放烟花和长按许愿，Esc 暂停。体验不读取系统日期，不用摄像头或麦克风。

## 体验流程

```mermaid
flowchart TD
  A[静谧星夜] -->|轻触| B[0–15 秒 湖上金扇和群花]
  B --> C[15–34 秒 冠菊与心形]
  C --> D[34–52 秒 多层齐放]
  D --> E[52–65 秒 2026 聚拢再落入湖心]
  E --> F[静候许愿 · 演出计时暂停]
  F -->|短触或取消| F
  F -->|长按再松手| G[65–71 秒 金光升空]
  G --> H[71–77 秒 八尺玉]
  H --> I[77–90 秒 金雨变成 2027]
  I --> J[自由探索]
  J -->|再看一次| B
```

全程约 90 秒，另加许愿等待。八尺玉是作品中虚构的超大花火。主场景通过 Three.js 实时渲染，前景、船和猫为程序化模型。天空和弧形远岸使用油画贴图，水面由第二台反射相机和 GLSL 着色器绘制。粒子坐标按时间、重力、阻力和数字曲线计算。没有预渲染视频。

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
```

- `npm run qa` 在开发模式验证触控、暂停、镜头、许愿、粒子和重播。
- `node tests/views.mjs` 输出各阶段截图至未纳入版本控制的 test-results。
- 设置环境变量 `FULL=1` 后运行 `node tests/live.mjs` 可走完实际时长。默认测试构建产物，设置 `SITE_URL` 可检查部署站点。
- 将构建所得 dist 目录发布到静态站点。此项目使用 GitHub Pages 的 gh-pages 分支 /docs 目录，采用相对路径，资源随项目一起提供。
- 调整节目请看 src/show.js。src/world.js 负责天空、湖水和镜面，src/pier.js 负责近景，src/fireworks.js 负责烟花及年份变形，src/audio.js 负责声音，src/main.js 绑定输入与镜头。

## 作品来源与许可

项目代码及本项目可授权的原创资源采用 [MIT](LICENSE)。天空和远山纹理由 OpenAI 图像工具为项目生成，原始 PNG 放在 art，网页使用 WebP。原创器乐配乐由 OpenAI Sound 生成，网页使用 MP3，湖水、风与烟花音效使用 Web Audio 实时合成。

中文提示使用 Ma Shan Zheng 字体子集，遵循 [SIL OFL 1.1](public/OFL.txt)。Three.js 遵循 [MIT](public/THREE-LICENSE.txt)。第三方组件各自保留原许可。
