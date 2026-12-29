<div align="center">
  <img src="public/icon/128.png" width="80" height="80" alt="Shader Tab 图标" />
  <h1>Shader Tab</h1>
  <p><strong>打开新标签，留一点空白。</strong></p>
  <p>缓慢流动的背景，轻盈的玻璃控件，伸手就到的常用网站。</p>
  <p>
    <a href="https://shadertab.moonunder.app/">官网与实时预览</a> ·
    <a href="README.md">English</a> ·
    <a href="docs/development.md">开发指南</a> ·
    <a href="https://github.com/simonwong/shader-tab/issues">问题反馈</a>
  </p>
  <p><strong>17 类背景 · 50 种变体 · 12 种语言</strong></p>
</div>

![Shader Tab：桃色与淡紫色颗粒渐变，底部显示玻璃书签控件](docs/images/grain-gradient.png)

Shader Tab 用动态背景和本地书签导航替换 Chrome 新标签页。移动鼠标，控件轻轻浮现；停下来，画面回归安静。

## 每次打开，从容一点

- **像呼吸一样的动效。** 缓慢起伏的动画、明暗主题与轻柔的鼠标交互。
- **每次都有一点新意。** 自选参与随机的背景类别，各类变体每轮不重复；当前标签页保持原来的画面。
- **书签就在手边。** 按 Chrome 文件夹浏览、搜索书签，最多 10 个常用书签可平铺在底栏或收在星标里，拖动调整顺序。图标读取 Chrome 已有缓存。
- **自己决定显示什么。** 收藏和系统书签入口可独立隐藏，支持书签排序与控件隐藏延迟设置。
- **按需使用资源。** 渲染器按需加载，标签页隐藏后停绘，10 秒后释放 GPU 上下文；系统减少动态效果时使用静态背景。
- **十二种界面语言。** 简体中文、繁體中文、English、日本語、한국어、Français、Deutsch、Español、Português (Brasil)、Русский、Polski、Türkçe，支持跟随浏览器或手动选择。

## 换一种心情

<table>
  <tr>
    <td align="center"><img src="docs/images/pixel-blast.png" alt="Pixel Field 淡紫色像素背景" /></td>
  </tr>
  <tr>
    <td align="center">Pixel Field</td>
  </tr>
</table>

| 背景            | 画面特点                           | 使用框架          |
| --------------- | ---------------------------------- | ----------------- |
| Grain Gradient  | 柔和色彩与细腻颗粒                 | Paper Shaders     |
| Shader Gradient | 缓慢起伏的低饱和色彩褶皱           | ShaderGradient    |
| Dithering       | 网点渐变与复古纹理                 | Paper Shaders     |
| Fluted Glass    | 棱纹玻璃在花卉照片上缓慢滑动       | Paper Shaders     |
| Pixel Field     | 缓慢胀缩的抖动像素网格             | 原创 WebGL shader |
| Predictive Arc  | 弧线、粒子、丝带与场景变体         | ThreeUI           |
| Mesh Gradient   | 色块缓慢漂移、彼此交融             | Paper Shaders     |
| Warp            | 缓慢弯折的大理石、丝绸与格纹       | Paper Shaders     |
| Simplex Noise   | 像等高线地图的分层色阶             | Paper Shaders     |
| Perlin Noise    | 柔和的双色雾气缓缓飘过             | Paper Shaders     |
| Neuro Noise     | 细细发光的丝网                     | Paper Shaders     |
| Dot Orbit       | 小圆点各自绕着原位转动             | Paper Shaders     |
| Smoke Ring      | 一圈烟雾框住页面，中间留空         | Paper Shaders     |
| God Rays        | 从上方缓缓照下的柔和光束           | Paper Shaders     |
| Water           | 泳池底部晃动的水光                 | Paper Shaders     |
| Gradient Ribbon | 颗粒、丝线、烟雾或金属质感的宽色带 | 原创 WebGL shader |
| Glass Gradient  | 四种花纹玻璃后面缓慢流动的渐变     | 原创 WebGL shader |

以上为实际扩展截图。前往[官网体验动态背景](https://shadertab.moonunder.app/#effects)，或查看[完整变体清单](docs/effect-variants.md)。

## 安装与使用

[**从 Chrome 网上应用店安装**](https://chromewebstore.google.com/detail/shader-tab/behmbnoomagbbcdpmgpmabdaeajifhej)

安装后打开新标签页，移动鼠标显示控件：左下角是设置，底部中央是收藏与书签目录，右下角可访问当前背景的参考来源。

| 快捷键           | 功能           |
| ---------------- | -------------- |
| `Tab`            | 唤醒并浏览控件 |
| `Escape`         | 关闭当前弹层   |
| `⌘ ,` / `Ctrl ,` | 打开设置       |

## 数据留在浏览器里

扩展无需账户，不含广告和分析统计。Chrome 原始书签只读，收藏与偏好使用 `chrome.storage.local` 保存；扩展不跨设备同步，也不上传书签数据。

| 权限        | 用途                           |
| ----------- | ------------------------------ |
| `bookmarks` | 读取书签树，监听变化并同步展示 |
| `storage`   | 本地保存收藏、偏好和随机队列   |
| `favicon`   | 读取当前展示书签的缓存图标     |

无网站访问权限、内容脚本或远程执行代码。脚本、shader 和字体均随扩展打包。

**卸载会清除扩展自身的收藏和设置，但不会删除 Chrome 书签。** 更新已解压的开发版本时，保留同一路径、覆盖文件后刷新扩展，不要先卸载。

[隐私政策](https://shadertab.moonunder.app/privacy) · [第三方许可](https://shadertab.moonunder.app/licenses)

## 本地开发

需要 **Node.js 22.12+** 和 **pnpm 10**。

```sh
git clone https://github.com/simonwong/shader-tab.git
cd shader-tab
pnpm install
pnpm dev
```

生产构建与检查：

```sh
pnpm check
pnpm zip
```

在 `chrome://extensions` 开启开发者模式，选择「加载已解压的扩展程序」，加载 `.output/chrome-mv3`。ZIP 生成在 `.output/`。

基于 **WXT、React、TypeScript、Base UI 和 Hugeicons**。调试扩展、部署官网及验证命令见[开发指南](docs/development.md)。

## 项目文档

| 文档                                | 内容                           |
| ----------------------------------- | ------------------------------ |
| [开发指南](docs/development.md)     | 本地环境、构建产物、官网与验证 |
| [架构](docs/architecture.md)        | 数据边界、存储与渲染生命周期   |
| [背景实现](docs/shaders.md)         | Shader 接入与来源              |
| [变体清单](docs/effect-variants.md) | 50 种变体与随机规则            |
| [性能记录](docs/performance.md)     | 渲染预算与实测结果             |

## 致谢

背景使用 [Paper Shaders](https://github.com/paper-design/shaders)、[ShaderGradient](https://shadergradient.co/) 和 [ThreeUI](https://github.com/MengTo/threeui)；图标使用 [Hugeicons](https://github.com/hugeicons/hugeicons)，字体使用 Space Grotesk。

问题与建议请[提交 Issue](https://github.com/simonwong/shader-tab/issues)。私人支持联系 [support@moonunder.app](mailto:support@moonunder.app)。

## 许可

Shader Tab 自身的代码以 [MIT License](LICENSE) 发布，© 2026 Simon Wong。

第三方代码和素材保留各自许可，MIT License 不覆盖本仓库的全部文件。改编的 Shader 代码见[许可核对](docs/shader-license-review.md)；随扩展分发的许可声明见 [`public/licenses.html`](public/licenses.html) 和 [`public/licenses/`](public/licenses/)。
