# Shader 与商店发布许可核对

核对日期：2026-09-21；2026-10-08 更新 Pixel Blast 替换和发布状态；2026-10-14 移除 CRT，Shader Gradient 改为原生 WebGL 移植，新增 Paper Fluted Glass；2026-10-22 新增 9 个 Paper shader（Mesh Gradient、Warp、Simplex Noise、Perlin Noise、Neuro Noise、Dot Orbit、Smoke Ring、God Rays、Water）；2026-12-29 新增 Glass Gradient、Light Gradient，移除 Perlin Noise 和 Dot Orbit。范围：Shader Tab 0.7.0 使用的 shader 框架、复制的绘制代码、现有许可证文件及 Chrome 商店相关政策。0.4.1 已在 [Chrome 网上应用店](https://chromewebstore.google.com/detail/shader-tab/behmbnoomagbbcdpmgpmabdaeajifhej)发布。本记录是许可证文本与实现核对，不是律师意见。

## 结论

按核对到的条款，当前作为完整新标签页应用使用这些效果，具有发布及商业使用的许可基础，不要求将整个扩展开源。代码许可不等于商标授权，也不能代替商店隐私披露。

| 实际使用                                                                                                                                               | 版本或来源                                                                      | 许可证     | 主要要求                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------- |
| Paper Grain Gradient / Dithering / Fluted Glass / Mesh Gradient / Warp / Simplex Noise / Neuro Noise / Smoke Ring / God Rays / Water（含包内噪声纹理） | @paper-design/shaders 0.0.81                                                    | Apache-2.0 | 随包保留 LICENSE、NOTICE 与适用署名；修改原文件时标明修改；不授予品牌商标权        |
| Paper Fluted Glass 示例照片                                                                                                                            | paper-design/shaders 仓库 `docs/public/images/image-filters/0018.webp`          | Apache-2.0 | 与 Paper 代码同一许可；随包许可与 NOTICE 一并覆盖                                  |
| ShaderGradient plane / waterPlane 着色器                                                                                                               | @shadergradient/react 着色器源码，移植到 src/effects/drivers/shader-gradient.ts | MIT        | 保留 ruucm 与 stone-skipper 的版权与完整许可文本（`licenses/shader-gradient.txt`） |
| ThreeUI Predictive Arc 系列                                                                                                                            | 存入 src/effects/vendor 的上游代码                                              | MIT        | 保留 Meng To 的版权与完整许可文本；修改后仍保留声明                                |
| GLSL noise                                                                                                                                             | 本地许可证                                                                      | MIT        | 保留各自版权与许可声明                                                             |
| Space Grotesk                                                                                                                                          | @fontsource-variable/space-grotesk 5.3.0                                        | OFL-1.1    | 可随应用分发；保留字体许可；字体本身不能单独售卖，修改字体需遵守保留字体名条件     |

当前产品提供书签导航、收藏与背景显示，不提供组件下载、代码导出或素材包。若将产品改为 shader 组件库、付费代码导出器或移植素材合集，应重新核对各上游许可。

## Pixel Blast 替换（2026-10-08）

React Bits 的 PixelBlast 使用 MIT + Commons Clause 自定义许可，禁止分发移植后的组件；本仓库公开，移植版不适合继续保留。2026-10-08 起，效果 `pixel-blast` 改为本项目原创实现，显示名为 Pixel Field：单个 WebGL 片元着色器绘制像素网格，噪声场经 8×8 Bayer 有序抖动决定每格亮灭，指针移动与点击产生扩散涟漪。实现按设计说明从零编写，未参考或改写 React Bits 源码。原移植代码（`src/effects/vendor/pixel-blast.ts` 及其适配层）、React Bits 许可声明 `public/licenses/react-bits.txt` 与仅供其使用的 postprocessing 依赖及其许可声明均已删除。效果 id 与 `square`、`circle`、`triangle`、`diamond` 变体 id 保持不变，用户偏好无需迁移。

## 当前安装包的状态

- Lucide 已替换为 `@hugeicons/react` 1.1.10 和 `@hugeicons/core-free-icons` 4.3.5，使用 MIT 免费图标。没有 Pro 图标。
- 构建从实际渲染的打包模块识别运行时依赖，生成 `licenses/dependencies.txt` 完整版权和许可文本，以及含版本与文本 SHA-256 的 `dependencies.json`。缺少许可文本时构建失败。
- 主要 shader、GLSL noise、字体的完整许可及 Paper NOTICE 随包提供。许可页从设置底部进入；来源链接用于署名导航，不替代完整许可文本。
- Gradient Ribbon（2026-12-28 新增）是本项目自写的着色器，方法来自 [Gradient styles](https://www.sujin.tech/prompts/gradients) 公开的提示词：颜色、形状、质感三项组合，OKLab 混色。该站没有代码许可声明，因此没有复制其着色器代码；来源徽标链接到该页作为致谢。
- Glass Gradient（2026-12-29 新增）是本项目自写的着色器，画面参考 Areesha Fatima 发布的系列图片 [10 glass-inspired gradients](https://x.com/areeshhaa/status/2137552043342701037)。原帖只有静态图，没有代码，也没有许可声明，因此没有使用其图片、色值或文字；来源徽标链接到原帖作为致谢。
- Light Gradient（2026-12-29 新增）是本项目自写的着色器，画面参考 Lutz 发布的 [Gradient Archive 系列图片](https://x.com/lutzvis/status/2137584176488456376)。Gradient Archive 的免费内容只限个人使用，并禁止用来做同类渐变库，因此没有使用其图片、代码、色值或文字；来源徽标链接到原帖作为致谢。
- CRT 已于 2026-10-14 移除。同日 Shader Gradient 改为移植 ShaderGradient 着色器的原生 WebGL1 实现，`@shadergradient/react`、`@react-three/fiber`、`three`、`camera-controls` 及其许可声明不再随包分发；`check-build.mjs` 断言这些包不在依赖清单中，并检查 `licenses/shader-gradient.txt` 存在。
- Fluted Glass 的示例照片是除 32 张设置缩略图外唯一随包分发的图片，`check-build.mjs` 限制其小于 80 KB。
- 当前共 16 个类别、47 种变体；旧随机队列中的已移除变体会自动丢弃。

## Chrome 商店

- JavaScript、shader、字体及图标本地打包，没有远程执行代码。
- 本地隐私政策披露书签、favicon 缓存、收藏与偏好的处理、存储、删除及支持邮件用途。联系邮箱为 `support@moonunder.app`。权限保持 bookmarks、storage、favicon。
- `docs/store-submission.md` 提供单一用途、权限说明和实际数据处理说明。商店隐私政策字段使用公开托管的 https://shadertab.moonunder.app/privacy；扩展内链接不能充当该网址。
- 0.4.1 已通过审核并在 Chrome 网上应用店发布。后续版本改动权限、数据处理或第三方代码时，需同步更新后台披露和本记录。

## 一手来源

- [Paper Apache-2.0](https://github.com/paper-design/shaders/blob/main/LICENSE) 与 [NOTICE](https://github.com/paper-design/shaders/blob/main/NOTICE)
- [ShaderGradient MIT](https://github.com/ruucm/shadergradient/blob/main/LICENSE)
- [ThreeUI MIT](https://github.com/MengTo/threeui/blob/main/LICENSE)
- [Hugeicons 免费包 MIT](https://github.com/hugeicons/hugeicons#license)
- [Chrome MV3 代码要求](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)
- [Chrome 本地处理数据的披露要求](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
- [Chrome 仿冒与知识产权政策](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)
