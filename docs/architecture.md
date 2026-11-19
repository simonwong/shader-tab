# 架构

## 技术栈

- WXT / Vite / Manifest V3 负责新标签入口、热更新、打包和 manifest。
- React / TypeScript 负责组件和交互状态。
- Base UI（`@base-ui/react` 1.8.0）提供设置对话框与书签菜单的定位、键盘导航、弹层和模态焦点管理，替代原 Radix 组件；视觉由本项目 CSS 实现。
- dnd-kit 支持指针与键盘收藏排序。
- Paper Shaders、移植的 ShaderGradient 着色器、ThreeUI 官方渲染核心及自研 Pixel Field 着色器负责 15 类背景，CSS 自定义属性负责日夜玻璃材质。
- Hugeicons 官方免费包统一操作图标；Space Grotesk 字体随扩展本地打包。

背景依赖按渲染器动态导入。Paper Shaders 来自 npm 包；Shader Gradient、Pixel Field 与 Predictive Arc 系列直接使用 WebGL，无额外依赖，不打包 three.js。Fluted Glass 的示例照片作为独立资源随渲染器加载。

## 数据

`Platform` 隔离 Chrome API 与开发预览。界面通过 `useLiveQuery` 订阅读取结果。事件按 60 ms 合并，同一资源最多一个在途读取；隐藏标签只标记失效，返回前台后读取最新数据。请求序号与取消标记阻止过期异步结果覆盖新数据。

收藏以 `favorites:v2` 保存有序 ID 数组，首次读取可兼容 `favorite:v1:<id> = true`。所有收藏变更在同源 `navigator.locks` 排他锁内读取最新存储与书签树，再验证上限和保存。相同浏览器配置中的多个标签页共享此锁，避免丢失更新或同时超过 10 个上限。

收藏变更有 `add`、`remove`、`move`、`import` 四种动作，都经 `changeFavorites` 计算、经 `updateFavorites` 在同一把锁内写入。`import` 供首次引导一次导入多个书签：按顺序追加仍存在且尚未收藏的书签，满 10 个即停止，不因上限报错。候选由 `src/features/onboarding/bar-picks.ts` 的 `bookmarkBarPicks` 从书签栏选出：先取直接位于书签栏的链接，再按深度优先取其子文件夹里的链接，只保留 HTTP/HTTPS，同一网址只取一次。

设置按 `preference:v1:<field>` 分键保存，独立字段的跨标签修改互不覆盖。同一字段以最后写入为准。`favoritesLayout` 只有存值为 `'dock'` 时才平铺，缺失或未知值一律读作 `'tray'`，因此升级前的用户不受影响。`onboarding` 只在全新安装（没有偏好键和收藏键）时默认为 true。读取时迁移旧效果 ID 到新效果，再过滤未知效果、重复项和无效选项，随机池不能变成空集合。保存随机池时同时写入 `preference:v1:removedEffects`，记录池里没有的类别，其中本版本不认识的名称（更新版本移出的类别）原样保留。读取时，最早的 6 个类别（`FIRST_EFFECT_IDS`，固定不变）不在池里就视为用户移出；之后的类别只要既不在池里、也不在移出清单里，就补进随机池，因为保存这个池的版本还不认识它。这样 0.6.0 的旧随机池、更新后仍开着的旧版本标签页写入的池，都会补上新类别，用户移出过的类别不会被加回。已知限制：在旧版本标签页里移出的最早 6 类之一会保留移出，而在旧标签页里重新勾选的新类别无从记录。

### 导航页

`preference:v1:pageLayout` 决定新标签页打开时显示什么：存值为 `'board'` 时显示导航页，缺失或未知值一律读作 `'ambient'`（背景加底栏）。两种模式的数据互不影响，切换不改收藏。

导航页的分组以 `board:v1` 保存为 `{ columns: BoardGroup[][] }`，每列是一组有序分组，最多 4 列、24 个分组。分组有两种：

- `folder`：只存 Chrome 书签文件夹的 ID，内容（链接和子文件夹）每次从书签树读取，随 Chrome 里的改动更新。分组 ID 由文件夹 ID 派生（`folder:<id>`），同一个文件夹只能加一次。
- `list`：自己保存的有序书签引用（`{ id, url }`，最多 60 条），解析方式与收藏相同：先按 ID，再按网址找回。

读取时丢弃未知种类（更新版本写入的）、格式不对和 ID 重复的分组。文件夹已不存在的分组在显示时跳过，下一次写入时从存储里移除。存储格式和读取在 `src/features/board/model.ts`，随首屏加载；显示和变更在 `operations.ts`，随导航页分块或第一次写入时加载。全部变更经 `changeBoard` 计算，在 `glass-tab:board` 锁内读取最新存储与书签树后写入。当前动作有 `addFolders`、`removeGroup`、`renameGroup`、`arrange`、`toList`、`setItems`、`all`、`restore`。`addFolders` 把新分组依次放进最矮的一列，空白导航页最多起 3 列，已有布局保持原列数。`arrange` 按分组 ID 重排各列，可带一个 `added`：这次拖放新带进来的分组（一个文件夹，或带着第一批书签的新 `list`）。`toList` 让 `folder` 分组停止跟随文件夹、原地变成 `list`，可带 `items` 指定转换后的内容。`all` 把一次拖放产生的几个改动合成一次写入；`restore` 把整块导航页换回某次改动之前的样子，供「撤销」使用，写入前同样经过 `readBoard` 的校验。

存储里的列是宽屏下的摆法。窗口放不下时 `fitColumns` 只改显示：放不下的列依次并到前面各列下方（能放 3 列时第 4 列并到第 1 列下方），窗口变宽即恢复，不写存储。每列最窄 232 px。

界面在 `src/features/board/Board.tsx`，是独立的懒加载分块。所有分组共用一块玻璃背板，每组默认显示 12 条，更多的点「显示更多」展开；子文件夹显示为一个条目，点击弹出与底栏书签菜单相同的菜单（`BookmarkMenuItems`）。导航页模式下不显示底栏和首次引导。

空白导航页按书签的情况给出入口：书签栏里有含链接的文件夹时，列出 `starterFolders` 选出的文件夹名（最多显示 6 个）和「用这些文件夹开始」；只有散链接时退回书签栏本身，按钮写明用哪个文件夹开始；两种情况都另有「自己摆放」，直接进入编辑。一个书签都没有时只显示提示。

编辑在 `BoardEditor.tsx`，第一次进入编辑时才加载，空白导航页也能进入。编辑时左侧出现书签面板（窗口不宽于 760 px 时改在导航页下方），列出整棵书签树并可搜索；`useColumnsThatFit` 按扣掉面板后的宽度计算列数。面板里的文件夹和书签都能拖到导航页上，每行另有「+」作为不拖的等价操作：

- 文件夹落在某一列，成为跟随它的分组；已是分组的文件夹在面板里标为已添加。
- 书签落进某个分组即加入该分组；落在列的空白处则新建一个分组。「+」把书签加进当前目标分组（用户最后碰过或刚建的那个，带描边），还没有目标时新建一个。
- 每列末尾有「新分组」空位，最右多出一列虚线空列「新的一列」，都可点击。

界面上只有「分组」一个概念。跟随文件夹的分组在标题旁带文件夹标记，它里面的链接和自定义分组一样可以拖动、移除；一旦这样改动，分组就经 `toList` 变成自己的列表，不再跟随文件夹，子文件夹随之不再显示。这次转换和移除分组都会在底部给出几秒钟的「撤销」。

拖动期间的摆法只存在编辑器的草稿状态里，松手时作为一个动作提交。从面板拖出的行在导航页上有一个占位（文件夹的分组、书签的行，或包着这一行的新分组），显示它会落在哪里；离开导航页即取消。窗口放不下全部列时，拖动提交的是当时显示的（折叠后的）列；点击「+」「新分组」不重排，仍在已存的列上追加：没指定列时放进已存各列里最矮的一列，点某一列的「新分组」时放进折叠到这一列的最后一个已存列。拖动途中按 Esc 只取消这次拖动，不退出编辑。

`BoardEditor.tsx` 连同 dnd-kit 是导航页分块之外的又一个懒加载分块；加载失败时退出编辑状态，页面保持原样。链接在编辑时不可点。标题留空或改回文件夹原名，分组重新跟随文件夹名。`Board` 自己保存一份乐观结果：变更先用 `changeBoard` 在本地算出并显示，存储更新或保存失败后让位给已存的导航页。它靠对象身份分辨前后两份已存导航页，所以 `readBoard` 每次都返回新对象，空白导航页也一样。

分组里的书签改动都提交 `setItems`，按分组 ID 给出该组书签 ID 的完整顺序，一次跨组拖动只写一次。同一个书签可以出现在多个分组里，但一个分组内只出现一次，每组最多 60 个；分组满 60 个或导航页满 24 个分组时，面板里对应的「+」不可用并说明原因。文件夹分组转成列表时，内容是文件夹里直接的链接（不含子文件夹），标题沿用当时显示的标题；超过 60 个的部分留不下，这时「撤销」提示会写明只保留 60 个。新分组的 ID（`list:<uuid>`）由界面生成并写在动作里，本地乐观结果和存储里算出的结果因此一致。转换后原文件夹可以重新添加。没有标题的列表分组显示「未命名分组」。

书签 ID 仅用于当前浏览器配置，数据存于 `chrome.storage.local`。源书签始终由 Chrome 管理，扩展没有写入书签的业务接口。

### 设置面板

设置面板（`src/features/settings/SettingsDialog.tsx`，懒加载分块）左边是四个分区，右边一次只显示一个分区的一列设置，分区按「页面是什么、背后是什么、列出什么」排：

- 页面（`PageSettings.tsx`）：先选页面样式（简洁 / 导航页），下面只出现当前样式才有的设置。简洁显示底栏的三项；导航页显示「去页面上编辑」，它关掉设置并打开导航页的编辑状态，所以编辑状态由 `App.tsx` 持有再传给 `Board`。
- 背景（`BackgroundSettings.tsx`）：已固定的背景排在最前，因为它盖过下面所有选择；然后是「每次打开换背景」、背景卡片、动效。
- 书签（`BookmarkSettings.tsx`）：书签顺序和常用书签。
- 通用（`GeneralSettings.tsx`）：外观、语言、关于。

每一行用 `controls.tsx` 的 `Row`：左边名称加一行说明，右边控件。分区只是界面分组，偏好的存储键没有变化。当前分区存在组件状态里，页面不刷新就保持。窗口窄于 760px 时分区横排在顶部。

### 首屏缓存

`chrome.storage` 是异步接口，直接等待会先画出默认主题、浏览器语言和默认背景。`src/entrypoints/newtab/boot.ts` 把最近一次解析出的外观、语言、实际语言包、日夜两套静态背景色及其明暗基调、页面模式镜像到 localStorage 键 `shader-tab:boot:v1`。页面模式不影响首帧画面，只用来在偏好读完之前提前加载导航页分块。入口模块在 React 渲染前同步读取并应用（CSP 禁止内联脚本），语言包与平台初始化并行加载。缓存只影响首帧；设置读取完成后以存储为准并回写缓存。localStorage 不可用或内容损坏时忽略缓存。底栏不进缓存：它的宽度取决于收藏布局、入口开关和收藏数量，所以等偏好、收藏和书签树都读完才挂载，不先按默认值画出再跳变。

## 背景

`presets.ts` 定义全部背景类别与配色，9 个新 Paper 类别的逐变体配色在 `PAPER_PALETTES`，`drivers/` 连接框架，`vendor/` 保留官方渲染核心及来源说明。`ambient.ts` 管理单个场景的帧循环、12 秒呼吸时钟、指针与尺寸；React 层处理主题、效果、静止画面和静态降级。

### 变体清单

`src/effects/variants.ts` 的 `EFFECT_VARIANTS` 是全部变体的唯一清单，当前 42 种，分属 15 个类别。每项记录稳定 id、来源徽标名称与链接、日夜静态背景、明暗基调、可选像素密度上限和按需加载的渲染器。洗牌存储、渲染器分派、来源徽标、CSS 降级和 `scripts/` 下的验证脚本（经 `variantIdsByEffect`）都从这里读取；新增或移除变体只改这一处。

### 切换与淡入

`AmbientBackground.tsx` 的 `createStage` 管理画布层。首帧先显示 CSS 底色；新场景加载时旧场景继续绘制，就绪后在上层淡入（首次 350 ms，切换 600 ms），淡入期间旧画面冻结，结束后释放，因此同时最多两个 WebGL 上下文。新场景加载失败时保留旧场景。取消标记保证过期的异步加载不会覆盖新选择。

标签页隐藏时立即停绘，10 秒（`HIDDEN_RELEASE_MS`）后释放画布，返回时重建；隐藏期间预取渲染器分块。可见状态下上下文丢失时，2 秒后重建一次，再次丢失则改用静态背景。后端不可用或渲染器失败时使用 HTML/CSS 渐变或底色，不请求图片。

### 静止画面

以下情况仍挂载场景，但只画一帧，此后只在画布尺寸变化时重画，不响应指针。宿主元素的 `data-renderer` 仍为 `live`，`data-still` 记录原因：

- `reduced-motion`：系统开启减少动态效果（Windows 的“动画效果”关闭也算）。
- `software`：WebGL 跑在 CPU 上。驱动创建后读取其上下文的 `WEBGL_debug_renderer_info`，名称含 SwiftShader、Microsoft Basic Render Driver（WARP）、llvmpipe 等即判定。`failIfMajorPerformanceCaveat` 拦不住 `--use-angle=swiftshader`，所以不用它。只记在当前页面内存中，每次挂载重新判断。
- `slow`：`rate-policy.ts` 的 `createRateWatch` 比较实际绘制帧数与计划帧率。预热 2 秒后按 4 秒一窗统计，连续两窗低于计划的 60% 就冻结该变体。计划低于 10 fps 时不统计；两帧间隔超过 400 ms 视为卡顿或浏览器限流（headless Chrome 会把 rAF 限到每秒约 1 次），当前窗作废重来。标记按 `effect/variant` 写入 localStorage 键 `shader-tab:slow-variants:v1`（值为标记时间），3 天后失效，期间该变体在这台设备上直接显示静止画面。

设置的动效一行下方会说明原因：软件渲染时提示开启 Chrome 的图形加速；慢标记时提供“重新检测”，清除全部标记后恢复动画。状态在 `src/effects/render-limits.ts`。

### 帧率策略

`src/effects/rate-policy.ts` 的 `planRate` 根据页面状态计算帧率，取各条件下的最低值：

| 状态                                       | fps             |
| ------------------------------------------ | --------------- |
| 默认（动效 静 / 柔 / 活）                  | 10 / 20 / 30    |
| 指针在会直接绘制指针的背景上移动（1 秒内） | 30              |
| 使用电池                                   | 15              |
| 窗口失焦超过 15 秒                         | 10              |
| 设置对话框打开                             | 10              |
| 2 分钟无输入                               | 5               |
| 10 分钟无输入                              | 0（保持当前帧） |

新标签页打开时焦点在地址栏，15 秒宽限期保证打开后的前几秒按默认帧率绘制。使用电池时像素密度另限为 1。`frame-loop.ts` 只在 rAF 回调内绘制，帧槽按固定间隔推进以保持相位。rAF 连续两帧的间隔用来估计刷新周期；若定时器至少能省下半个刷新周期，就先用定时器休眠，在帧槽前“一个刷新周期 + 16 ms”切回 rAF（Windows 默认定时器精度 15.6 ms）。20 fps 时每帧的 rAF 唤醒从 60 Hz 的 3 次、144 Hz 的 7.2 次降到 2 次和 4 次。Paper 自带时钟设为零，用公共时钟推进。

像素密度上限 2，缓冲区最长边上限 2560、总像素不超过 400 万（`drivers/surface.ts`）。Grain Gradient 另限密度 1.25，Shader Gradient 限 1。

### 动效强度

设置里的动效分静、柔、活三档，默认柔，存于 `preference:v1:motion`。档位同时改变呼吸时钟的推进速度（`MOTION_SPEED`：0.35 / 1 / 1.8 倍）和默认帧率（`MOTION_RATES`：10 / 20 / 30 fps）。静档不响应指针，光斑和涟漪都不出现。`review-motion.mjs --motion <档位>` 测量各档的像素变化；预算只约束柔和静。

### 随机

每次打开新标签页选择一次效果与变体；主题切换、菜单和设置交互不会重抽。每个效果有独立洗牌袋，存于 `effect-variant:shuffle:v1:<effect>`，同一轮不重复，轮次交界不紧邻重复；袋子通过 Web Locks 串行化，避免多个标签页竞争；袋中已移除的变体读取时丢弃。背景类别、主题与两个入口显示开关保存于本地。旧效果 ID 在读取时迁移（如 `crt-terminal` 改为 `data-pixel-arc`），不修改收藏和其他设置。

效果按权重抽取：权重为该类别可见变体数的平方根（`effectWeights`），变体多的类别出现得稍多，但不会把 3 种变体的类别挤掉。`hiddenVariants` 保存“不再显示”的变体（键为 `effect/variant`），这些变体从洗牌袋和新一轮中剔除；某类别的变体全部隐藏时该类别退出抽取，整个随机池都被隐藏时忽略隐藏列表。`pinnedVariant` 固定一个变体，每次打开都显示它，不抽取、不消耗洗牌袋。页面的效果在偏好加载后锁定，改动隐藏列表或取消固定都不会让当前页面换背景；取消固定时当前画面保留，下次打开恢复随机。读取时丢弃已退役变体的键。

指针仅更新目标坐标，公共渲染循环平滑跟随。移入控件、窗口失焦或隐藏后目标归位；Pixel Field 的指针光斑约 0.6 秒淡入、2 秒淡出，点击涟漪按时间自然衰减。触屏支持 Pixel Field 点击涟漪，不跟随触摸移动。释放渲染器时移除全部输入监听。

## 材质与加载

居中导航、常用书签条与左下角设置按钮使用自研圆角法线、折射截面和方向高光，小面积表面使用 SVG 单次位移。位移图和高光图最长边 1024、缓存上限 8，不逐帧生成图像或捕获 DOM。平铺布局下底栏宽度随收藏数变化；`LiquidGlassPanel` 用 ResizeObserver 等尺寸稳定 150 ms 后才按新尺寸生成贴图，期间拉伸旧贴图，贴图按尺寸缓存。详见 `liquid-glass-research.md`。

设置与 dnd-kit 独立为懒加载分块，首次打开才加载。加载时可取消；分块不可用时可关闭提示或刷新恢复。书签菜单（含 Base UI Menu）也是独立分块：`Dock.tsx` 在空闲时（最迟 4 秒）通过 `import('./BookmarkMenu')` 预取，指针移入或聚焦底栏时立即加载。书签菜单每次显示 80 项，书签树每个展开分支每批显示 40 项，防止大量书签产生无界首屏 DOM。首次引导卡片（`src/features/onboarding/`）同样不进首屏：`App.tsx` 只在数据就绪且 `onboarding` 为 true 时通过 `import()` 加载，书签栏候选的计算也在该分块内。`check-build.mjs` 约束首屏 JS（入口及其静态导入的分块）小于 265 KB，并检查设置、书签菜单、首次引导和导航页仍使用动态导入。

## 权限与生产包

只申请 `bookmarks`、`storage`、`favicon`。无 host permissions、内容脚本、生产后台进程、远程 JS 或远程字体。书签网址仅在点击链接时导航。图标使用当前扩展的 `_favicon` URL，读取 Chrome 本地缓存；不调用第三方图标服务。请求允许 Chrome 在本地按站点回退，但不保证未访问路径命中。缺图时使用 Chrome 默认图标，加载失败时显示首字母。

开发网页才允许加载示例适配器。生产包缺少 Chrome 扩展环境时显示错误。设计稿和 QA 截图不参与扩展构建。

## 官方资料

- [WXT 新标签入口](https://wxt.dev/guide/essentials/entrypoints.html)
- [Chrome bookmarks](https://developer.chrome.com/docs/extensions/reference/api/bookmarks)
- [Chrome storage](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Chrome favicon](https://developer.chrome.com/docs/extensions/how-to/ui/favicons)
- [Paper Shaders](https://github.com/paper-design/shaders)
- [ShaderGradient](https://github.com/ruucm/shadergradient)
- [ThreeUI](https://github.com/MengTo/threeui)

`bookmark-tree.ts` 从原始 Chrome 树生成候选目录，过滤非 HTTP/HTTPS 链接并保留匹配项的完整祖先路径。折叠的子目录不挂载内容，搜索用 deferred value 更新。`showFavorites`、`showBookmarks` 默认均为 true，独立存储；入口隐藏不改变收藏或 Chrome 书签。
