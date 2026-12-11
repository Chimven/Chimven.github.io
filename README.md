# Chimven 的博客

Claude 风格 + Apple 液态玻璃，零 npm 依赖的静态站点：源码手写在 `src/`，一条 `node tools/build.mjs` 生成根目录的发布产物，推上 GitHub Pages 即可。

一个仓库就是一整个站点：三个页面模板 + 一份数据文件 + 一个样式 + 一个脚本。看源码时读这一份 README 就够了。

---

## 关于

<!-- 以下是站点「关于页」的正文，数据源为 posts.json 的 site.about；关于页右上角「关于」按钮可看到同样的渲染效果 -->

这个博客从零手写，不依赖任何框架，也不依赖 npm 包：源码在 src/，构建链在 tools/，根目录是构建产物。架构的目标很明确——**内容优先、加载尽量少、动效尽量只走合成层**。下面按目录结构、构建、性能、渲染、视觉、交互的顺序完整交代。

## 目录结构

src/                  手写源（只编辑这里）
├── index.html      列表页
├── post.html       文章页（?slug=xxx）
├── about.html      关于页
├── 404.html        404 页
├── posts.json      站点信息 + 全部文章
└── assets/
    ├── style.css   样式（液态玻璃）
    ├── app.js      渲染 + 手写 Markdown
    └── fonts/      原版全量 woff2
tools/               构建链（Node + Python，零 npm 依赖）
├── build.mjs       一键构建：子集字体、哈希命名、压缩、数据内联
├── subset_fonts.py 按实际码位子集化字体
└── image_assets.py 头像压缩 + favicon 生成

## 架构

三层分工：**src/ 手写**（HTML + CSS + 一个 JS，没有构建期框架）→ **tools/ 构建**（字体子集化、哈希命名、压缩、数据内联，Node + Python，零 npm 依赖）→ **根目录产物**（GitHub Pages 只服务这里）。编辑只发生在 src/，根目录任何文件都不手改。

## 构建

node tools/build.mjs：重新发布根目录。字体按站点实际用到的字符子集化（Anthropic Serif 161→128KB、思源宋体 1.6MB→308KB），全部资源改哈希文件名，压缩 CSS/HTML，文章数据内联进各页，字体 preload。每页渲染阻塞体积从 618KB 的 CSS 减到 32KB。发文章就是改 src/posts.json，再跑一次构建。

## 性能设计

- **加载**：文章数据构建时内联进各页 <script id="posts-data">，省掉每站一次 JSON 往返；资源按内容哈希命名，回访只走缓存；favicon 用 base64 内嵌，不产生额外请求。
- **渲染**：没有框架、没有虚拟 DOM，app.js 直接渲染。Markdown 渲染器自己写，支持标题、粗斜体、行内代码、代码块、引用、有序/无序列表、分割线、链接、图片——够用就好，不为通用性付体积。
- **动效**：所有动画只动 transform / opacity（不触发 reflow / repaint），关键动画挂 will-change 交给合成层；滚动与尺寸读取用 requestAnimationFrame 节流，布局测量读 offsetLeft/offsetTop 而不是 getBoundingClientRect，避免读到过渡中间态造成抖动。
- **降级**：系统开启「减少动态效果」（prefers-reduced-motion）时，液态玻璃高光、首页两态折叠、遮罩淡入等动画全部退化为直接切换。
- **实测**（Chrome CDP，8x CPU 节流）：文章页滚动 146 帧均值 16.7ms、p95 18.3ms、漏帧 0；全站长任务 0。热缓存 FCP：首页 108ms / 文章页 220ms / 关于页 152ms。

## 内容与数据

源数据都在 src/posts.json：站点信息和文章数组。每篇文章是 { slug, title, date, tags, excerpt, content }，正文用 Markdown 写。文章自动按日期倒序、算阅读时长、生成上一篇/下一篇；置顶篇由图钉标记排在前面。

## 渲染

src/assets/app.js 负责渲染与交互：读数据（构建产物走页内嵌 JSON，直接打开 src/ 时回退 fetch posts.json，带三次重试）、渲染页面、处理滚动与主题、注入右上角悬浮按钮。

## 视觉

- **字体**：英文用 Claude 官方的 Anthropic Sans / Serif；中文用思源宋体。原版全量在 tools/fonts/，构建时按实际码位子集化，配 unicode-range 按需加载，并在各页 <head> 里 preload。
- **液态玻璃**：backdrop-filter 模糊与饱和、半透明渐变、边缘内高光、两团背景光晕、一条缓慢流动的高光带。设置面板与文章页顶栏都吃这套磨砂。
- **文章页顶栏**：向下滚动后，标题与日期从正文位置飞入顶部，落在一条底部渐隐的磨砂条上；磨砂带比普通卡片更不透，正文不会透进按钮行。
- **主题**：手动切换与跟随系统，颜色全走 CSS 变量。
- **图标**：头像裁成超椭圆（squircle）favicon，构建时生成量化 PNG 后 base64 内联在各页 <title> 后，不产生额外请求。

## 交互

- **首页两态折叠**：封面 ↔ 文章列表，两层共享同一个标题——纵向往上收（.5s 慢）再横向压缩（.2s 快），总行程 .7s，回程反向；正文同步淡入淡出，问候语随系统语言切换。全程只动 transform。
- 左上角三横打开文章抽屉；右上角齿轮打开设置面板（主题三态 + 正文字号三态），面板有短 / 长两态高度；右上角叹号进 / 出关于页，页内会在「小房子 / 关于」之间切换图标。
- 文章页页脚：分享胶囊一键复制当前链接，左侧圆钮可下载这篇文章的 Markdown 原文。
- 全部偏好写进 localStorage，刷新即恢复。

## 已知问题

- **分享胶囊在个别桌面浏览器上不显示**：多为第三方扩展（广告拦截 / 内容屏蔽类，如 AdGuard）注入了按域名匹配的样式，把文章页底部这枚胶囊的左侧裁掉（手机与其他电脑均正常）。本地预览正常、发布到线上后不显示，也是同一个原因——过滤规则只按域名生效。此时打开 edge://extensions，对该站点「暂停 / 关闭」这类扩展后刷新页面；或直接开一个 InPrivate 窗口（默认不加载扩展）打开本页，即可恢复。

## 部署

静态站，托管在 GitHub Pages。日常流程：改 src/posts.json → node tools/build.mjs → 提交 src 和构建出的根目录产物 → git push。全部源码 MIT 许可，欢迎查看与复用。

---

## 本地预览、部署与许可

### 本地预览

不要直接双击 html 打开：CORS 会让 fetch(posts.json) 失败，页面空白。用任意静态服务器：

```bash
cd blog
python -m http.server 8000
# 打开 http://127.0.0.1:8000
```

没有构建步骤、没有依赖安装，改完刷新即生效。注意三点：

1. 改了 CSS / JS 记得把 HTML 里的 ?v= 版本号抬一位，否则浏览器拿旧缓存。
2. 文章页码仅在底部裁掉一屏：posts.json 一对 '{ ... }' 的首尾括号在同一行（WCAG / eslint 友好写法），缩进不影响解析。
3. 页面自身只依赖本地资源，字体为 base64 内嵌，断网也全可用。

### 部署

- 仓库根目录开 GitHub Pages（Settings → Pages → 分支 main / 根目录），无任何构建步骤。
- 部署细节另见 DEPLOY.md。

### 仓库信息

- 作者：Chimven
- GitHub：https://github.com/Chimven
- 邮箱：M.Chinven@outlook.com
- 许可：MIT License

---

## 维护备忘（README 补充，非关于页内容）

给后续改源码的人：上面关于页正文写于较早版本，以下几处已被代码迭代覆盖，以代码为准：

- **文章字段**：当前是 slug / title / date / tag / content，加可选 pinned: true（置顶图钉）。列表只显示日期、标题与一个主标签（取 tag，见 assets/app.js:279）；置顶永远排最前（assets/app.js:109），图钉图标在 assets/app.js:454。posts.json 里早期文章残留的 tags（数组）与 excerpt 已不再被使用，新文章不必再写。
- **字体**：目录树里的 assets/fonts/ 已删除，改为在 assets/style.css:19 的 @font-face 里以 base64 data URI 直接读入，unicode-range 仍需保留（正是那个变体子集化的 quota 逻辑）。
- **顶部导航白条已删除**：改为悬浮按钮组（左上集合三横 / 右上设置齿轮 / 右上关于或返回首页），注入逻辑在 assets/app.js 的 buildChrome()。
- **设置面板**：现有主题 / 正文字号 / **正文宽度**（仅电脑端，只作用文章页，localStorage 键 blog-width）/ **界面动效** 四组；正文宽度改动逻辑从 assets/app.js:116 的 WIDTH_KEY / WIDTHS / applyWidth 看起。
- **底部标签搜索胶囊的左半边被裁**：已知问题一节已重写为广告拦截器版本——AdGuard 会分享胶囊的域名从中间裁掉左半边，edge://extensions 暂停扩展或用 InPrivate 窗口可恢复。
- **实测结论**：双端适配（桌面 1440x900 / 移动 390x844）0 运行时错误。
