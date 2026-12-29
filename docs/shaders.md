# 框架背景

| 效果                                                                         | 来源                                                                                                   | 引擎                     | 交互                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------ | ----------------------------------------------------------------------- |
| Grain Gradient                                                               | [Paper Shaders](https://shaders.paper.design/grain-gradient) 0.0.81                                    | ShaderMount / WebGL2     | 无指针交互                                                              |
| Shader Gradient                                                              | [ShaderGradient](https://shadergradient.co/) 着色器移植                                                | 自建 WebGL1 宿主         | 无指针交互；噪声褶皱随呼吸时钟起伏                                      |
| Dithering                                                                    | [Paper Shaders](https://shaders.paper.design/dithering) 0.0.81                                         | ShaderMount / WebGL2     | 点阵漩涡偏移                                                            |
| Fluted Glass                                                                 | [Paper Shaders](https://shaders.paper.design/fluted-glass) 0.0.81                                      | 自建 WebGL2 宿主         | 无指针交互；棱纹网格随呼吸时钟往复滑动                                  |
| Pixel Field                                                                  | 本项目原创                                                                                             | 单 pass WebGL2 实例化    | 指针拨动像素，移动带出柔和光斑，点击产生一圈涟漪                        |
| Predictive Arc                                                               | [ThreeUI](https://threeui.com/backgrounds/predictive-arc/data-pixel)                                   | WebGL 片元着色器         | 7 种变体，弧线、点阵或光带轻微跟随鼠标                                  |
| Mesh Gradient、Warp、Simplex Noise、Neuro Noise、Smoke Ring、God Rays、Water | [Paper Shaders](https://shaders.paper.design/) 0.0.81                                                  | ShaderMount / WebGL2     | 偏移与轻微旋转，幅度按类别为 Dithering 的 0.3–1 倍；God Rays 不跟随指针 |
| Gradient Ribbon                                                              | 本项目原创，配方来自 [Gradient styles](https://www.sujin.tech/prompts/gradients)                       | 单 pass WebGL2           | 无指针交互                                                              |
| Glass Gradient                                                               | 本项目原创，画面参考 [10 glass-inspired gradients](https://x.com/areeshhaa/status/2137552043342701037) | WebGL2，玻璃预先画进纹理 | 无指针交互                                                              |
| Light Gradient                                                               | 本项目原创，画面参考 [Gradient Archive 的渐变](https://x.com/lutzvis/status/2137584176488456376)       | 单 pass WebGL2           | 无指针交互                                                              |

Paper 直接使用 npm 包导出的 shader；Grain Gradient、Dithering 和 7 个后加的 Paper 类别通过 ShaderMount 渲染，Fluted Glass 使用自建宿主。Shader Gradient 的着色器移植到 `src/effects/drivers/shader-gradient.ts`，不加载 three.js 或 React Three Fiber。ThreeUI 复用官方渲染核心，文件位于 `src/effects/vendor/`；不安装它们整套组件集合。适配层负责生命周期、分辨率、时钟和指针，保持官方视觉算法。

Dithering 的点阵格（`u_pxSize`）按渲染密度取整到整数设备像素，125%、150% 等缩放下格子大小一致（`PaperShader.pixelSize`）。

## Pixel Field

2026-10-08 起替换原 React Bits Pixel Blast 移植版，为本项目从零编写的实现（`src/effects/drivers/pixel-blast.ts`，效果与变体 id 保持不变）。屏幕划为 8 CSS px 的格子，每格是一个实例化的方块；顶点着色器在每格四个角各算一次域扭曲梯度噪声、光斑和涟漪，得到这一格的密度（2026-12-22 前每个像素都算一遍，GPU 时间约为现在的五倍），片元着色器只画格子形状。这样需要 WebGL2；只有 WebGL1 的设备显示静态背景，与 Paper 各类别相同。8×8 Bayer 有序抖动阈值决定亮灭，密集处连成实色，稀疏处散成单点。格子形状按变体为方形、圆形、三角形或菱形，边缘按 1 设备像素抗锯齿。指针带一片柔和光斑，附近的格子随之胀大；点击产生一圈淡涟漪。日夜亮度系数 0.94 / 0.8 写在输出颜色中。

## Shader Gradient

2026-10-14 起由原来的 `@shadergradient/react` + React Three Fiber + three.js 实现换成原生 WebGL1 移植（`src/effects/drivers/shader-gradient.ts`），后端分块由约 1.1 MB 降到约 7.6 KB。顶点和片元着色器移植自 ShaderGradient 的 plane 与 waterPlane 材质（MIT）：细分平面的顶点按 3D Perlin 噪声沿法线位移，片元按位置混合三种颜色。原版的 "3d" 光照只有一盏强度为 brightness·π 的环境光，材质 metalness 为 0.2 且无环境贴图，所以受光颜色等于底色 × brightness × 0.8，没有方向性明暗；这里在 CPU 上算出同样的系数，相机按 three.js 的 Spherical 和 PerspectiveCamera 计算，颜色按 0–1 sRGB 值直接使用，不做色调映射。

三个变体是在 ShaderGradient 自定义器中设计的低饱和配置：

- Dusk：plane，淡紫、桃色与长春花蓝，沿用默认 Halo 的构图。
- Ocean：waterPlane，低机位看缓慢移动的沙丘轮廓，日间雾蓝、夜间深蓝；轮廓变化的像素比 plane 的色带多，所以噪声时钟更慢。
- Sage：plane，灰绿配色，Halo 构图的镜像对角。

噪声起始时间为 0.5：整数时间让所有顶点落在噪声格点平面上，褶皱最平。片元输出叠加 ±0.5/255 的静态抖动（按像素位置计算，不随时间变化），消除低对比渐变的 8 位色带。渲染密度上限为 1；宽屏会放大视角，保证画面四角始终被网格覆盖。每帧一次 draw。

## Paper 新增类别

2026-10-22 新增 9 个类别（Perlin Noise 和 Dot Orbit 已于 2026-12-29 移除），全部经 `src/effects/drivers/paper.ts` 的 `PAPER_SHADERS` 表渲染：每个类别一条，给出 fragment shader、uniforms、时钟倍率（Paper 毫秒 / 呼吸秒）、指针幅度，以及是否需要 Paper 的噪声纹理。参数在候选页（`design/shader-candidates/`，不入库）上调定，配色在 `presets.ts` 的 `PAPER_PALETTES`，每个变体一套日夜配色。

- Warp、Simplex Noise、Neuro Noise 是铺满画面的图案，`u_fit` 设为 0；其余沿用默认的 cover。
- Water 官方叠加在图片上，这里传一个透明像素作 `u_image`，只保留水面光纹。
- Warp、Smoke Ring、God Rays 需要噪声纹理；驱动在第一帧前解码纹理和图片。
- 画面柔和的类别渲染密度上限为 1（`variants.ts` 的 `SOFT_DENSITY`）：Mesh Gradient、Warp、Smoke Ring、God Rays、Water。选择依据见[性能](performance.md#gpu-时间2026-12-22)。
- 不随时间和指针变化的参数由 `drivers/constants.ts` 的 `inlineUniforms` 写成常量编译进着色器，编译器可以据此去掉用不到的分支。Fluted Glass 同样处理。
- Mesh Gradient 的颜色差很小，8 位输出会出现色带；输出前加上 Paper 自带的静态抖动（`colorBandingFix`），其他 Paper 渐变本来就有。

## Fluted Glass

Paper 的 fluted-glass 是静态图像滤镜，没有时钟，需要一张输入图。输入图是 Paper 文档自带的示例照片（paper-design/shaders 的 `docs/public/images/image-filters/0018.webp`，Apache-2.0），以 `src/assets/fluted-glass/paper-flowers.webp`（1500 × 1124，56 KB）随包分发，作为独立资源加载。照片只在 2D canvas 上处理一次：夜间乘以偏冷的暗色，Abstract 的 shader 模糊改为 12 px canvas 模糊烘焙进照片（原预设每像素最多读取 101 次纹理）；处理后上传为纹理，之后不再上传。Waves 的 shader 模糊只沿照片纵向、每个像素都一样，但步长随画布尺寸变化，所以在每次改变尺寸时用同样的权重算进一张纹理（`mountShader` 的 `pass`），每帧不再读 31 次。

滤镜本身没有时钟，运动来自棱纹网格：`u_shift = slide · sin(呼吸时钟秒数)`，照片保持不动。Default 与 Abstract 的 slide 为 0.5 个棱纹宽度，Waves 为 0.1，因为波形棱纹会让整张照片弯曲，小幅滑动已改变大部分画面。`u_colorBack` 设为按主题着色后的天空色，靠近屏幕边缘的棱纹折射到照片外时显示天空色而不是黑色。

ShaderMount 只接受已加载的 `<img>` 纹理，并自带帧循环，所以驱动（`src/effects/drivers/fluted-glass.ts`）在自己的 WebGL2 上下文中运行 Paper 的片元着色器，配一个最小顶点着色器计算 `fit: cover` 的图像 UV。三个变体使用 Paper Default、Abstract、Waves 预设的参数；Abstract 的 shader 模糊按上文改为烘焙进照片，滑动幅度 `slide` 是本项目新增的参数。

## 上游与修改

上游源码获取日期：2026-09-20；Predictive Arc 系列扩充于 2026-09-21。

- [ThreeUI dataPixelArcRenderer.ts](https://github.com/MengTo/threeui/blob/main/src/shaders/data-pixel-arc/dataPixelArcRenderer.ts)：绘制由 Canvas 2D 改写为片元着色器（逐格逻辑保持一致），用公共时间与像素密度替换逐帧累加和内部密度选择，指针调节现有弧线参数。
- ThreeUI ribbon-field：细颗粒原来每帧换一次，低帧率下像闪烁的噪点，改为静止。
- [ShaderGradient](https://github.com/ruucm/shadergradient)（2026-10-14 移植）：plane 与 waterPlane 的顶点、片元着色器改写为 WebGL1 GLSL，three.js 的网格、相机与光照计算改在 CPU 上完成；片元输出乘以日夜亮度系数，并加静态抖动。
- [Paper Fluted Glass](https://github.com/paper-design/shaders)：片元着色器只把固定参数写成常量，示例照片原样使用，照片的夜间着色和 Abstract 模糊在 2D canvas 上预先处理。

Paper Shaders（含 Fluted Glass 示例照片）为 Apache-2.0；ShaderGradient、ThreeUI 为 MIT。许可证与 Paper NOTICE 随扩展放入 `licenses/`。

## Gradient Ribbon

`drivers/gradient-ribbon.ts` 是自写的单 pass 着色器，思路是把渐变拆成颜色、形状、质感：

- 形状是一条弯曲的宽色带，给每个像素算出一个数：它在颜色列表里的位置（上沿 0，下沿 1）。
- 质感只改这个数，最后才换成颜色。`grain` 用固定在屏幕上的噪声打散取色位置；`thread` 把色带切成约 11 px 一根的线，色带变窄时线随之收拢；`smoke` 用四层噪声上下推动色带，光从上方来；`metal` 用被噪声弯折的噪声让颜色列表反复出现，形成环和水洼。
- 颜色列表首尾都是底色，在 OKLab 里混合，所以色带没有硬边，互补色之间不发灰。

质感越锐利，移动时变化的像素越多，夜间配色反差也更大，所以流速（`FLOW`）按质感和日夜分别设定。色带本身只能慢慢移动，看得出的流动主要来自一片沿色带走的宽而淡的光（`GLOW` 是它的强度）：反差低，走得快也不超动效上限。`thread` 的线几乎不动，走动的是线上的颜色和光。改流速时两头都要看：`review-motion.mjs` 只拦动得太多，不会提示动得太少。“活”档没有上限，流速另用 `LIVELY_FLOW`，色带整条起伏。

## Glass Gradient

`drivers/glass-gradient.ts` 是自写的着色器：一幅六色的画面缓慢流动，前面隔着一块不动的花纹玻璃。噪声、OKLab 混色和随动效档位变速的时钟与 Gradient Ribbon、Light Gradient 共用 `drivers/color-ramp.ts`。

- 玻璃只在画布尺寸变化时算一次，用 `mountShader` 的 `pass` 画进一张和画布同样大的 RGBA 纹理：红、绿是视线偏移，蓝是明暗，alpha 是高光。裂纹和锤纹要搜索几十个相邻格点，放进每帧会很贵；现在每帧只读一个像素，再取一次颜色。
- 只有 `rain` 另有几颗水滴往下滑，写在 `RUNS` 里，每帧计算后叠加到玻璃上。每 58 CSS 像素宽的一列最多一颗，约四成的列有，沿弯曲的路径下滑，身后留一道渐干的水痕，滑出底部后从另一处重新开始。它比其余四种每帧多约 0.4 ms（Apple M4，2529 × 1580）。
- 纹理每个通道只有 8 位，写入时加半级噪声，缓坡上不出现台阶。
- 每种玻璃是 `PANES` 里的一个函数，花纹按 CSS 像素计，窗口大小和屏幕倍率都不改变它的大小：`rain` 是柔和的竖向水痕加长水滴，水滴中间偏移最大、到边缘收到零，边界不会变硬，玻璃有湿有静，湿处水滴才密；`crackle` 是两层 Voronoi，大片有裂边，里面再分小面，少数小面映出远处的颜色；`hammered` 是一层 Voronoi，每格像一枚从上方受光的小透镜；`wave` 是一起摆动的竖向圆棱；`frosted` 没有花纹，每个像素随机偏一点。
- 玻璃后面的画面是 `VIEWS` 里的一个函数，坐标横竖都从 0 到 1，宽窗口和窄窗口看到的都是完整构图。
- 这组画面靠从近黑到近白的反差成立，日间换成浅色就不像了，所以日夜用同一套颜色，只有亮度不同（日 1、夜 0.88），日间的 `tone` 也是 `dark`。底栏后面可能是奶油色，`global.css` 给这一类加厚了底栏和面板的玻璃。

除了 `rain` 的滑动水滴，玻璃不动，变化的只有颜色。2026-12-29 实测轻柔档静止时一秒内变化不超过 1.7%；用同一阈值把窗口拉到 10 秒，日间五种有 21%–39% 的像素变过，看得出在流动。流速再快就容易超出动效上限，改完要重测。

## Light Gradient

`drivers/light-gradient.ts` 是自写的着色器，一个 pass 画完，没有纹理。三幅画面各是 `SCENES` 里的一个函数，输入是以页面高度为单位的坐标，输出 OKLab 颜色：`prism` 是往同一方向斜的光带，每条从桃色、薄荷色过渡到白；`beam` 是几束交叉的光；`ridge` 是一层层沿脊线受光的曲面。日夜各有一套配色和流速，流速按动效上限调定：2026-12-29 实测 10 秒内 `prism` 有 49%–59%、`beam` 11%–17%、`ridge` 9%–10% 的像素变过。

## 运行

所有脚本、噪声和设置缩略图都在扩展内，无 CDN 依赖。每次只加载选中后端；首次打开设置才加载设置组件。背景不依赖 three.js；Paper 后端约 57 KB，Fluted Glass 约 14 KB 外加 56 KB 照片，Shader Gradient 约 7.6 KB，Pixel Field 约 6.5 KB，Gradient Ribbon 约 5 KB，Glass Gradient 约 9 KB，Light Gradient 约 4.5 KB，三者共用的噪声与混色约 2 KB。

背景保留原始配色与饱和度。日间亮度为原始输出的 94%，夜间为 80%；静态承接背景与动态画布使用同一亮度处理。Grain Gradient 减少颗粒并柔化边缘。运动以 12 秒为周期平滑加速、减速，平均每秒推进 0.12 秒动画时间；呼吸节奏不调制背景亮度。指针跟随幅度为归一化位移的 35%。

共享时钟：空闲目标 20 fps，鼠标交互上限 30 fps。Paper 的原生自动循环关闭；指针 uniform 有实际变化时另提交一次 uniform 更新。Pixel Field 每帧一个 draw，涟漪存于 4 个槽位的 uniform 环形缓冲，没有离屏纹理。Shader Gradient 与 Fluted Glass 每帧一个 draw，纹理只上传一次；Glass Gradient 与 Light Gradient 每帧一个 draw，前者的玻璃纹理只在尺寸变化时重画。各引擎成本不能仅用 draw 次数横向比较。

隐藏时立即暂停，10 秒后释放；减少动态效果时不创建渲染器。切换先用 CSS 配色承接，新画布就绪后淡入（首次 350 ms，切换 600 ms）；过期的加载结果立即销毁。缓冲区按 DPR、最长边 2560 与 400 万像素限制选择，保留少量取整余量。

## 静态与验证

`node scripts/capture-effects.mjs` 从真实渲染器生成日夜、横竖屏共 64 张截图。截图隐藏界面控件，不注入固定 shader 时间。`scripts/build-effect-thumbnails.py` 生成 32 张 192 × 120 设置缩略图（共约 28 KB）和总览。截图仅作开发证据，不进入生产包；新标签页加载中、减少动态效果或渲染失败时只显示 HTML/CSS 配色。

`node scripts/review-effects.mjs` 检查真实动画与指针输入、点击涟漪、快速切换、单画布、17 张设置卡、固定选择持久化、减少动态效果、窄屏与上下文丢失。Shader Gradient 检查噪声时间和 draw 次数推进；Fluted Glass 没有 Paper 时钟，脚本检查 draw 次数增加、`u_shift` 变化且照片只上传一次。`node scripts/review-motion.mjs` 测量每个变体静止、指针移动、点击时一秒内变化像素的比例，上限分别为 2.5%、1.5%、1.5%。2026-10-14 日间实测 28 种变体均在上限内；静止时 Shader Gradient 的 dusk、ocean、sage 分别为 0.6%、1.2%、0.5%，Fluted Glass 的 default、abstract、waves 分别为 1.7%、1.7%、1.5%，Orb 为 0.1%。同日夜间复测 Fluted Glass 三种变体，静止均不超过 0.2%。`node scripts/measure-performance.mjs` 验证生产扩展的帧率和后台资源释放；结果位于 `artifacts/`。

## 变体随机

16 类背景共 47 种变体，完整清单见 [变体范围](effect-variants.md)。先按勾选的类别抽取，再使用每类独立的持久洗牌袋抽取变体；类别按可见变体数的平方根加权，变体多的类别出现得稍多。关闭类别随机只固定类别，仍会在新标签页中随机变体。当前页面切换主题、设置和后台恢复不重新抽取。来源链接显示变体名并链接对应官方页面。

`node scripts/review-variants.mjs` 在独立生产扩展配置中逐个检查全部变体的日夜渲染、单画布、类别内随机、窄屏设置与减少动态效果。
