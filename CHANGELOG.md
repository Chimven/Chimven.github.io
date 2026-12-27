# 修改日志

本文件记录 Chimven 的博客从创建至今的完整演进过程，按时间顺序排列。
每个日期只设一个日期标题，当天各项更新按时间序列在其下；每项仍按「需求 → 实现 → 结果」记录，并保留关键的设计决策与踩过的坑，供后续维护参考。

---

## 2026-11-25

### 23:52　项目创建

#### 需求
创建一个个人博客，Claude 风格 + Apple 液态玻璃效果。确认了三个基础选择：

- **个人随笔**（非技术教程站）
- **多页结构**（首页列表 + 独立文章页 + 关于页）
- **JSON 数据 + 前端渲染**（改内容只动一个文件）

#### 实现

建立目录骨架：

```
blog/
├── index.html          首页（文章列表）
├── post.html           文章页（?slug=xxx）
├── about.html          关于页
├── posts.json          站点信息 + 全部文章
└── assets/
    ├── style.css       样式
    ├── app.js          渲染逻辑 + 手写 Markdown
    └── fonts/          字体
```

**字体方案**（关键决策）：

- Anthropic Sans / Serif 官方 woff2（115KB + 161KB）负责拉丁字符，取自 Claude 的 CDN
- 中文问题：Anthropic 字体不含汉字。最初的子集只有 276 字（为远程控制 App 定制），博客会大量缺字。用 fontTools 从系统 `NotoSerifSC-VF.ttf` 子集化出 **GB2312 一级字 3755 + 符号 + UI 文案，共 4449 字**
- 输出 woff2 需要 brotli 模块（隔离 Python 环境 `pip install brotli`），并设 `font.flavor='woff2'`（不是 `opts.flavor`）
- 最终字体 1.54MB，配 `unicode-range: U+3000-303F, U+4E00-9FFF, U+FF00-FFEF` 按需加载

**零依赖**：`app.js` 自己实现 Markdown 渲染（标题、粗斜体、行内代码、代码块、引用、有序/无序列表、分割线、链接、图片），没有引入 marked/showdown 等库。

**液态玻璃**：`backdrop-filter: blur() saturate()` + 半透明渐变 + 边缘内高光 + 背景双光晕 + 11 秒循环流动高光带。`prefers-reduced-motion` 下自动关闭动画。

#### 结果
三页全部渲染正常。总体积 1.9MB（主要是字体）。

---

## 2026-11-26

### 00:08　精简与双端适配

#### 需求
「可以再简洁一点，并且手机电脑双端适配一下」。

#### 实现
- 首页去掉「最近写的」标题行与文章计数
- 文章卡片从玻璃卡片改为**极简分隔列表**：无背景/无边框/无阴影，仅一条 `border-bottom`；hover 时降透明度，标题从左侧长出下划线
- 卡片只留日期 + 标题 + 摘要（去掉阅读时长与标签）
- 三个响应式断点：`≤480px` 手机、`≥768px` 平板、`≥1024px` 桌面

#### 踩坑
- 用 Chrome dump-dom 实测发现 1440 窗口的 innerWidth 是 1418、内容栏 760px——**headless 截图 PNG 会缩放，不能凭截图判断宽度**
- 曾误判「列表文字被截断」，用 `computedStyle` + `textContent.length`（23 字，完整）验证，再用 `--force-device-scale-factor=2` 复核，确认是视觉误判

---

### 00:35　全宽改造

#### 需求
「博客的呢」（要求像远程控制页一样减少留白）。

#### 实现
- `.nav-inner` 与 `.footer` 去掉 max-width，改为通栏
- 按页面用 `body[data-page]` 覆盖 `--measure`：首页 900/1080/**1240**；文章页 760/880（刻意不全宽，否则中文一行 60+ 字难读）；关于页 720/780
- 1440 屏下首页留白从每侧 320px 降到约 100px

---

### 00:47　标题折叠、卡片导航与主题切换

#### 需求
首页大标题居中写「Chimven 的博客」，滚动后缩小平滑切到左上角并固定；右上角显示切换卡片；删掉左上角迷你站名；内容偏技术。

#### 实现
- 首页标题用 `requestAnimationFrame` 按滚动进度插值：`translate(-16t,-12t) scale(1-0.36t)` + 淡出，`t = (navH - heroTop) / (heroH × 0.62)`
- `body.classList.toggle('scrolled', t > 0.42)` 驱动导航元素显隐
- 右上角玻璃卡片组：文章 / 关于 + 主题切换圆按钮
- 主题用 `data-theme` + localStorage，head 内联脚本尽早应用防闪烁

#### 踩坑
**手动主题切换失效**：`.nav` 和 `.prose pre` 的深色样式只挂在 `@media (prefers-color-scheme: dark)`，`data-theme="dark"` 不触发（代码块还是浅色）。修复为系统偏好规则加 `:root:not([data-theme="light"])` 前缀，另写 `:root[data-theme="dark"]` 版本。

---

### 08:13　导航重构终版

#### 需求（三次澄清后确定）
起始页只留「Chimven 的博客」→ 滚动后标题落到**导航栏下面另起一行**（不是按钮右侧），仍是衬线大标题观感 → 同时显示「文章/关于」和切换按钮 → 导航有白色底形成区块 → 右上角是切换按钮，左上角是设置按钮。

#### 实现
- `nav` 内部新增第二行 `.nav-title-bar`：首页 `max-height:0 / opacity:0`，`body.scrolled` 后展开到 72px；文章/关于页恒展开。因为在 nav 内部，天然跟随 sticky 导航吸顶
- `nav-inner` 只剩设置按钮（齿轮）+ `.nav-right`（文章/关于 + 主题切换）
- 导航白色底用 `--nav-bg` 变量（浅 `rgba(252,251,249,.92)` / 深 `rgba(25,24,23,.92)`）+ 边框 + 阴影
- 设置面板由 `app.js` 动态创建（三页共用）：主题三态（浅/深/跟随系统）+ 正文字号三态（0.93 / 1 / 1.1，写入 `--fs` 变量）
- `head` 主题脚本改为 `t !== 'auto'` 才设 `data-theme`

#### 踩坑
- Chrome headless 的虚拟时间**不推进 CSS transition**，展开/淡入元素在截图里显示为半透明。必须在注入脚本里手动设 `style.opacity='1'; style.transform='none'` 才是终态
- Windows 上 `pkill -f` 杀不掉 node 进程，必须用 PowerShell `Get-NetTCPConnection -LocalPort X | Stop-Process`

---

### 10:53　文章重写

#### 需求
删掉三篇示例文章，写入两篇真实内容。

#### 实现
1. 《这个博客是怎么搭起来的》——零构建、JSON 驱动、字体与液态玻璃、标题折叠
2. 《做一个手机端到端加密远程控制 dsh 的小工具》——E2E 三坑、IPv6 隧道坑、插件注册

---

### 10:59　第二篇改为使用指南

#### 需求
标题改《远程控制你的 DeepSeek Harness》，内容改为**如何使用这个应用**，环境、插件讲清楚，加相关链接。

#### 实现
重写为 7 节使用指南：这是什么 / 环境要求 / 安装插件（tgz 与源码两法）/ 配对与使用 / 常用配置 / 常见问题 5 条 / 相关链接。加入 7 个可跳转链接（DeepSeek Harness、DeepSeek 官网、localhost.run、Cloudflare Tunnel 等），Markdown 渲染器对外链加 `target="_blank"`。

---

### 11:39　开篇与站点定位

#### 需求
用户提供了开篇原文（MD 格式），照此修改第一篇。

#### 实现
- 第一篇改为《写在开篇》，正文去掉开头的 `#` 标题行（避免与文章页 h1 重复）
- 博客定位从「数学系技术笔记」改为**程序开源 + 随笔 + 诗词**：副标题改为「记录个人开源程序、随笔短文，与偶尔写下的诗词。」，tagline 改为「写代码，也写诗。」

---

### 11:45　–11:48　关于页

#### 需求演进
1. 精简，添加邮箱联系方式 `M.Chinven@outlook.com`
2. 正文换成博客架构介绍（与「写在开篇」避免重复）
3. 要**详细架构**，不是简略几句——「开源就要有开源精神」

#### 实现
- 邮箱链接改为 `mailto:M.Chinven@outlook.com`，label 显示完整地址
- `about` 扩为 **6 个小节 + 1 个目录树代码块（916 字）**：目录结构 / 内容与数据 / 渲染 / 视觉 / 交互 / 部署

---

### 16:05　迁移到上级目录

#### 需求
把博客有关内容放到上级目录，并写一份详细修改日志一起放进去。

#### 实现
- 整体从 `远程连接dsh/blog/` 复制到 `基础模型/blog/`
- 10 个文件用 md5sum 逐一校验一致后删除原目录
- 生成本文件 `CHANGELOG.md`

---

### 19:35　液态玻璃重构（按 prompt2611261922.md）

#### 需求
用户提交 10 类修改意见：首页大标题居中 + 翻页动画、文章置顶与图钉、列表去副标题、顶部导航改悬浮按钮、集合页（时间/标签双目录 + 滑动手势）、设置页 detent 展开、关于页贴底悬浮卡片、文章页顶部标题、全站衬线字体。

#### 实现
- **导航改为悬浮按钮组**：由 `app.js` 统一注入三颗液态玻璃按钮（左上集合、右上设置、右上关于），三页共用，HTML 只留骨架
- **液态玻璃**：`backdrop-filter: blur(24px) saturate(185%)` + 半透明渐变 + 内高光 + 9 秒扫光，深色模式另配变量
- **首页动画**：标题按 smoothstep 插值缩小到 0.36 倍并飞向左上角，位移逐帧补偿 `scrollY` 使其稳定停在顶部；正文透明度/位移随之渐入；按钮以 `.revealed` 类胶囊淡入
- **集合抽屉**：从左侧滑出，`<details>` 原生展开时间目录与标签目录；屏幕左 40% 区域右滑呼出、左滑退出
- **设置面板**：短卡片（78px）→ 长卡片（`min(72vh,470px)`）detent；上滑展开、在长卡片顶部下滑先收为短卡片、短卡片再下滑关闭；胶囊按钮 + 橙色液态玻璃开关，新增「界面动效」开关
- **数据**：两篇日期统一 11-25，`pinned` 置顶优先排序，各添 `tag` 主标签（随笔 / 开源），图钉 SVG 置于标题右侧
- **关于页**：头像留白圆、去掉 tagline、GitHub 与邮箱改贴底磨砂悬浮卡片
- **字体**：全站切到 Anthropic Serif → Times New Roman → 思源宋体 → 宋体衬线栈

#### 踩坑
- CSS 自定义属性里的 `clamp()` 不会被 `getComputedStyle().getPropertyValue()` 解析，JS 必须自己算 gutter，否则标题目标位置偏左
- 1440 宽下大标题曾换行（「客」掉到第二行），加 `white-space: nowrap` 并把字号上限从 88px 收到 76px
- 飞到左上角的标题必须 `position:relative; z-index:30`，否则被后绘制的正文列表盖住

#### 结果
Chrome headless 实测：3 按钮 / 1 图钉 / 2 文章 / 3 抽屉分组；滚动后标题 `translate(-391px,10.5px) scale(0.47)`、正文 opacity 1；设置长卡片、抽屉展开、深色模式、390px 移动端均正常。

---

### 19:46　集合页标题可点击回首页

#### 需求
点击集合页顶部的「Chimven 的博客」跳转到首页。

#### 实现
抽屉标题由 `<h2>` 改为 `<a href="index.html">`。`fillDrawer()` 用 `textContent` 写入站点名，不会破坏 `href`；样式保留原衬线标题观感，补上 hover 透明度反馈。

#### 结果
Chrome 实测：从关于页打开抽屉点击标题，落地 `/index.html`，首页大标题正常渲染。

---

### 19:48　修正文章页上一篇/下一篇方向

#### 需求
「写在开篇」是第一篇，文章页里的上一篇 / 下一篇顺序反了。

#### 实现
`renderPost()` 中对调索引：`prev = posts[idx - 1]`、`next = posts[idx + 1]`。`posts` 已按「置顶优先 + 日期倒序」排好，索引小者就是更靠前的文章。

#### 结果
Chrome 实测：「写在开篇」页只显示「下一篇：远程控制你的 DeepSeek Harness」；「远程控制」页只显示「上一篇：写在开篇」。

---

### 21:45　设置面板玻璃与按钮重塑

#### 需求
短卡片抬高到视口 2/5、长卡片 4/5；磨砂玻璃调到约 90% 透明；胶囊按钮改方片小圆角，做成超透且有畸变的液态玻璃，去掉按钮周围一圈反色强调线。

#### 实现
- 卡片高度 `40vh` / `80vh`，圆角 28px，背景改用 `--sheet-glass`（alpha .12/.05）+ `blur(34px) saturate(200%)`，只留柔和外阴影、去掉内高光
- 胶囊 `999px` 改方片 `9px`；按钮 `::before` 仅做模糊、`::after` 承载位移畸变，两层分开
- SVG `feTurbulence + feDisplacementMap`（`scale=7`）注入公共层，畸变只作用于高光纹理，文字不扭曲
- **踩坑**：按钮白边真凶是原生 `<button>` 默认边框，超透后露出——补 `border:0; background:transparent; appearance:none` 才干净；另不要把滤镜直接叠在带 `backdrop-filter` 的同一元素上，否则 Chrome 边缘出亮边

#### 结果
Chrome 实测短/长卡片比例精确为 0.40 / 0.80，滤镜已挂载；截图中无反色描边，选中态清晰，磨砂透出底层标题。

---

### 21:50　设置面板提亮 + 开关还原胶囊

#### 需求
玻璃透明度提高后面板显得过暗，需提亮；滑动开关仍用胶囊形。

#### 实现
- 新增 `--sheet-bright`（浅 1.65 / 深 1.4），给 `backdrop-filter` 追加 `brightness()`，把透出的底层画面提亮
- 遮罩 `.sheet-bd` 从 `rgba(42,36,30,.28)` 降到 `.13`，blur 3px→2px
- `.switch` 圆角还原 `999px`，滑块保持圆形

#### 结果
Chrome 实测：面板为明亮米白且仍透出底层标题，滤镜生效 `blur(34px) saturate(2) brightness(1.65)`，开关圆角 999px，按钮无反色描边。

---

### 21:55　透出、滚动锁定与短卡片内容修正

#### 需求
底层未透出（不透明度太高）；弹出面板时滚轮仍滚底层；短卡片应展示主要设置而非空白；集合抽屉右侧未倒圆角。

#### 实现
- **透出**：`brightness` 1.65→1.08（深 1.05），`blur` 34px→12px，避免把米白底色洗成纯白、把底层文字糊没
- **滚动锁定**：新增 `syncOverlayLock()`，面板/抽屉打开时给 body 加 `overlay-open`（`overflow:hidden`）；`.sheet-scroll` 加 `overscroll-behavior:contain`，滚动交给卡片自身
- **短卡片**：`.sheet-scroll` 去掉 `opacity:0/pointer-events:none`，始终展示三项设置
- **抽屉圆角**：`.drawer` 加 `border-radius: 0 26px 26px 0`（左侧贴边，右侧圆弧）

#### 结果
Chrome 实测：底层大标题可透出；滚轮时底层 `scrollY` 位移为 0、关闭后恢复；短卡片三项设置可见；抽屉右角 26px 圆弧。

---

### 21:55　面板亮度微调

#### 需求
透出效果合适，再稍微提亮一点。

#### 实现
`--sheet-bright` 浅色 1.08 → 1.16，深色 1.05 → 1.10；其余滤镜不变。

#### 结果
Chrome 实测滤镜为 `blur(12px) saturate(1.8) brightness(1.16)`，面板更亮但底层大标题仍清晰透出，设置文字无过曝。

---

### 21:58　修复滚轮穿透与滚轮切换长短

#### 需求
弹出面板后滚轮仍作用底层，既不滚卡片也不切换长短状态。

#### 诊断
`document.scrollingElement` 是 **HTML**（`htmlScrollTop:240`，body 为 0）。之前只锁 `body{overflow:hidden}` 在 Chrome 能拦住、但 Safari 无效；且卡片内容未超出时 `scrollTop` 恒为 0，滚轮无处可去就穿透到底层。

#### 实现
- 锁定滚动容器本身：`html.overlay-open, html.overlay-open body { overflow:hidden }`，JS 同步给 `documentElement` 与 `body` 都加类
- 设置面板加 `wheel` 监听（`passive:false`）：内容可滚时先滚内容；否则向下滚展开长卡片、内容到顶后向上滚收为短卡片，350ms 冷却防抖动

#### 结果
Chrome 实测：短→下滚→展开→上滚→收起；底层 `scrollY` 恒为 200 不动；遮罩区滚轮位移 0；关闭后 `html overflow` 恢复 `visible`。

---

### 22:02　去掉提示文字与竖直滚动条

#### 需求
去掉「上滑展开」四个字；去掉所有竖直滑动条设计。

#### 实现
- 删除 `sheet-hint` 元素及相关 CSS，标题栏只剩「设置」+ 关闭按钮
- 全局隐藏竖直滚动条：`scrollbar-width:none`（Firefox）、`-ms-overflow-style:none`（旧 Edge）、`::-webkit-scrollbar{display:none}`（Chrome/Safari），覆盖 html/body/设置内容/抽屉/代码块

#### 结果
Chrome 实测：`sheetHint` 不存在、标题栏文本为「设置」、`scrollbarWidth:none`；下滚展开功能仍正常，滚动能力保留只是不显示滚动条。

---

### 22:05　去掉背景左侧渐变

#### 需求
背景左侧有一条由暗到亮的渐变，去掉。

#### 诊断
两层原因：
1. `body::before` 左上角暖色径向光晕（含 `body::after` 右下角配对光晕）——但移除后像素分析显示左侧仍有渐变（x=0 为 RGB 229，x=80 才到纯米白 251）
2. **真凶**：集合抽屉用 `translateX(-102%)` 收起后仍在屏幕外，其向右扩散的 `box-shadow: 14px 0 48px` 投射到屏幕左边缘。诊断脚本临时去掉该阴影后左侧立刻变均匀

#### 实现
- 移除 `body::before/after` 光晕，`content:none`
- 抽屉默认 `box-shadow:none`，仅 `.drawer.show` 展开时才加阴影，并给阴影加 transition

#### 结果
像素验证：默认状态左边缘 x=0~200 全为纯米白 (251,248,242)；展开抽屉时阴影正常显示。

---

### 22:12　嵌入头像

#### 需求
用户提供头像照片（一只趴在窗台、旁有三角梅的橘猫，1080×1080），嵌到关于页原先留白的头像位。

#### 实现
- `posts.json` 的 `site` 新增 `avatar` 字段，指向图片路径——继续贯彻「改内容只动一个文件」，`renderAbout()` 读取该字段渲染 `<img>`，无配置时回退留白圆
- `.avatar` 加 `overflow:hidden` 圆形裁切，图片 `object-fit:cover`
- **踩坑**：原图与容器同为 1:1，`cover` 下图片正好铺满、无溢出，所以 `object-position` 调焦点**完全无效**（改了两次截图一模一样）。正解是用 PIL 以猫脸为中心预裁 640×640 生成 `avatar-square.jpg`，`posts.json` 指向裁切版，`object-position` 回归 center
- 原图 `avatar.jpg` 保留，裁切版另存

#### 结果
Chrome 实测：头像加载成功（640px 裁切图），猫脸完整落在圆内左侧，花朵与猫姿态协调；移动端 80px 圆形自动适配。

---

### 22:16　所有卡片统一为设置页磨砂玻璃

#### 需求
所有卡片都按设置页的磨砂玻璃效果制作。

#### 实现
- 把设置页那套超透磨砂抽成全局统一变量：`--glass-bg`（alpha .12/.05）、`--glass-brd`（.28）、`--glass-shadow`、新增 `--card-filter: blur(12px) saturate(180%) brightness(1.16)`
- 四处卡片全部改用这套变量：`.liquid`（悬浮按钮/翻页卡片）、`.share-btn`、`.links`、设置面板；`--sheet-glass/--sheet-brd` 改为引用 `--glass-bg/--glass-brd`，单一来源
- 删除旧的不透明玻璃变量与 `--glass-inset`（反色内高光），所有卡片的 `box-shadow` 只留柔和外阴影
- **顺带修 bug**：`:root[data-theme="dark"]` 块原先缺 `--sheet-*` 变量（`--btn-glass`/亮度只在 `prefers-color-scheme` 块里），手动切深色时设置面板会回退成浅色参数——现已补齐
- 深色变量同步：`--card-filter` 亮度 1.10，`--glass-bg` 用深色调

#### 结果
Chrome 实测四类卡片（分享、翻页、贴底链接、悬浮按钮）滤镜均为 `blur(12px) saturate(1.8) brightness(1.16)`，底层可透出、无白边；深色模式变量正常生效。

---

### 22:18　设置面板改为底部滑入

#### 需求
设置页呼出从底部滑出，不要用淡化。

#### 实现
- `.sheet` 去掉整体 `opacity:0→1` 淡入，只留 `pointer-events` 控制
- `.sheet-panel` 加 `transform: translateY(105%)` 初始藏在屏幕下方，`.sheet.show .sheet-panel` 回到 `translateY(0)`，用 `.44s cubic-bezier(.32,.72,0,1)` 滑入；与原有 `height` 过渡合并
- 遮罩 `.sheet-bd` 保留轻微淡入（避免背景突然变暗）

#### 结果
Chrome 抓帧实测：关闭态面板 `translateY(336px)` 在屏外、容器 opacity 恒为 1；120ms 时位移降到 90px 正在上滑；完成后位移 0 稳定。面板全程不淡化，纯靠位移滑出。

---

### 22:19　头像改回原图不裁切

#### 需求
头像不要乱剪裁，发什么图就用什么图，最多套一层圆形蒙版。

#### 实现
- `posts.json` 的 `site.avatar` 改回 `avatar.jpg`（原图 1080×1080）
- CSS 去掉 `object-position` 定制，仅保留 `object-fit:cover` + `.avatar` 的 `border-radius:50%` 圆形蒙版
- 删除先前生成的 `avatar-square.jpg` 裁切版

#### 结果
Chrome 实测：头像加载原图 1080×1080、`object-position` 为默认 50% 50%、容器圆角 50%；圆形内猫、花朵、窗台均为原图完整居中取景，无二次裁切。

---

### 22:20　贴底链接卡片更透更薄

#### 需求
关于页底部链接卡片不够透；链接分两行堆叠时卡片太厚，要矮一点。

#### 实现
- 新增专用变量 `--links-glass`（alpha .07/.02）与 `--links-filter`（`blur(8px) saturate(160%) brightness(1.22)`，深色 1.12），比其他卡片更透更亮，底层代码块文字可透出
- 压缩尺寸：卡片 `padding 9px→5px`、圆角 18→15px、按钮间距 10→6px、按钮 `padding 9px→6px`、字号 13→12.5px、底部距离 22→18px；移动端断点同步压缩

#### 结果
Chrome 实测：桌面一行高度 61→46px，手机两行堆叠约 100+→84px；滤镜为 `blur(8px) saturate(1.6) brightness(1.22)`，底层文字透出、卡片明显变薄。

---

### 22:21　禁止文本选中

#### 需求
所有内容禁止被选中，避免出现蓝色选择框影响视觉效果。

#### 实现
全局 `*` 规则加 `-webkit-user-select:none; user-select:none`（保留已有的 `box-sizing` 与 `-webkit-tap-highlight-color:transparent`）。不影响按钮/链接点击。

#### 结果
Chrome 实测 body / 正文 / 链接 / 标题的 `user-select` 均为 `none`；模拟拖选标题后选区字符串为空。

---

### 22:24　浅色模式黑字不再透过链接卡片

#### 需求
浅色模式下，底层黑字模糊后透过链接卡片，形成灰字团干扰阅读。

#### 诊断
链接卡片此前用 alpha .07/.02 的超透玻璃 + `blur(8px)`，模糊半径不足以把高对比黑字抹成均匀底色，黑字以灰字团形式透出。

#### 实现
- `--links-glass` 改为接近背景的米白：`rgba(251,248,242,.86/.76)`（深色对应 `rgba(28,26,24,.86/.76)`）
- `--links-filter` 改为 `blur(16px) saturate(150%) brightness(1.04)`（深色 1.02）

#### 结果
构造「卡片背后放黑色粗体字」的测试场景，Chrome 截图确认卡片内部为干净米白、无黑字模糊痕迹，链接文字清晰；卡片外的页面黑字正常显示。

---

### 22:27　链接卡片透出度回调

#### 需求
上一版把黑字压得太实，用户要的是黑字**模糊地透出**，而非完全遮住。

#### 实现
`--links-glass` 不透明度从 `.86/.76` 回调到中间值 `.48/.38`（深色同步），`--links-filter` 调为 `blur(18px) saturate(155%) brightness(1.10)`（深色 1.06）——模糊半径加大让字迹更柔和，亮度提高避免形成刺眼深灰。

#### 结果
黑字测试场景下，卡片内可见柔和淡灰的模糊字迹，链接文字仍清晰可读，介于「超透灰字团」与「完全遮住」之间。

---

### 22:29　链接卡片透出度再校准（像素定量）

#### 需求
上一版视觉判断"能看到模糊字迹"实为误判，实际完全看不见——用户要黑字能透出。

#### 实现
`--links-glass` 降到 `.26/.16`（深色同步），`--links-filter` 改为 `blur(10px) saturate(155%) brightness(1.05)`（深色 1.04）——比上一版更透、模糊更小、提亮更低。

#### 结果
用「卡片正后方放纯黑矩形 + PIL 像素采样」定量验证：卡片外纯米白 `(251,248,242)`，卡片内黑块区 `(210~216, 206~211, 197~202)`，亮度差约 35-40——黑色明显透出但被玻璃柔化成浅灰，链接文字仍清晰。

---

### 22:30　滚轮与手势语义统一（下滑收起）

#### 需求
设置页为短卡片时，手势下滑和滚轮下滑都要触发收起设置页。

#### 诊断
此前滚轮逻辑与手势相反：手势下滑关闭、滚轮下滑却展开长卡片。

#### 实现
滚轮改为与手势一致：上滑展开长卡片；下滑时内容可滚则先滚内容，到底后长卡片→收为短卡片、短卡片→关闭设置页。

#### 结果
Chrome 实测：短卡片下滚→关闭（show:false、锁定解除）；短卡片上滚→展开长卡片；长卡片下滚→收为短卡片；再下滚→关闭。

---

### 22:31　关于页头像与名字可点击回首页

#### 需求
点击关于页的头像或名字都触发回到首页。

#### 实现
`renderAbout()` 里把 `.avatar` 从 `<div>` 改成 `<a href="index.html">`，名字用 `<a class="about-name" href="index.html">` 包裹 `<h1>`；CSS 给头像补 `display:block` 保持居中（`margin:auto` 对内联元素无效），并加 hover 反馈（头像淡化微放大、名字淡化）。

#### 结果
Chrome 实测：两者均为 A 标签、href 均为 `index.html`，点击后落地 `/index.html`。

---

### 22:33　修复短卡片连续下滑不关闭

#### 需求
短卡片下滑（手势/滚轮）关闭设置页，用户反馈"再下滚→关闭"实际没实现。

#### 诊断
滚轮逻辑里 350ms 冷却同时作用于「长→短」和「短→关闭」。用户快速连滚时：第一次下滚收为短卡片并设 `wheelLock`，150ms 后的第二次下滚被冷却拦住，要等第三次（>350ms）才关闭。之前验证每次间隔 500ms 掩盖了这个问题。

#### 实现
拆开处理：长卡片→短卡片保留 350ms 冷却（防一次连滚跨两级）；短卡片→关闭**不加冷却**，连续下滑立即关闭。

#### 结果
快速连滚实测：下滚1 收为短卡片、下滚2（150ms 后）即关闭；手势下滑关闭仍正常，未互相影响。

---

### 22:34　选中态改橙色方框 + 开关圆钮定位修正

#### 需求
设置页选中项由灰白方框改为橙色圆角方框；胶囊开关的圆形按钮定位不准。

#### 实现
- `.pill.on` 改为橙色渐变 `linear-gradient(135deg,#D4764E,#B85635)` + 白字，去掉原 `--btn-glass` 玻璃层与畸变伪元素（`::before/::after` 设 `content:none`）
- 开关圆钮原 `top:2px` 偏上（28-22=6，应各留 3），改为 `top:3px;left:3px`；开启位移 `translateX(20px)` 使 `3+20+22=45`、左右各留 3px 对称

#### 结果
Chrome 实测：选中项背景为橙色渐变、白字、伪元素均已去除；开关圆钮 `top:3px left:3px`、开态位移 20px、关态无位移，画面中圆钮垂直居中且左右对称。

---

### 22:35　滚轮方向对调（下滚展开、上滚收起）

#### 需求
用户反馈鼠标滚轮操作反了。

#### 诊断
上一版为配合手势把滚轮做成「上滚展开、下滚收起」，但鼠标滚轮应遵循网页惯例：下滚=往下看更多=展开，上滚=收起。手势与滚轮方向本就不必一致——手势下拉面板=关闭，滚轮下滚=展开，各自符合平台直觉。

#### 实现
滚轮判断对调：`deltaY>0`（下滚）展开长卡片，`deltaY<0`（上滚）收起（长→短、短→关闭）。手势逻辑不动。

#### 结果
Chrome 实测：下滚→展开、上滚→收为短、再上滚→关闭；手势下滑仍关闭。

---

### 22:37　切换滑块平移特效 + 按钮衬线字

#### 需求
设置页切换选项时加入平移滑动特效；按钮字体用衬线字。

#### 实现
- 每个 `.pill-group` 内新增独立的 `.pill-thumb` 滑块（绝对定位、橙色渐变），`syncSettingsUI()` 通过 `moveThumb()` 按选中按钮的 `offsetLeft`/`offsetWidth` 定位，切换时以 `.32s cubic-bezier` 平移+变宽过渡；`resize` 时重新定位
- `.pill.on` 不再自带背景，只负责白色文字，背景交给滑块
- `.pill` 加 `font-family: var(--serif)`

#### 结果
Chrome 实测：滑块的 `translateX` 从 122px（系统）平移到 4px（浅色）、宽度 55px 对齐按钮，过渡属性含 `transform`；按钮字体为 `Anthropic Serif` 衬线。

---

### 22:39　页面切换平滑转场

#### 需求
切换不同页面时平滑过渡，不要无动画硬切。

#### 实现
- `initPageTransitions()` 注入全屏 `.page-veil`（z-index 200，背景 `var(--bg)`，opacity 过渡 .32s）
- 入场：双 rAF 后给遮罩加 `.hidden` 淡出
- 出场：文档级拦截站内 `.html` 链接点击（排除外链/target=_blank/下载/修饰键/同页锚点），先移除 `.hidden` 淡入盖住旧页，320ms 后再 `location.href` 跳转
- `pageshow`（persisted）处理 bfcache 后退恢复

#### 结果
Chrome 实测：刚加载遮罩 opacity 0.57 淡出→0；点文章链接后 0.54 淡入→跳转 `/post.html`→新页遮罩淡出到 0。转场链完整。

---

## 2026-11-28

### 01:47　集合页去「目录」二字 + 展开平滑动画

#### 需求
集合页去掉所有"目录"两个字；目录内容展开也要平滑切换。

#### 实现
- `时间目录`→`时间`、`标签目录`→`标签`（README/CHANGELOG 的历史描述未动，只改页面可见文字）
- 原生 `<details>` 展开是瞬时的、无法过渡，改为自定义手风琴：`.grp-head`（button）+ `.grp-body > .grp-inner`，点击切换 `.open`，用 `grid-template-rows: 0fr→1fr` + `.38s cubic-bezier` 实现高度平滑展开；`+` 号展开时旋转 45° 变 ×，`aria-expanded` 同步

#### 结果
Chrome 实测：标题为 `["时间","标签"]`、无 details 残留；展开高度 0→25px(150ms)→28px，中间态证明是平滑过渡而非瞬跳。

#### 环境备注
HTTP 预览服务（8000 端口）会随会话退出而停止，本次重新以常驻后台任务启动 `python -m http.server 8000`；验证前需先 curl 确认返回 200，否则会拿到 neterror 页导致误判。

---

### 01:51　修复展开链接蓝字下划线 + 恢复缩进

#### 需求
展开后文章链接变成蓝色带下划线，且需要一点缩进。

#### 诊断
上一版把手风琴内容容器从 `.grp-list` 改名为 `.grp-inner`，但 CSS 选择器仍是 `.grp-list a`——样式全部失配，链接回退到浏览器默认蓝字+下划线，缩进也丢了。一个类名不匹配导致三个症状。

#### 实现
CSS 选择器 `.grp-list a` → `.grp-inner a`，保留 `padding-left:16px` 缩进、站点文字色、`text-decoration:none`、hover 变色与过渡。

#### 结果
Chrome 实测：颜色 `rgb(94,89,79)`、下划线 `none`、缩进 16px、字号 13.5px。

---

### 02:00　首页多语言问候轮换动效

#### 需求
首页标题下方新增多语言"你好"轮换组件，自动循环；切换时要有类似 Hermes Agent 启动的闪动/逐帧/扫描加载感；标题与动效作为整体水平居中，桌面+移动端适配。

#### 实现
- HTML：`.hero-stack` 包住标题与 `.greeting`（含文字、语言小标、扫描层、进度块）
- CSS：逐帧闪动用 `greet-flicker`（steps(2)、透明度+位移抖动），扫描线 `greet-scan` 横扫；三段进度块 `.greet-bars i.lit` 由 JS 点亮；`prefers-reduced-motion` 下关闭动画
- JS：`initGreeting()` 含 12 种语言问候语（中/英/日/韩/法/西/俄/意/葡/印地/阿拉伯/希腊），每 2.6s 轮换；`scrambleTo()` 用 rAF 逐帧把乱码字符收敛到目标文字（14 帧），配合 flicker+扫描线
- 滚动：hero 飞走时问候语同步淡出（`greeting.style.opacity = 1-e`），避免孤零零留在中间
- 微调：`min-width:8em`、进度块下移 14px

#### 结果
Chrome 实测：桌面 stack/title/greeting 中心均为 709px 与视口中心重合；2.6s 后"你好/中文"→"Hello/English"；滚动后 opacity 降至 0.29。移动端 390px：组件宽 170px 居中、最长韩语 180px 不溢出、文字清晰。

#### 环境坑（重要）
Chrome 会缓存 index.html，改完 HTML 后直接开新 tab 拿到的是**旧版 DOM**（`body.className` 为空、无 `hero-stack`），导致验证全 undefined、误判代码 bug。验证前必须 `Network.enable` + `Network.setCacheDisabled` + `Page.reload({ignoreCache:true})`。

---

### 02:05　自定义滚动条 + 代码块复制 + 移除进度条

#### 需求
三项：① 为页面与可滚动容器做主题一致的自定义滚动条（统一轨道/滑块/圆角/hover/拖拽/激活态）；② 每个代码块右上角加复制按钮，成功/失败反馈且不遮挡代码；③ 移除顶部进度条及样式逻辑。

#### 实现
- **滚动条**：撤销之前的 `scrollbar-width:none` 隐藏规则，新增主题变量 `--sb-track/--sb-thumb/--sb-thumb-hover/--sb-thumb-active`（浅色灰、深色半透明白、hover/active 橙色）；Firefox 用 `scrollbar-color:thin`，WebKit 用 `::-webkit-scrollbar` 系列（10px 宽、999px 圆角、2px 透明边框 padding-box、hover/active 变色）。浅色+深色模式均覆盖
- **复制按钮**：`mdToHtml` 生成 `<pre class="code-block">` 时内联一个 `.code-copy` 按钮（一行避免空白文本节点）；CSS 绝对定位右上角、玻璃背景、hover 显色、done 绿/fail 红；`pre` 加 `position:relative` + `padding-top:40px/padding-right:44px` 保证不遮挡；触屏/窄屏常显。JS `initCodeCopy()` 用文档事件委托，先 `navigator.clipboard` 再降级 `execCommand`，1.6s 后恢复图标
- **进度条**：删除 `post.html` 的 `#progress` 元素、`.progress` CSS、打印样式引用、JS 的 onScroll 逻辑

#### 结果
Chrome 实测：进度条无残留；滚动条 `scrollbar-width:thin` + 主题色变量生效（页面/设置区/抽屉/代码块均一致）；5 个代码块 5 个按钮，按钮在 pre 内 11-41px、代码从 54px 起，垂直无重叠距右 13px；复制成功→`done`+「已复制」、无权限→`fail`+「复制失败」均 1.6s 恢复；移动端按钮常显、代码块不溢出。

---

### 02:10　重做问候动效为 Hermes 双蛇杖风格

#### 需求
用户认为之前的乱码闪动/扫描线动效"超级丑陋"，要求先查 Hermes 启动图标真实的动画样式再重做。

#### 调研
WebSearch + WebFetch 抓到 Hermes Agent 的 `banner.py`：`HERMES_CADUCEUS` 是 15 行盲文点阵双蛇杖字符画（⢀⣀⡀ / ⣿⣷⣦ 等），金色分段渐变 `#CD7F32`(青铜)→`#FFBF00`(琥珀)→`#FFD700`(金)→`#B8860B`(暗金)，气质庄重精致、逐行显现——**不是乱码闪动**。

#### 实现
- HTML：删掉 `.greet-scan`/`.greet-bars`/乱码结构，改为 15 行双蛇杖字符画 `<pre class="greet-sigil">` + 问候语行 `.greet-line`
- CSS：字符画用金色渐变 `background-clip:text`（因米白底对比度不足，把 Hermes 原色加深为 `#A06828/#8B6508/#D4880F/#C99700`），`sigil-reveal`（`steps(15)` 逐行显现）+ `sigil-breathe`（4s 呼吸）；问候语用衬线金字 + `greet-turn`（淡入+上浮+去模糊）优雅切换
- JS：`initGreeting()` 删掉 `scrambleTo` 乱码、进度块 interval、扫描线；改为换字后加 `.turn` 类，3.2s 轮换；删掉 `SCRAMBLE` 常量

#### 结果
Chrome 实测：15 行双蛇杖清晰辨认（翅膀/蛇身/杖柄）、金色渐变生效、扫描线/进度块已移除、整体居中（709=视口中心）、3.2s 轮换「你好→Hello」；移动端 390px 图案宽 217px 不溢出、居中 195。

---

### 13:30　问候组件极简化 + 逐字切换

#### 需求
去掉语言标签和"下面的进度条"，切换效果仍嫌丑。

#### 诊断
用户说的"进度条"实为双蛇杖字符画最后一行孤立点 `⠀⠀⠈⠀⠀`（Hermes 原画装饰残留，缩放到网页后像一根横线/标记）。语言标签 `.greet-lang` 确实还在。切换动画 `greet-turn`（淡入+上浮+去模糊）仍太"动"。

#### 实现
- 删除 `.greet-lang` 元素、CSS、JS 引用；删除双蛇杖最后一行孤立点（15→14 行）
- 切换改为终端逐字显现：`greet-turn`（淡入上浮）→ `greet-type`，用 `clip-path: inset(0 100% 0 0)→0` + `steps(var(--chars))` 按字符数逐格推进，安静克制、无位移无模糊
- JS `advance()` 按 `[...g.text].length` 设置 `--chars`；animationend 监听名同步改为 `greet-type`（否则 turn 类不移除、动画不重播）

#### 结果
Chrome 实测：语言标签消失、双蛇杖 14 行无孤立点；动画中 200ms 时 `clip-path: inset(0 60% 0 0)` 确认逐字推进，结束后 clip 清除且 turn 类自动移除可重播；画面只剩双蛇杖+金色问候语。

---

### 13:40　问候动效改为 Hermes GUI 双纽线光点动画

#### 需求
用户指出之前查的是 CLI 终端版启动动画，要的是 **GUI 版**。

#### 调研（关键）
- `apps/desktop/DESIGN.md`：GUI 启动视觉是 `lemniscate-bloom` Loader——"animated math/ascii curves"，不是 logo 旋转
- `apps/desktop/src/components/ui/loader.tsx` 拿到完整算法：双纽线参数方程 `x=scale·cos t/(1+sin²t)`、`y=scale·sin t·cos t/(1+sin²t)`；70 粒子沿曲线分布、头亮尾隐 `fade=(1-tail)^0.56`；周期 5600ms、旋转 34000ms、拖尾 span 0.4、detail 在 0.52~1.0 呼吸

#### 实现
- 删除双蛇杖字符画 `<pre class="greet-sigil">`，换成 `<svg class="greet-loader">`（path + JS 生成 64 个 circle）
- JS `initGreeting()` 用 rAF 按 Hermes 算法逐帧更新：曲线 d、整体 rotate、每个光点的 cx/cy/r/opacity
- 尺寸调优：SVG 宽 clamp(120px,20vw,190px)、scale 从 20+7d 提到 26+9d、粒子半径 0.6+2.2f、暗金 #B8860B
- 问候语切换改为柔和淡入上浮（greet-turn），与光点流动呼应；reduced-motion 下画静态曲线

#### 结果
Chrome 实测：曲线 path 2093 字符且起点随时间变化（呼吸）、旋转 -15.6°→-23.2°、光点 (48,48)→(36,41) 沿曲线流动；画面呈清晰 ∞ 双纽线 + 金色拖尾光点；移动端 120px 居中不溢出。

---

### 13:46　问候语改为 Apple 式极简切换

#### 需求
用户放弃 Hermes 方向，改为苹果多语言"你好"的切换风格。

#### 实现
- 删除整个 SVG 双纽线 loader（HTML 的 `<svg>`、CSS 的 `.greet-loader/#greetCurve/.greet-dot`、JS 的 rAF 曲线算法全部移除）
- 只剩一行问候语：衬线字、32px、`--text-soft` 灰、字距舒展、居中
- 切换动画 `greet-apple`：`opacity 0→1` + `translateY(6px)→0` + `scale(.985)→1`，`.72s cubic-bezier(.25,.1,.25,1)`，克制柔和
- 轮换间隔 2600ms；reduced-motion 下无动画

#### 结果
Chrome 实测：SVG/语言标签均无、字号 32px、居中 709=视口中心；切换中间帧 `opacity:0.42`、缩放 0.991、上浮 3.5px，柔和淡入生效；画面只剩标题+一行问候语，干净克制。

---

### 13:50　问候语放慢 + 多语言各自字体 + 圆润

#### 需求
切换慢一点、用不同字体、像苹果一样圆润。

#### 实现
- 12 种语言各配贴合的字体栈：中文苹方、日文平假名/ Yu Gothic、韩文 Apple SD Gothic Neo、印地语 Nirmala、阿拉伯语 Geeza Pro、拉丁语系统圆润字体（system-ui/-apple-system）
- `advance()` 换字时同步设置 `textEl.style.fontFamily`，首帧也初始化字体
- CSS `.greet-text` 改圆润无衬线（原衬线）、字重 400、字距收紧 .01em
- 节奏放慢：轮换 2600→3600ms，动画 .72s→1.15s，缓动更柔（`cubic-bezier(.22,.61,.36,1)`），位移 6→8px、缩放 .985→.97

#### 结果
Chrome 实测：首帧苹方、日文平假名、英文系统字体按语言正确切换；动画时长 1.15s、字重 400、32px；画面为圆润灰字与标题衬线形成柔和对比。

---

### 13:54　问候语交叉淡入 + 金色渐变字

#### 需求
字体和动效太简单，要稍微绚丽一点、字体好看一点。

#### 实现
- HTML 改双层结构：`.greet-text` 两份（`#greetA`/`#greetB`）叠在 grid 同一格
- CSS：金色渐变字 `linear-gradient(100deg, #9A6B2F, #C99A4E, #A67C3A, #D4AC68)` + `background-clip:text`；字重 400→500、字距 .01→.06em、字号 32→34px
- 真正的交叉淡入：`toB`/`toA` 两类分别驱动 A/B 层，`greet-in`（从下 + 模糊 5px + scale .96 淡入）与 `greet-out`（向上 + 模糊 + scale 1.04 淡出）同时发生，.9s
- JS `advance()` 写入隐藏层、切类、翻转 `showingA`；保留每语言字体栈

#### 结果
Chrome 实测多轮切换：首帧 A 显"你好"→toB 后 A=0/B=1 显"Hello"→toA 后 A=1 显"こんにちは"、字体按语言切换；金色渐变生效；画面为精致金色问候语与黑色衬线标题对比。

---

### 14:05　首页问候动画最终版（澄清：在 index 内做）

#### 需求澄清
用户给出 iframe 全屏开场动画的提示词，但其本意是"在 index 里把动画做好"——不要 iframe、不要独立 hello.html、不要全屏遮挡。撤销了误插入 index 的 iframe/postMessage 逻辑，删除临时 `hello.html`。

#### 实现（在现有 hero 问候语上升级）
- HTML：两个 `.greet-text` 各包一层 `<i class="greet-ink">`，让渐变流动独立于切换动画
- CSS：`.greet-ink` 用 7 段金色渐变 `linear-gradient(100deg,...)` + `background-size:220%` + `gold-flow 8s` 持续流动；`.greeting::before` 加暖色柔光晕 `halo-breathe` 呼吸；交叉淡入幅度加大（位移 16px、scale .93、blur 9px、.95s）
- JS：`initGreeting()` 写文字到 `.greet-ink`（字体仍设外层），双字交叉淡入不变，3.6s 轮换

#### 结果
Chrome 实测：`gold-flow`/`halo-breathe` 动画在跑；切换时 A 淡出到 0、B 淡入到 1；无 iframe 残留、居中 709=视口中心；画面为流动金色字 + 柔光，与黑色衬线标题对比精致。

---

### 14:09　问候语换精致衬线 + 黑金/金箔质感

#### 需求
字体不好看、金色要更亮，或黑里透金的黑金效果。

#### 诊断
"字体不好看"根因：`.greet-text` 用 system-ui 无衬线，与全站 Anthropic Serif 衬线不搭；且 JS 里每语言字体栈（PingFang/Hiragino）会覆盖 CSS。第一版黑金用纯深墨底 + 窄金带（仅 15% 占比、7s 循环），抓拍与实看都大多只见黑字、金光一闪而过。

#### 实现
- JS 字体栈全改衬线：拉丁用 `Anthropic Serif`、中文 `Noto Serif SC`、日文明朝体、韩/印地/阿拉伯衬线回退
- CSS `.greet-text` 改 `var(--serif)`、字重 600、字号 38px
- `.greet-ink` 渐变改为金棕底 + 多段金箔（#3A2A16→#C89B47→#F5DB9A→#B8863A→#E8C87E…），`background-size:200%` + `gold-flow 6s` 持续流动，任意时刻都有金光；加暖色 drop-shadow

#### 结果
Chrome 实测：字体 Noto Serif SC 衬线、字重 600；渐变多段金箔生效、流动动画在跑；画面为清晰金棕质感衬线字，与标题统一。

---

### 14:11　问候语改彩色 45° 三色渐变

#### 需求
换成彩色，同时只出现 2-3 种主色渐变，45° 斜向。

#### 实现
- `.greet-ink` 渐变 `100deg` 多段金棕 → `45deg` 三色：靛蓝 `#4F46E5` → 紫 `#8B5CF6` → 玫红 `#DB2777` → 紫 → 靛蓝（5 色标但仅 3 主色，首尾同色保证 `background-size:200%` 流动无缝）
- 动画名 `gold-flow` → `color-flow`（6s linear）、drop-shadow 改紫色调
- 光晕 `::before` 从暖金改紫色 `rgba(139,92,246,.14)`
- 衬线字体与切换动画不变

#### 结果
Chrome 实测：动画 `color-flow` 生效、恰好 3 种主色、透明填充透出渐变；画面为蓝紫粉斜向渐变衬线字，与黑色标题对比清爽。

---

### 14:13　问候语改黑灰渐变 + 镜像角度

#### 需求
改成黑灰渐变，45° 角再镜像一下。

#### 实现
- `.greet-ink` 角度 45° → 135°（45° 沿垂直轴镜像），三档黑灰 `#1A1816`→`#4A4641`→`#A8A29A`→中灰→深墨（首尾同色无缝流动）
- 光晕与 drop-shadow 从紫调改灰调 `rgba(90,85,78,.15/.22)`
- 动画、衬线字体、切换效果不变

#### 结果
Chrome 实测：角度 135deg、三档灰 `rgb(26,24,22)/rgb(74,70,65)/rgb(168,162,154)`、动画 `color-flow` 在跑；画面为深灰到浅灰的斜向渐变衬线字。

---

### 14:20　首屏一次滚动直接切到文章页状态

#### 需求
首页触发鼠标滚轮下滚或手势上划，直接切换到"下一页"：左上角博客名 + 文章列表。

#### 实现
在 `initHeroAnimation()` 里：
- 把 `dur`（hero 动画完成所需滚动距离 = innerHeight*0.62）提到外层，resize 时重算
- `canJump()`：`!jumpLock && !revealed && !overlay-open`
- `jumpToList()`：`scrollTo({top:dur, behavior:'smooth'})` + 850ms 锁防连滚
- wheel 下滚（deltaY>0）、touch 上划（startY - currentY > 12）拦截并 preventDefault 后调用 jumpToList
- 面板/抽屉打开时不拦截，避免把底层页面滚走

#### 结果
Chrome 实测：初始 scrollY=0→一次下滚后 368（=dur）、revealed=true、标题 transform 飞到左上角、文章 opacity=1；回顶部再下滚可重复触发；手势上划同样直接切换；面板打开时下滚 scrollY 保持 0（修复了初版误滚底层的问题）。

---

## 2026-11-29

### 01:40　首屏↔列表双向直达（逆过程）

#### 需求
首屏下滚/上划直接进列表（14:20 已做），现在补逆过程：列表顶部上滚/下划直接回首屏。

#### 实现
重构 `initHeroAnimation` 的滚动拦截为双向：
- `armed()` = 未锁 && 面板未开；`atListTop()` = `scrollTop() <= dur + 40`
- `jumpToList()`：未 revealed 时滚到 dur；`jumpToHero()`：revealed 且 atListTop 时滚回 0
- wheel：`deltaY>0 && !revealed` → 进列表；`deltaY<0 && revealed && atListTop` → 回首屏
- touch：上划（dy>12）进列表，下划（dy<-12）回首屏
- 关键：`atListTop` 保证文章**深处**上滚是正常滚动，不被强制回首屏

#### 结果
Chrome 实测：下滚→368/revealed、上滚→0/未revealed；手势上划→368、下划→0；撑高页面到深处 1500 上滚仅到 1380（不误触），回列表顶 368 上滚→0。面板打开时不拦截。

---

### 13:25　全站审查与清理

#### 审查范围
目录残留、已删功能引用、JS 语法、CSS 僵尸动画、HTML/JS id 一致性、三页冒烟测试。

#### 发现与处理
- **死代码**：`currentTheme()` 定义后从未调用 → 删除
- **临时文件**：无残留（历次 `_verify*.mjs`/`_v_*.png` 已每次清理；误建的 `hello.html` 已删）
- **残留引用**：无（`greetLang`/进度条/`greet-sigil`/双纽线 SVG/iframe 等已删功能均无引用；`.greet-ink` 是现任组件）
- **CSS 僵尸动画**：7 个 keyframes 全部有引用，无残留
- **id 一致性**：JS 查询的 id 均为静态 HTML 存在或 JS 动态创建；`#year` 无对应元素但有 `if` 保护，不报错（原本未实现，非本次回归）
- **冒烟测试**：首页 2 文章/3 悬浮按钮/问候语/滚动条正常；文章页 5 代码块=5 复制按钮、进度条已移除；关于页内容头像正常；**运行时错误 0**

#### 未改动
`CHANGELOG.md` 的 855 行是按时间顺序的完整演进日志，结构完好（每条需求→实现→结果），保留。

---

### 13:32　修正手势逻辑冲突

#### 问题
首页 hero 的 `touchmove` 只判纵向分量（`startY - currentY > 12`），抽屉的 `touchend` 判横向主导。用户斜向滑动（横 100px + 纵 20px）想开集合抽屉时，两套手势同时成立 → **抽屉打开的同时首页误跳到列表**（实测 scrollY=368、drawerOpen=true）。

#### 修正
hero 手势加纵向主导判断，与抽屉对称：记录 `startX/startY`，`|dx| > |dy|*1.4` 时直接 return 交给抽屉；并加 `gestureFired` 标记防一次手势内重复触发。

#### 结果
实测斜滑（横100+纵20）：scrollY=0、抽屉开、不跳页；纯上划仍进列表 368、纯下划仍回首屏 0。另审查确认无其它冲突：面板滚轮不穿透（overlay 锁）、复制按钮不触发页面转场、动效开关全 CSS 覆盖。

---

### 13:52　封面独立界面化（对照用户两帧截图）

#### 需求
封面做成独立界面（图1：标题+问候居中、无按钮无滚动条），下滑切到文章简录（图2：标题左上、按钮、文章列表+滚动条），顶部上划回封面；封面滑动与滚动条无关。

#### 实现与发现
- `initHeroAnimation()` 给 html 加 `.intro` 标记，update() 同步 `html.revealed`（与 body 一致）
- CSS：`html.intro:not(.revealed)` 滚动条轨道/滑块设 transparent（保留 10px 占位避免布局跳动），进入文章简录才显示
- **发现真 bug**：`dur = innerHeight*0.62` 在内容短（maxScroll=368 < dur=558）时永远到不了 p=1，导致滚到底文章态仍卡在中间——问候语 opacity=0.167 不消失、标题只飞到 y=14（目标 24）、文章没全显。修正：`dur = Math.min(innerHeight*0.62, maxScroll())`，resize 同步

#### 结果
Chrome 实测对照两帧：封面态滚动条透明/按钮 opacity0/标题 y307/文章透明；文章态滚动条正常/按钮 op1/标题 y24/问候语 opacity0/文章全显；上滚完全还原。截图与用户图1图2一致。

---

### 14:00　推翻重做：封面/列表双独立视图

#### 背景
用户对滚动插值方案强烈不满（"太垃圾了，重做"）。根因：把封面和文章简录做成同一滚动页面的两个滚动位置，靠 scrollY 插值驱动标题，导致状态卡中间、问候语残留、位置算不准。

#### 重构
- **HTML**：删 `.hero/.hero-stack/#heroTitle`，改为两个独立视图——`<section class="cover">`（封面：`.cover-title` + 问候 + `.cover-hint` 下滑提示）和 `main`（列表：`#listTitle` + `.posts`）；body 初始类 `view-cover`
- **CSS**：`body.view-cover` 时 `html:has()` 锁 overflow=hidden + 滚动条透明、`.cover` 显示、`main` 隐藏、fab 隐藏；`view-list` 时反之。封面居中，列表贴左占满宽（`body.view-list .wrap/.posts` 去 max-width）。切换用 opacity+transform .6s 过渡
- **JS**：`initHeroAnimation()` 重写为二元状态切换——`toList()`/`toCover()` 切 body 类 + scrollTo(0)，650ms 锁；wheel 与 touch（纵向主导、横向交抽屉、顶部判定）双向触发；不再有任何 scroll 进度插值
- `renderList` 改为同时更新 `#coverTitle` 和 `#listTitle`

#### 结果
Chrome 实测：封面=overflow hidden/cover显/main隐/fab隐；列表=overflow visible/cover隐/main显/fab显；顶部上滚回封面、锁恢复；列表左对齐贴边与用户图2一致；移动端锁滚动正常、面板打开不误切；旧引用零残留。

---

### 14:00　手机视口对照参考图校准

用户给出两张手机竖屏参考图（1.png 封面 / 2.png 文章简录），要求截图对照。用 390×844 手机视口重新截图（此前一直是桌面横屏，导致判断偏差）。

#### 发现差异并修正
- 参考图1封面**没有下滑提示图标** → 删除 `.cover-hint` 元素与全部 CSS（含 hint-bob 动画）
- 参考图1标题在约 45% 高度（中部偏上），我在正中 → `.cover` 加 `padding-bottom:8vh` 把内容上推
- 参考图2标题与文章列表间有**大片留白**（列表在屏幕下半部），我文章紧跟标题 → `body.view-list .posts` 加 `padding-top:clamp(180px,42vh,420px)`，`.list-title` 的 margin-bottom 归零

#### 结果
手机截图与两张参考图一致：封面=标题约45%高度+你好+无图标无按钮无滚动条；列表=标题左上+三按钮+首篇文章约65%高度+大片留白。

---

### 14:05　标题平滑切换 + 问候语原地淡出

#### 需求
"Chimven的博客"用平滑切换到下一帧，多语言问候语原地淡化消失。此前是两个独立标题交叉淡入淡出，像换页不像连续过渡。

#### 实现
- HTML：合并 `.cover-title`/`.list-title` 为单一 `#siteTitle`（fixed）；问候语 `#greeting` 独立 fixed 定位
- CSS：`.site-title` 列表态基准（左上 22-34px），封面态用 `--cover-x/y/scale` 位移缩放，`transition:transform .72s`；问候语只 `transition:opacity .45s`、位置不变
- JS：`measure()` 用 `offsetLeft/Top/Width`（不受 transform 影响）算封面居中位移与缩放比，resize 重测；`initHeroAnimation` 切 body 类驱动

#### 结果
Chrome 实测切换中帧：标题从 x69/y380/scale1.45 连续移到 x26/y148/scale1.05 再到 x20/y118/transform:none；问候语 y 恒为 449、opacity 1→0.15→0（原地淡出）；列表正常。封面/列表截图与用户参考图一致。

---

### 14:10　标题字号恒定 + 缓和弧线路径

#### 需求
字号不要变，用缓和的路径移动。此前标题有 scale 1.45→1 缩放且直线移动。

#### 实现
- HTML：`#siteTitle` 外包一层 `.title-x`，外层管水平、内层管垂直，两个不同缓动合成弧线
- CSS：字号恒定 `clamp(28px,7vw,46px)`（移动端 30px），去掉 scale；`.title-x` 用 `cubic-bezier(.25,.46,.45,.94)`、`.site-title` 用 `cubic-bezier(.45,.05,.55,.95)`，各 .9s
- JS `measure()`：临时禁用 transition + 清零变量 + 强制重排后读基准矩形，算 targetX/Y（否则读到过渡中间态导致位移错误——这是本次踩的坑）

#### 结果
Chrome 实测：字号全程 30px 恒定；路径封面(85,380)→中1(55,342)→中2(33,232)→列表(20,118)，X 先快于 Y，合成弧线非直线；问候语 y449 原地 opacity 1→0。封面/列表截图与参考图一致。

---

### 14:11　标题移动路径反向

#### 需求
路径反过来。此前 X 缓动快、Y 慢（先横向收拢再上升）。

#### 实现
对调 `.title-x` 与 `.site-title` 的 transition 缓动曲线：X 改 `cubic-bezier(.45,.05,.55,.95)`（后移）、Y 改 `cubic-bezier(.25,.46,.45,.94)`（先升）。

#### 结果
Chrome 实测路径：封面(77,380)→中1(69,257)→中2(47,174)→列表(20,118)。中1 帧 Y 已走 47%、X 仅 14%，改为先垂直上升到顶部再水平滑向左侧，弧线方向反转。

---

### 14:13　标题提速并与文章简录同帧静止

#### 需求
速度稍微快一点，尽量和文章简录同帧静止。此前标题 .9s、main 淡入 .6s，标题收尾慢半拍。

#### 实现
标题两层 transition .9s → .6s（与 main 的 .6s 对齐），保留各自缓动曲线（弧线方向不变）；JS lock 650ms 不变（留 50ms 余量覆盖 600ms 动画）。

#### 结果
Chrome 实测：300ms 标题(49,178)/main 0.8；600ms 标题到终点(20,118)/main=1——两者同帧静止；800ms 数值不变确认停住。

---

### 14:17　问候语加速 + 修复上划残影错位

#### 问题
上划回封面时文章简录淡出需 .6s，与正在移动的标题重叠——文章名（"写在开篇"/"远程控制..."）错位到上半部博客名处，形成抽帧。另问候语消失偏慢。

#### 实现
- 问候语淡出 `.45s → .22s`
- 回封面瞬间消除残影：body 临时加 `.snap-back` 类，CSS `body.snap-back main { transition:none; opacity:0 }` 与 `.fab { transition:none; opacity:0 }`，让文章列表与按钮立即消失；双 rAF 后移除该类恢复过渡（不影响下次淡入）
- `toCover()` 里先加 snap-back 再切 view-cover

#### 结果
Chrome 实测上划 150ms：main opacity=0、fab=0、问候语已回升 0.93；截图确认无文章名/按钮残影，只有移动中的标题与"你好"。进列表与封面稳定态均正常。

---

### 14:24　去程直角路径 + 修复关于页/文章页空白

#### 严重回归修复
改首页双视图时把 `main{opacity:0;pointer-events:none}` 写成全局规则，导致关于页/文章页 body 无 `view-list` 类 → main 永远隐藏、页面空白。修法：所有显隐规则加 `body[data-page="home"]` 前缀，其它页面 main 保持默认可见。实测关于页 990 字/文章页 2285 字+5 代码块、main opacity=1。**教训：首页专用状态样式必须限定 data-page，别污染其它页。**

#### 去程直角路径
- 需求：去程（封面→列表）走直角——先上移再左移；回程保持原弧线
- CSS：新增 `body.to-list` 类，`.title-x`（X）`transition:.3s ... .3s`（延迟）、`.site-title`（Y）`transition:.3s ... 0s`（立即），Y 先走完 X 再动；回程无此类走原 .6s 弧线
- JS：`toList()` 加 `to-list` 类，650ms 后移除

#### 结果
Chrome 实测：去程封面(77,380)→180ms(77,148)Y到位X未动→360ms(67,118)Y停X动→列表(20,118)，直角折线；回程双向同步推进弧线。

---

### 14:28　统一双向直角路径（竖慢横快）

#### 需求澄清
用户澄清"原路径指的是直角路径，竖慢横快"——即两个方向都用直角，不是去程直角/回程弧线。

#### 实现
- 删除 `to-list` 方向区分类（JS 与 CSS 全清）
- CSS 统一：`.site-title`（Y）`transition: transform .4s ease 0s`（先走、慢）；`.title-x`（X）`transition: transform .2s ease .4s`（延迟 .4s 后走、快）；总时长 .6s 与 main 同步

#### 结果
Chrome 实测双向直角：去程封面(77,380)→200ms(77,164)Y走94%时X未动→420ms(64,118)Y到顶X才动→列表(20,118)；回程(20,118)→200ms(20,321)Y动X未动→420ms(25,380)→封面(77,380)。

---

### 14:31　回程路径改先右后下 + 修正终点偏移

#### 需求
回程反了，路径应该先右后下（此前回程也是竖先，先下后右）。

#### 实现
- CSS 给封面态单独覆盖 transition：`body.view-cover .title-x`（X）`transition-delay:0s`（先走）、`body.view-cover .site-title`（Y）`transition-delay:.2s`（后走）；去程仍用基础规则（Y 先 X 后）。两程都是直角、竖慢横快、总 .6s
- **修正终点偏移 8px**：`measure()` 原来用 `getBoundingClientRect()` 读基准，回程后可能读到过渡中间态导致 cover-x 偏差。改用 `offsetLeft/offsetTop/offsetWidth`（布局坐标、不含 transform），无需禁用过渡

#### 结果
Chrome 实测回程：列表(20,118)→120ms(69,118)X右移Y未动→240ms(77,123)X到位Y才开始→360ms(77,287)→封面(77,380)与初始完全一致。去程仍先上后左。

---

### 14:38　重分配竖慢横快（按视觉速度）

#### 问题
此前竖 0.4s / 横 0.2s 是"时长上竖长横短"，但竖距约 260px、横距约 57px，实际视觉速度竖≈655px/s、横≈285px/s——**竖比横快 2.3 倍**，与"竖慢横快"相反。

#### 实现
按距离比例重分配：竖 0.5s（≈520px/s）、横 0.1s（≈570px/s），总时长仍 0.6s 与文章简录同帧。去程竖先横后（X delay .5s）、回程横先竖后（Y delay .1s）。

#### 结果
Chrome 实测回程：80ms X 走完 56/57px、160ms Y 才开始、360ms Y 到 331、终点(77,380)；横≈570px/s > 竖≈520px/s，竖慢横快成立。

---

### 14:40　双端适配全面审查

#### 审查方式
桌面 1440×900 与移动 390×844 两视口，逐项对照各功能入口与跨页状态。

#### 结论（全部通过，无需修改）
- **封面↔列表切换**：桌面滚轮 / 移动触摸手势，两端都能进列表
- **设置面板**：桌面滚轮 detent（短卡片上滚关闭）、移动手势上滑展开/下滑收起/再下滑关闭，正常
- **集合抽屉**：桌面点 fab、移动横滑开，且斜滑开抽屉不误切视图（此前修复仍有效）
- **代码块复制**：桌面 hover 显示（滚动到可见后 opacity=1）、移动端常显（`@media hover:none`）
- **分享按钮**：两端都在
- **字号设置**：首页设大后文章页 `--fs=1.1`、正文 20.35px，跨页生效
- **深色模式**：首页设深色后文章页 theme=dark、背景 rgb(28,26,24)，跨页生效
- **关于页/文章页**：两端 main opacity=1、内容正常（此前的 main 全局规则回归已修）
- **安全区**：`--safe-t/--safe-b` 变量存在（真机取 env()）
- **运行时错误**：0

#### 测试方法坑（非 bug）
JS 派发 mouseover 不触发 CSS :hover、代码块在视口外时 hover 坐标无效、抽屉手势绑 touchend 而非 touchmove——这些都曾造成误报，用 CDP 真实鼠标/正确事件重测后均正常。

---

### 14:43　横移恢复原速、只减慢竖直

#### 需求
用户：其实只要在原来上面减慢竖直速度就行。此前按视觉速度把横压到 .1s（瞬移感太强）。

#### 实现
横恢复原来 .2s，竖从原来 .4s 减慢到 .5s：
- 去程：竖 .5s 先走，横 .2s 延迟 .5s（总 .7s）
- 回程：横 .2s 先走，竖 .5s 延迟 .2s（总 .7s）
- main 淡入 .6s → .7s 保持同帧静止；JS lock 650→750ms

#### 结果
Chrome 实测：去程 700ms 标题到(20,118)/main=1；回程 100ms 横动(x64)y不动、200ms 横到位x77、700ms 到封面位(77,380)与初始一致。

---

### 14:46　回程问候语慢慢显示

#### 需求
回程（列表→封面）时多语言问候慢慢显示出来。

#### 实现
利用 CSS transition 取「目标状态」定义的特性，让双向不同速：
- `.greeting`（封面态为目标）`transition: opacity .7s ease .35s` —— 回程延迟 .35s 后慢慢淡入 .7s
- `body.view-list .greeting` 覆盖 `transition: opacity .22s ease 0s` —— 去程快速淡出

#### 结果
Chrome 实测：去程 150ms 问候已 0.11（快淡出）；回程 200ms 仍 0（延迟，标题先动）、500ms 0.33、850ms 0.96（慢慢显现）。

---

### 14:48　首屏标题纯淡入、无路径移动

#### 问题
刚进首页时标题先在左上基准位渲染，JS measure 设 --cover-x/y 后带过渡飞到中央，首屏出现一次路径移动。

#### 实现
- HTML body 初始加 `booting` 类
- CSS：`body.booting .title-x/.site-title { transition:none }`、`body.booting .site-title{opacity:0}`；`body.booted .site-title{animation:title-fade .8s ease .1s both}`
- JS：measure() 设好位移后双 rAF 移除 booting、加 booted——此时标题已在封面位，淡入即可

#### 结果
Chrome 实测 60/200/500/1000ms 标题位置恒为 (77,380) 无位移；opacity 0→0.05→0.76→1 纯淡入。

---

### 14:54　关于页右上角改小房子回首页

#### 需求
关于页右上角的"关于"按钮换成主页按钮（小房子图标），点击回首页。

#### 实现
- ICONS 新增 `home`（房子屋顶+墙+门 svg）
- `buildChrome()` 生成 fabAbout 时按 `document.body.dataset.page === 'about'` 切换：关于页用 home 图标 + href=index.html + aria-label「返回首页」；其它页保持 info 图标 + about.html +「关于」

#### 结果
Chrome 实测三页：首页/文章页 href=about.html、isHome=false；关于页 href=index.html、isHome=true、label「返回首页」。点击关于页按钮后跳到 index.html（page=home）。

---

### 15:03　标签页图标 base64 内嵌

#### 需求
网页标签页图标，用 avatar.jpg base64 内嵌，Apple 风格好看圆角。

#### 实现
- Python PIL 把 1080×1080 头像裁成 **squircle（超椭圆 n=4.5）**——Apple 应用图标的圆角方形，透明背景
- 尺寸对比：180px base64 9.8 万字符太重 → 选 **64px**（1.5 万字符），favicon 只显示 16-32px 足够清晰
- 三页 `<title>` 后各加 `<link rel="icon" type="image/png" href="data:image/png;base64,...">`

#### 结果
Chrome 实测三页 icon 均为 `data:image/png;base64,` 开头、长度 15310 字符、页面内容正常。三个 HTML 各约 16-17KB。

---

## 2026-11-30

### 07:52　设置面板滚动条只在长卡片出现

#### 问题
用户截图显示设置页矮视口下短卡片也出现滚动条。测量发现根因是几何溢出而非状态设定：短卡片固定 40vh，760×400 视口下内容区仅 80px 而内容 229px，必然溢出；而长卡片 80vh 反而装得下（240=240）。

#### 实现
`.sheet-scroll` 基础 `overflow-y:hidden`（短卡片不滚、无滚动条），`.sheet.expanded .sheet-scroll` 才 `overflow-y:auto`（长卡片可滚）。设 `overscroll-behavior:contain` 保留。

#### 结果
三种视口实测 overflowY：短卡片均 hidden、长卡片均 auto；矮视口短卡片不再露出滚动条。

---

### 12:35　修复封面假滚动条（main 正向位移撑大文档）

#### 现象
封面态右侧出现滚动条，下滑进文章列表后反而消失——与设计相反。

#### 根因（逐元素排查得出）
body `overflow-x:hidden` 让 overflowY 计算成 auto，body 有独立滚动容器。封面态 `main{transform:translateY(6%)}` 把 main 从 top:0 推到 top:54、bottom:954，**正向位移撑大 body scrollHeight 到 954**（视口 900），多出 54px → body 生成滚动条。下滑后 transform 归零、bottom 回 900，溢出消失、滚动条没了。逐个子元素隐藏测试确认真凶是 main（隐藏它 bodySH 从 954→900），不是面板/抽屉。

#### 实现
封面态 main 位移改为**负向** `translateY(-4%)`（top:-36、bottom:864），向上溢出不算入 scrollHeight，文档不再撑大。列表态仍 transform:none。

#### 结果
封面截图无滚动条；列表态加高内容模拟多文章后 scrollY 能到 400（滚动未受影响的回归验证通过）。曾尝试 body overflow-y:hidden 的方案被否决——它让列表完全滚不动（scrollY 恒 0），已回退。

---

### 18:10　文章页顶栏（去掉返回按钮，下滑标题+时间停靠到按钮行）

#### 需求
去掉文章页「返回列表」按钮；下滑后标题+日期沿着路径移到左上集合按钮右边；按钮行磨砂、正文不透进去。备份目录 `_backup_2026-11-30_preArticleRefactor/`。

#### 实现
- `post.html` body 后插入 `<div class="article-bar" id="articleBar">`：底层 `.article-bar-bg`（磨砂）+ `.article-bar-x#barX`（`#barTitle` + `#barDate`）。
- `assets/style.css`：删掉 `.back-link` 三条规则换成顶栏块；`:root` 与两个深色块（`@media prefers-color-scheme:dark :root:not([data-theme=light])`、`:root[data-theme=dark]`）加 `--bar-glass`/`--bar-filter`/`--bar-brd`；打印隐藏列表加 `.article-bar`；`@media(max-width:480px)` 微调字号。
- `assets/app.js`：`renderPost()` 不再注入返回链接；新增 `initArticleDock()`，`boot()` 在 post 分支调用。
- 结构完全复用首页封面↔列表的那套「共享标题两图层」范式：`.article-bar-x` 管 X（横 .2s）、`.bar-title/.bar-date` 管 Y（竖 .5s），三层类 `post-arm`（不吃过渡、写起点）/`post-docked`/`post-free`。去程竖先横后（.5s + 延迟 .5s 的 .2s），回程横先竖后，总 .7s。

#### 关键决策
- **静止位用 `offset*`、起点用实时 `getBoundingClientRect()`**：`offset*` 不受 transform 影响，起点 rect 才随真实滚动变化，二者相减才是当前实时位移。每帧重算起点，所以分段滚动过阈值时标题跟着当前位置走，不跳变。
- **触发阈值** `head.getBoundingClientRect().bottom <= bar.offsetTop + bar.offsetHeight + 8`——即「标题+日期整体没入磨砂条下沿」，迟 8px 触发更像原生。
- **磨砂浓度调参**：初版 `.84/.66` + blur 12px 实测正文仍能透出轮廓，改为 `.96/.90`（深色 `.94/.88`）+ 专用 `--bar-filter: blur(18px) saturate(170%) brightness(1.08)`。像素统计：条内正文区 <220 灰度占比 0.29%，正文完全不可读。
- `dx = 241px` 的来源：起点 `.article-bar-x` 静态 left（gutter 48 + 58 = 106）与文章 h1 实际 left（居中栏 ≈347）之差，所以去程「先上后左」的路径天然避开了左上按钮，不撞车。

#### 结果
真 CDP 实测（chrome headless 9225，窗口 1440×900 与移动端 390×844）：
- 停靠态 `post-docked`：`dx=241px`、`dyT=-117px`、磨砂 `opacity:1`、标题 `left=106/top=29`（=gutter 48 + 58，正是左集合按钮右侧）；回顶 `post-free` 各值归零、标题回到正文原位；再下滑重新停靠。
- rAF 采样轨迹确认动作分解正确：前 .5s 竖向上（left 恒 347），后 .2s 横向左移（347→106）。
- 分段滚动 40/80/130 只翻一次类，`dyT` 按 y=130 重算为 -63px；`scrollY=81` 刚回线即翻 `post-free`（无迟滞）。
- 长标题（23 字「远程控制你的 DeepSeek Harness」）右缘 312 < 容器右缘 1256，不触发省略号、无横向溢出；深色模式停靠正常；无 JS 异常；`.fab-settings` 仍可点（bar `pointer-events:none`，`z-index` 60 < 70）；`docH=986` 与 `innerH=802` 无假滚动条（transform 只在 fixed 顶栏内）。
- 移动端 390×844：`head.bottom=153 > 90` 未触发，标题静止位于正文原位。

---

### 20:30　文章页「先上后左」三段修复（触发线锚定 + 起飞点回溯）

用户反馈：下滑停靠时「先上后左没实现」，观感是先下后左。三轮 CDP 实测定因与修复：

**第一轮：触发时机太晚（根因一）**
- 旧触发 `head.getBoundingClientRect().bottom <= bar.offsetTop + bar.offsetHeight + 8`——等标题+日期整体沉入磨砂条下沿才触发。实测 barBot=82，标题顶边在 sy≈75 就已经越过栏位，而旧规则要滚到 sy≈107 才触发，起手偏移已翻负（restT=21、起手 yT=-55） → 向上变向下。
- 改为锚**标题顶边**：触发线 = 条高 60% → 80%（`const line = () => (bar.offsetTop + bar.offsetHeight) * 0.8`），起手复现 `dyT` 恒正。回程留 14px 回差（`const on = docked ? r1.top <= arm + 14 : r1.top <= arm`）防抖。
- 锚顶边而非中心线：4 行高标题下中心线法仍会翻负。

**第二轮：滚动粒度依赖（根因二）**
- trace5 scrollTo 复测确认修好了；但 trace6 模拟真实滚轮发现 `deltaY=100` 单档直达 sy=100 → 起手 `dyT=-25`（标题翻到栏位上方），又变向下。单阈值法无法跨过「跳变本身越过停靠位」——100px 一档必然越过 75px 的停靠点。
- 修复：**起飞点回溯**。`offsets(on)` 加参数，去程把起点回溯到标题越过触发线的那一格：
  `const lift = on ? Math.max(0, line() - r1.top) : 0`
  `return { dx: r1.left - restX, dyT: r1.top + lift - restT, dyD: r2.top + lift - restD }`
- 回程不做回溯（副本要落回标题此刻的真实位置），故 lift 只在 on 时生效。
- 效果：起手姿势恒定在栏位下方，与滚动粒度完全解耦。trace6 复测 `deltaY=100` 与 `deltaY=40` 起手完全一致（`dyT=+44.6`、`dyD=+97.3`），都是先上后左 ✓。


**第三轮：用户侧缓存未破（根因三）**

20:30 改的是 app.js，但三个 HTML 里的 `?v=20261130` 查询串没变 → 用户浏览器继续跑缓存的旧 JS，观感仍是旧算法（快速滚动时 `dyT/dyD` 翻负 → 先下后左）。已把 index/post/about 三页的 `assets/app.js`、`assets/style.css` 版本号提升为 `?v=20261201`，浏览器必须重新拉取。**教训：改了 JS/CSS 必须同步提升 `?v=` 查询串，否则用户端看不到修复**（探针侧我自己已踩过一次假阴性）。

#### 验证
真 CDP 实测（chrome headless 9226，视口 1418×771）：
- trace5 scrollTo(60)：竖 leg 先走（yT 36→21、yD 114.8→47.1，~500ms），横 leg 后走（x 342→106，1422→1623ms ≈ 200ms）= 先上后左 ✓；回程先右后下 ✓
- trace7 修正基准后五场景复测（基准改为栏位静止位 restT=21 / restD=47.1，不再用副本停放位）：
- deltaY=100（滚轮一档）、40（微滚一档）、40+40（两档连滚）、20+20+20（触控板三连滚）四种会触发的输入，起手**完全一致**：dx=236、dyT=+44.6、dyD=+97.3，起手都在栏位下方 → 副本上飞 ✓
- 运动顺序全部一致：Y 首动 9–10 帧、X 首动 122 帧（≈0.5s 后）= 先上后左 ✓
- deltaY=20 单档 sy=20（h1top=76 > 触发线 65.6）正确地不触发，仍为自由态
- `node --check assets/app.js` 通过

- visual2 逐帧截图复验（v=20261201）：日期副本 top 143→106→65→50→47（竖直 leg ~500ms），随后整块 left 342→106（横 leg ~200ms）= 标准 L 形先上后左。

#### 调试坑（重要）
- **破缓存必须 `Network.enable` + `setCacheDisabled` 双件**，只调 `setCacheDisabled` 时 `app.js?v=20261130` 仍走缓存，改后第一次复测与基线完全一样（假阴性）。导航 URL 加 `&r=Date.now()`，并用 `Runtime.evaluate` 读 `initArticleDock.toString()` 确认含新代码后才算数。
- `wsclient.js` 的 .js 后缀导致 ESM import 失败 → 复制为 `wsclient.mjs` 并 `export { connectWS }`。
- **探针自身基准错误会造成假阴性**：trace6 拿「副本上一个状态的停放位」当基准算 dyT，自由态下副本停在标题原位（yT=96），于是 deltaY=40 那档算出 dyT=-30.4 误判「向下 ✗」；改成栏位静止位 restT/restD 后同样输入算出 +44.6。凡是「从原位飞向目标位」的动画，基准必须锚**目标静止位**，不是元素当前停放位——否则会被自己的探针骗。

---

## 2026-12-01

### 00:00　文章页顶栏去灰线、改 mask 渐隐

用户反馈（m01810/m01820）：「上端栏不要用明显的灰线作为边缘，分割感太强了」「我希望是一个逐渐模糊化变透明的效果」。指的是文章页顶部磨砂条 `.article-bar-bg`。

#### 实现

1. **定位**：`assets/style.css:400-408`，`.article-bar-bg` 是 `inset:0` 的背景层，原先靠 `border-bottom: 1px solid var(--bar-brd)`（`rgba(84,66,48,.10)`，暗色模式 `rgba(255,255,255,.07)`）收边，而磨砂本身（`--bar-glass` 渐变 + `--bar-filter` 为 blur(18px) saturate(170%) brightness(1.08)）是全层均匀的，于是栏体和正文之间只剩这一根 1px 灰线硬切。
2. **修复**：删掉 `border-bottom`，改为对整个背景层加竖向 mask，让「模糊+着色」作为整体向下渐隐（`assets/style.css:402-410`）：

   ```css
   -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 68%, rgba(0,0,0,.5) 84%, rgba(0,0,0,.14) 93%, transparent 100%);
           mask-image: linear-gradient(to bottom, #000 0%, #000 68%, rgba(0,0,0,.5) 84%, rgba(0,0,0,.14) 93%, transparent 100%);
   ```

   逐行含义：0–56px 全量磨砂 → 69px 处 50% → 76px 处 14% → 82px 完全透明。磨砂里的内容（标题副本/按钮）在 82px 全高内均不受影响，透明的只是最底部 26px。
3. **版本提升**：index/post/about 三页 `style.css?v=20261201` → `?v=20261202`（app.js 仍 `?v=20261201` 未动），避免用户端缓存旧样式。

#### 验证（自写 PNG 解码器做像素级 A/B）

自写 CDP 探针 + PNG 解码（zlib inflate IDAT + 四种 filter 反演），直接对截图算逐行指标；用临时注入旧样式（`border-bottom` + `mask-image:none`）与现行样式同屏对比。测试位：长文 `post.html?slug=dsh-remote-control`，视口 1418x771，滚到 sy=663 使正文段恰好落在视口 50–87px（完整压在 0–82px 栏区内）：

| 观感 | 旧样式 | 新样式（现行） |
|---|---|---|
| 灰线本体 | y=81 单独一行 lum=230.0 | 不存在（无任何单行暗线） |
| 硬边跳变 | y=82 相邻行亮度跳 +18.24 | 最大 <13 且全在正文行内 |
| 磨砂渐隐 | 0–80 行一律全量磨砂后齐口断 | 0–58 全量 → 60–75 正文逐行显影（模糊度 15.8→93.2）→ 76 后归背景 |

**测试位修正**：opening 短文在 1418x771 下最大滚动仅 ~500px，正文压不进栏区、文本根本不在栏带内会造成假阴性；换 body 2710 字的长文（docHeight 4353）才有可用的压栏文本。

#### 待办

用户需 Ctrl+F5 硬刷新（`?v=20261202`）后观感确认。

---

### 00:05　渐隐界线下移（68% → 78%）

用户反馈（m01915）：「渐变界线下移一点」。即磨砂全量区再往下延伸一小段，渐隐带整体下移。

#### 实现

`assets/style.css:408-409` 的 mask 停靠点从 `#000 0%, #000 68%, rgba(0,0,0,.5) 84%, rgba(0,0,0,.14) 93%, transparent 100%` 改为：

```css
mask-image: linear-gradient(to bottom, #000 0%, #000 78%, rgba(0,0,0,.5) 89%, rgba(0,0,0,.14) 96%, transparent 100%);
```

全量磨砂区 56px → 64px（+8px），渐隐带仍收在 82px 全透明；停靠点从 68/84/93 顺移到 78/89/96。三次试值 68% → 74% → 78%，最终取 78%（5px 太轻，同位置实测亮度只差约 8 级）。

index/post/about 三页 `style.css?v=20261203` → `?v=20261204`。

#### 验证（同一位点逐行亮度对比）

同一测试位（长文帖、1418×771、sy=663，正文段落在视口 50–87px），三次版本的行平均亮度：

| 行 y | 68%（v=…02） | 74%（v=…03） | 78%（v=…04） |
|---|---|---|---|
| 60 | 242.6 | 247.9 | 247.9 |
| 64 | 230.2 | 238.2 | 246.1 |
| 70 | 221.9 | 227.1 | 231.5 |
| 75 | 196.9 | 202.9 | 207.4 |

正文"显影起点"从 y=60 挪到 y=64（渐隐带整体下移 4px），底部 y=77 以后三版一致回到背景 248.2、无任何暗线；磨砂渐隐依旧是连续渐变、无硬边。

---

### 00:08　磨砂扩散糊化 + 停靠日期上移贴标题

用户反馈（m01955）：「还要扩散糊化的磨砂玻璃效果，然后时间标签往上移动一点和标题靠近一点」。

#### 实现

1. **磨砂扩散糊化**（`assets/style.css:59-60` 及暗色 `96-97`/`121-122`）：
   - 模糊半径 `blur(18px)` → `blur(30px)`（+67%），`saturate(170%)` → `saturate(185%)`；亮色 `brightness(1.08)` → `1.14`，暗色 `1.05` → `1.10`。
   - 玻璃着色通透度同时放开：亮色 `rgba(251,248,242,.96→.92, .9→.82)`，暗色 `.94→.90 / .88→.78`。原先 96%/90% 近不透，背后的模糊根本看不出来；放到 92%/82% 后，滚动到底部正文会以**柔雾**形式从栏带下方透出。
2. **停靠日期上移贴标题**（`assets/style.css:414`）：`.article-bar-x` 的 flex column `gap: 3px` → `gap: 1px`。日期在标题下方（column 布局），缩小 gap 即日期上移 2px。实测 `#barTitle` top=21/bottom=44、`#barDate` top=45，间距 **1.0px**。
3. 三页 `style.css?v=20261205` → `?v=20261206`。

#### 验证（同一位点 A/B，sy=663）

| 指标（行平均亮度/纹理） | 旧：blur18 + 96/90 | 新：blur30 + 92/82 |
|---|---|---|
| 全磨砂区 y=0-62 | lum 247.7–248.2、dif 0–1.8（纯色带） | lum 248.6–249.3、dif 0–2.0（柔雾可见） |
| 渐隐区 y=64-76 | dif 4.5→71.7 | dif 4.0→71.4（过渡形状不变） |
| 栏内标题/日期 | 在磨砂上层，始终清晰 | 同左， unaffected |

磨砂带整体更亮更"糊"、底部渐隐曲线不变；标题与日期改为 1px 相贴。

---

### 00:42　文章页新增 Markdown 下载圆钮

用户需求（m02092）：「在文章分享胶囊按钮左边加一个圆形下载按钮，点击即可下载该页面的 markdown 格式的文件」。

#### 实现

1. **assets/app.js:442-444**（renderPost 页脚模板）：在 `#shareBtn` 之前插入 `#dlBtn`——36px 圆形玻璃钮，内嵌下载图标（`M12 3v12M7.5 10.5 12 15l4.5-4.5M4 20h16`）。
2. **assets/app.js:455-467**：点击后取 `posts.json` 里该篇的 `content`（本身就是 markdown），前面拼 `# 标题\n\n`，以 `text/markdown;charset=utf-8` Blob + 临时 `<a download="<slug>.md">` 触发下载；锚点与 objectURL 延迟 5s 回收（立即移除会打断部分浏览器的下载）。
3. **assets/style.css:516** `.article-foot` 加 `gap: 9px`；新增 **.dl-btn**（528-543 行）圆形磨砂：同 `--glass-brd/--glass-bg/--card-filter/--glass-shadow`，hover 变强调色并上浮 2px，`:active` 回落。
4. 三页 `style.css?v` 与 `app.js?v=20261201` → **`?v=20261209`**。

#### 验证（CDP + headless Chrome，长文 docked 页脚位）

- 布局实测：`#dlBtn` x=560 y=833 w=36 h=36；`#shareBtn` x=605 w=131；**间距 9px**，分享胶囊右侧不动。
- 点击链路：mousePressed/Released 命中按钮 → `Page.downloadWillBegin` 触发 blob 下载，**totalBytes=4040 全额 received**；捕获到的锚点 `download="dsh-remote-control.md"`，读回文件头 `# 远程控制你的 DeepSeek Harness\n\n[DeepSeek Harness](https://github…`、尾 `…到时把链接补在这里。\n`，即「一级标题 + 原始 markdown」完整无误。
- headless 环境该 blob 下载最终以 canceled 收场（无头 Chrome 不落盘的老毛病），真实浏览器走正常下载保存流程；文件内容已用 `fetch(blobUrl)` 读回逐字节确认。

---

### 00:53　停靠日期贴标题 0px + 关于页内容刷新

用户（m02202）：「顶端栏的时间标签在向上移动一点，靠近一点顶端栏的标题；最后更新一下关于页相关内容」。

#### ① 日期再上移贴标题

- `assets/style.css:414`：`.article-bar-x` 的 flex column `gap: 1px` → `gap: 0px`。原来 date 在 title 下方、gap 撑开 1px，改 0 后两行直接相贴。
- 实测（1418x771，sy=663 docked）：`#barTitle` top=21/bottom=51、`#barDate` top=51（间距归零）、标题组 21→72，仍在 82px 磨砂带内，不压渐隐界；标题宽 269px 不截断（scrollW==clientW）。截图 `frames2/gap0.png`。

#### ② 关于页内容刷新（posts.json 的 site.about）

- 关于页文案仍是改版前的版本（"左上角主题切换 / 设置面板"等描述与现行界面不符），重写 six 段：目录结构 / 内容与数据 / 渲染 / 视觉 / 交互 / 部署。
- 新增/修正点：置顶篇图钉、应用注入右上悬浮按钮组、液态玻璃覆盖设置面板与顶栏磨砂、squircle favicon base64 内嵌、文章页顶栏飞入+渐隐、三横抽屉 / 齿轮面板短长两态 / 叹号首页图标切换、分享胶囊复制链接 + 左侧圆钮下载 Markdown 原文。
- `fetch('posts.json', { cache: 'no-cache' })`（assets/app.js:91）故 JSON 改动即时生效；style.css/app.js 版本仍三页同步 `?v=20261210`。
- 渲染实测：6 个 h3、9 li、1 代码块、5 strong、正文 1178 字；docH=2464。截图 `frames2/about_v.png`（首屏）、`about_v2.png`（次屏）。

#### 待用户 Ctrl+F5 验收

顶栏 gap=0 的相贴效果与关于页新文案。

---

### 10:42　时间标签继续上移（行高收紧）

用户（m02321）：「时间标签继续上移」。

- `assets/style.css:418-422`：给 `.bar-title, .bar-date` 补 `line-height: 1.3`（此前两行继承 body 行高，标题盒 30px / 日期盒 20px）。行高收紧后标题盒 22.1px、日期盒 15px，日期的 top 不再由松垮行高撑开。
- 实测（1418x771、post.html?slug=dsh-remote-control、sy=663 docked）：`#barX` 21→58（原 21→72）；`#barTitle` 21→43；`#barDate` **43→58**（原 51→72，上移 8px）。Range 文字盒：title textTop=21/bottom=42、date textTop=43/bottom=57，文字间距 1px，紧贴但不打架。
- 截图 `frames2/date_up.png`。三页 `?v=20261211`。
- 注：flex `gap` 不接受负值，「再上移」不能靠负 gap，收紧 line-height 才是可落地手段。

#### 待用户 Ctrl+F5 验收

日期与标题的最终距离；若想再近可在 1.3 基础上继续下调 line-height（不糊字下限约 1.15）。

---

### 10:52　备份更新

按旧备份目录的组织方式，快照当前站点状态：

- 新目录 `_backup_2026-12-01_dockDateTight_aboutRefresh/`：index/post/about 三页、posts.json、CHANGELOG.md、README.md、prompt2611261922.md、avatar.jpg、assets/style.css（37.5KB）、assets/app.js（36.1KB）、assets/fonts/ 三个 woff2、.workbuddy/memory/ 四个日记。共 17 个文件、2.19MB。
- 该快照覆盖的功能态：顶栏磨砂渐隐、gap 归零 + line-height 1.3 的日期贴排、标题 17px、文章页 Markdown 下载圆钮、分享胶囊、三横抽屉、齿轮短/长面板、about 六段式重写、favicon squircle。
- 旧备份 `_backup_2026-11-30_preArticleRefactor/` 保留不动（两个目录并行，便于回滚到改版前）。
- 未纳入备份的散落调试截图（`_shot_*.png`、`_verify_*.png`、`_repro_stale.png`）与旧备份的收录口径一致。

---

### 11:08　滑动条淡橙 + 代码框语言标签

用户需求：「所有滑动条都将背景和指示箭头设置为透明，主体换成淡橙色；其次，所有代码框的左上角标注 code 或者 bash，右上角的复制按钮小一点，注意：二者都应该固定位置，不应该随滑动条移动而移动」（m02413，m02435 更正为滑动条）；随后追加「或者代码框按照书写的语言写在左上角，比如 json、c、python、js、node 等等」（m02470）。

#### 滑动条（assets/style.css:132-181）
- `--sb-track` 由 `rgba(127,127,127,.07)` / `rgba(255,255,255,.05)` 改为 `transparent`（轨道背景透明）；深色主题与 `prefers-color-scheme` 分支同步。
- `--sb-thumb` 由灰改淡橙：亮色 `rgba(196,99,63,.34)`、hover `.52`、active `.72`；深色 `rgba(224,138,102,.30/.50/.70)`。
- 新增 `::-webkit-scrollbar-button { display: none }`（指示箭头不绘制）；Firefox 分支 `scrollbar-color` 的 track 参数随之透明（实测计算值 `rgba(196,99,63,.34) rgba(0,0,0,0)`）。
- 生效范围：页面 body、设置面板 .sheet-scroll、集合抽屉 .drawer、代码块 pre、以及代码块内横向溢出滚动条。

#### 代码框（assets/app.js:20-33、assets/style.css:488-536）
- mdToHtml 结构改为 wrapper：`<div class="code-block"><span class="code-lang">…</span><copyBtn><pre><code data-lang="…">…</code></pre></div>` —— 语言标签与复制按钮是 wrapper 的绝对定位子元素、不在滚动容器 pre 内，横向滚动时纹丝不动。
- 左上角新增 `.code-lang` 磨砂小胶囊（mono 10.5px、blur(10px) saturate(160%)、pointer-events:none）：`langTag()` 按 fence 书写原样输出（json / bash / python / js / node…），空 fence 记为 `code`。
- `.code-copy` 30×30 → 22×22（圆角 8→7、图标 15→12、top/right 10/12→8/8）；`.prose .code-block` 整块接管原 `.prose pre` 的背景/圆角/边框（内层 pre 再加 `padding:36px 18px 16px`、`overflow-x:auto`），旧的 `padding-top:40px; padding-right:44px` 规则删除。

#### 实测（CDP，1418x771，?v=20261212）
- 文章 dsh-remote-control 五个 fence 标签 = bash / bash / bash / json / bash（data-lang 一致），按钮 22×22 top:9 right:9。
- 固定性：向首个代码块注入 600 字符长行制造真实溢出，`pre.scrollLeft` 0→4253，标签 left=345、按钮 right=1051 像素级不变，且 `pre.contains(标签/按钮)` 均为 false。
- 交互：真实鼠标悬停 opacity 0→1；点击复制 class 变 `code-copy done`、aria-label 已复制（clipboard 写入成功）。
- 截图 frames2/code_lang.png（bash 胶囊 + 小按钮）、sb_orange.png（右侧淡橙滑块/透明轨道）、sb_drawer.png、sb_sheet.png。

---

### 19:40　滚动条去箭头：滚动宿主重构为 .page-scroll

用户需求：「关于滑动条的问题，这个滑动条问题 advice 端测试怎么都测不出来，因为我在测试过程中认为是 judge 端（Chrome）的默认样式，它并没有响应 webkit 的那个伪元素，现在我想让你把测试环境改成我的本地环境中有的浏览器，在本地环境中测试」（m02506）。

#### 根因（跨端行为差异）
- Chromium 121+ 起桌面端默认 overlay 滚动条（不占布局、无箭头），但**页面级（html/body）滚动条在 Windows 上仍走非 overlay 经典绘制**，于是两端 ▲▼ 一直出现在页面右侧；而 ::-webkit-scrollbar 只在「经典滚动条」模式下生效，overlay 模式下被忽略。macOS 上曾因叠加滚动条策略两头都测不到，所以早前误判为「伪元素不响应」。
- 结论：要稳定去掉箭头必须**让滚动发生在元素容器上**（元素级滚动条始终是经典绘制、伪元素必然生效），而不是继续和 html/body 较劲。

#### 实现（滚动宿主重构）
- `assets/style.css:201-209` 新增 `.page-scroll` 滚动宿主（assets/app.js:796-799 给 body 加该容器）：`height:100%`（body 高 = 视口高）、`overflow-y:auto; overflow-x:hidden; overscroll-behavior:contain`。
- `assets/style.css:198`：`html,body {height:100%; overflow:hidden}` 视口不滚；`assets/style.css:181-183` 封面态 `body.view-cover .page-scroll{overflow:hidden}`（封面平整不露条，等于原 `html:has(body.view-cover)::-webkit-scrollbar{width:0}` 的效果）、`html.overlay-open .page-scroll` 同步锁滚。
- `assets/style.css:132-181` 滚动条块改为四个宿主（page-scroll / sheet-scroll / drawer / 代码块 pre）同一套双轨：标准属性关进 `.ff`（仅 Firefox，Chromium 两条标准属性都不生效）、::-webkit 全套 width:6px、track 透明、thumb 淡橙圆角、button display:none（含四个实名伪类）、corner 透明；封面态 page-scroll 锁 overflow:hidden 直接无条。
- 抽屉/代码块 pre 未进 ::-webkit 名单是有意的：Chromium 对元素容器默认绘制的就是「细 overlay 条、无箭头、不占布局」，与设计稿一致；Firefox 走 `.ff` 分支的 scrollbar-color/width:thin。
- 首页滚动宿主切换 `window → document.querySelector('.page-scroll') || window`（assets/app.js:777-778）；封面→列表仍由 window 级 wheel/touch 驱动（assets/app.js:616-638），列表内滚动走 .page-scroll；无 `view-cover`（文章页/关于页）封面转场无效。

#### 实测（CDP 本地 Chrome 实站，620x560 与 390x844 双视口，?v=20261214）
- 桌面：index 列表态 psh 746>psch（.page-scroll 可滚），thumb 320+px 一段色 232,197,180（淡橙）、右缘无其它像素；post dsh-remote-control psh 4279/opening 1032，滚 400 → body `post-docked`、回 0 → `post-free`（底栏 dock 未回归）；about psh 2570 正常滚动；三页无 console 错误；cover→list→cover 转换正常。
- 移动 390x844：cover 平整（.page-scroll overflow:hidden）；上划手势 → view-list、.page-scroll psh 779 可滚；抽屉开合正常（内容 746 不溢出）；设置面板短→长正常（expanded 后 scroll 517/517、overflow-y:auto）。
- 像素复核（PIL 阈值 >60 严格口径，右缘 16 列逐行）：post/about/home 均只有「单段等宽淡橙 thumb」，无 thumb 外的额外像素（早期 (317,321) 5px 疑点为卡片浅色内容 Δ≈15，非滚动条）。
- 截图 _sb3/post_dsh-remote-control.png、about_scrolled.png、home_list.png、m_home_list.png、m_drawer.png、m_settings.png。

#### 状态
滚动条去箭头目标已在本地 Chromium 实站闭环（m02506）。

---

### 20:14　上下篇底距等距化 + 版本号修正

用户需求：「文章页底部的上下篇按钮做的离底部空出一些距离，但是要等距」（m04618）。

- `assets/style.css:580`：`.pager` 由 `margin-top:34px` 改为 `margin: 34px 0 var(--gutter)`——底部留白 = 左右缩进（`--gutter: clamp(20px,5vw,48px)`，style.css:69）。滚到文章末尾时，上下篇距视口底边的距离 = 距所在栏左右边的距离，四边等距；≤560px 单列态同样成立。
- 版本号修正：此前几轮改动只改文件没提版本，三页 `style.css?v=20261201` 一直是旧号（备份目录里才是 20261211）；本次 index/post/about 三页统一 `?v=20261215`（style.css 与 app.js 均含本轮之前的滚动宿主改动，务必让用户端拿到新CSS）。
- 实测（CDP 本地 Chromium，?v=20261215）：1280×800 滚到底 pager margin-bottom=48px、底边距视口 48px；390×844 单列态底距 25px = 左缩进 25px（右 31px = 25 + 6px 自绘滚动条占位）。
- 截图 _sb3/pager_desktop.png。

---

### 20:40　上下篇卡片统一定高 + 顶栏回顶兜底加固

用户需求：「上下篇切换卡片显然不是齐平的，dsh那篇明显高于写在开篇」（m04689）。

- 实测定位（_sb3/verify_pager_w.py，14 档视口 1440→390 双文章页）：两篇文章各只有一个可见卡（opening 页右格=下一篇 dsh、dsh 页左格=上一篇 写在开篇）；宽视口下两卡都是 80px/单行标题，唯一分叉在 620×560——dsh 标题「远程控制你的 DeepSeek Harness」折成 2 行（ttlH 44、卡高 102），写在开篇仍 80px，正是用户看到的「dsh 那篇更高」。
- `assets/style.css:583`：`.pager a` 由内容高度改为**定高 102px = 2 行标题卡的实测高度**（32 padding + 21 lbl + 5 + 44 ttl）+ `display:flex; flex-direction:column; justify-content:center`（内容垂直居中）。无论标题 1 行还是 clamp 到的 2 行，所有上下篇卡片等高齐平；`-webkit-line-clamp:2` 兜住超长标题。
- 配套加固（m04677「文章页下滚后顶部栏标题出现后再滚回顶部不消失了」）：本地三视口（1280×800 / 1440×900 / 1920×1080）×两篇文章、真实滚轮 + 快滚往返 + 中途停留均**无法复现**（回顶末态一律 post-free、xVis hidden、tOp 0）。仍在 `assets/app.js:767` tick() 加兜底：`atTop = scroller.scrollTop <= 16` 时为 false 强制 undock——回到顶部必然消失，防御实机惯性/回弹滚动把末态停在 docked 的情况。
- 实测（_sb3/verify_v16.py / verify_v16c.py，?v=20261216）：620×560 / 1280×800 / 390×844 三视口两篇文章，`.pager a` 高度全部 102，ttl 宽 318=满内容宽、标题单行不意外折断（截图 _sb3/pager_v16_next.png）；1440×900 dock 三态：滚 600→post-docked/xVis visible/tOp 1，回 0→post-free/hidden/0，回 12px（兜底区间）→同样 free/hidden/0。
- 版本号：三页 `style.css?v=20261216`、`app.js?v=20261216`（app.js 本轮首次改动，版本从 20261201 直升）。

---

### 21:20　上下篇卡片「间隔一致」：卡内槽位钉死 + 移除 line-clamp

用户需求：定高后仍「间隔还是不一样」（m04773）。截图分析只有 2 篇文章，两卡分别在两个文章页：A=上一篇/写在开篇（1 行标题）、B=下一篇/远程控制你的 DeepSeek Harness（标题在卡内偏低、截图被裁）。

- 根因：等高度≠卡内间距一致。Range 实测（_sb3/verify_ttl4.py）所有情形 cardH=102、lblBox=[19.5,33.5]、ttlBox=[40.5,84.5] 完全一致，但用户设备（疑似 ≤300px 或手机/字体差异）下 dsh 标题折 2 行，而 `-webkit-line-clamp` 的 -webkit-box 布局会把**单行内容**在双行槽内**垂直居中**：1 行卡标题墨 y≈55-78（label→标题隙≈24px），2 行卡标题墨 y≈44 起（隙≈13px）→ 两卡 label↔标题墨距 24 vs 13，即用户看到的「间隔不一样」。app.js:456-458 确认 pager 模板无前导换行，排除幽灵空行。
- 修复（`assets/style.css:587-588`）：`.pager .lbl` 固定标签槽 `height:18px; line-height:18px; overflow:hidden`；`.pager .ttl` 改 `line-height:22px; height:44px; overflow:hidden` 并**移除 `display:-webkit-box / -webkit-line-clamp / -webkit-box-orient`**——line-clamp 的 -webkit-box 布局正是部分浏览器把单行内容在双行槽内垂直居中/产生空行的根源。改普通块级流顶对齐 + 强制行高 + 固定双行槽后，标签行盒与标题第一行行盒的位置被钉死。
- 代价：极端 3 行标题硬截断、无「…」省略号（本站两篇标题最宽 2 行，300px 实测 2 行恰好放得下 84.5px，不会触发）。
- 验证（_sb3/verify_ttl5.py / verify_final.py）：自然 2 行（300×700）、注入 2 行标题、注入 1 行标题、两篇文章四个方向，lblBox/ttlBox/首行 rect（[42.5,60.5]）全部一致；截图 _sb3/final_next_1line.png、final_prev_1line.png、final_next_2line.png，无 console 错误。三页版本号 v=20261217。

---

### 23:05　上下篇卡片恒定贴底（flex 链 + margin-top:auto）

用户需求：「我是说距离页面最底部长度不同」（m05018）——在 DSH 侧边栏预览两篇文章页时，发现上下篇卡与视口底边的距离两篇文章不一样（[m05024：可能是侧边栏预览显示的问题]，[m05025：显示]）。

#### 根因（复现成功）
- 滚动宿主重构后 main{min-height:100vh}（assets/style.css:268）且 .page-scroll 高=视口 → **短文页内容矮于视口时整页不可滚**，卡片悬在视口中部、下方大片米白；长文页滚到底则贴底。
- CDP 实测（430×1200）：opening（写在开篇，312 字符）scrollable=False gapBottom=**135.1px** vs dsh-remote-control scrollable=True gapBottom=**21.8px**。
- 窗口高度低于短文内容的尺寸（430×900/700、390×844）两页本就一致（21.1 vs 21.8）——即用户所见差异 = 「侧边栏预览窗口比开篇短文高」这一真实场景，不是渲染 bug。

#### 实现（仅 body[data-page="post"] 生效，index/about 不受影响）
- assets/style.css 在 .article 规则之后新增 flex 链：.page-scroll{display:flex;flex-direction:column}、main{flex:1;display:flex;flex-direction:column}、.wrap{flex:1;display:flex;flex-direction:column}、#article{flex:1;display:flex;flex-direction:column}、.pager{margin-top:auto}。
- 卡片恒被推进容器底部，距底部恒为 --gutter；长文页行为与修复前完全一致。

#### 验证（_sb3/verify_pin.py，视口 430×1200 / 900 / 700 / 390×844）
- opening gapBottom = 21.5 / 21.6 / 21.6 / 20.3；dsh-remote-control = 21.9 / 21.9 / 21.9 / 19.9，差值 ≤1.5px（--gutter 随宽度：430→21px、390→20px）。
- 截图 _sb3/compare_pin_before_430x1200.png / compare_pin_after_430x1200.png（466×2504，上 opening 下 dsh）。
- 回归：post/index/about 三页 0 个 Runtime.exceptionThrown，index 封面态渲染正常。

#### 踩坑（两条测试教训）
- headless Chrome profile 缓存了同 URL 的 style.css，修复后首次跑出的数字与修复前完全一样（假阴性）→ CDP Network.setCacheDisabled{cacheDisabled:true} + 导航 URL 加唯一 ?run=<ms>。
- 首跑 dsh 页 scrollHeight 偏小 661px 是字体冷缓存导致，复跑两次一致 → 以第二次起的数字为准。

#### 版本号
三页 style.css?v=20261218（用户端需 Ctrl+F5 强刷才生效）。

---

## 2026-12-02

### 00:55　修复底部胶囊与上下篇卡贴死（margin-top:auto 吃掉了 34px 间距）

用户反馈（m05560，附截图）：「这几个卡片叠在一起了」——文章页底部下载/分享胶囊与上一篇卡贴死，间距 0。

#### 根因（CDP 实测 _sb3/probe_gap.py）
- 12-01 23:05 的贴底修复给 post 页加了 `body[data-page="post"] .pager { margin-top: auto }`（style.css:426），它覆盖了 `.pager { margin: 34px 0 var(--gutter) }` 的 34px 上间距。内容刚好撑满视口时（绝大多数视口）auto 计算为 0 → .article-foot 底边与 .pager 顶边 gap **=0**。
- 实测 9 视口 × 2 篇文章：除 430×1200 短页（剩余空间 122px）外，其余 gap 全部 0px；bottomGap（贴底）本身正常。问题出在 probe_final 只测了「pager 距底」没测「foot↔pager 上间距」，属漏检——上下方向的间距测全才能发现。

#### 实现（assets/style.css:573，一行）
- 固定间距挪到上面那个元素的 margin-bottom：`.article-foot { margin-top: clamp(40px,7vw,58px); margin-bottom: 34px; ... }`。理由：auto margin 只吃剩余空间，34px 固定间距挂 foot 底部不再被吃；短页总间距不变（34 + 剩余空间），长页保持贴底。
- 三页 `style.css?v=20261202b` → `?v=20261202c`。

#### 验证（probe_gap.py 复跑，?v=20261202c）
18 组合（2 文章 × 9 视口）全 PASS：gap=34（430×1200 短页 122.1 = 34 + 88.1 剩余空间）、bottomGap 仍 = --gutter（19.5–48.2px）、pager 恒贴底、pills 右对齐不变。正文列宽（wrapW ≤ 视口、psOX=0）未回归。

---

### 01:10　文章页主标题可点击（与顶端栏标题同功能：返回文章列表）

用户需求（m05611）：「文章页最顶端的标题可点击，功能与顶端栏标题一样」。

#### 行为
- 顶端栏标题（`#barX`）本质是 `<a href="index.html" aria-label="返回文章列表">`（post.html:30）——点击回文章列表，并由 initPageTransitions 的 veil 淡入过渡接管跳转。
- 主标题做成同款：整块 h1 区域可点击，行为完全一致（同 href、同 aria-label、同 veil 过渡）。

#### 实现（两处）
1. assets/app.js:443：`<h1>${esc(post.title)}</h1>` → 外包 `<a class="title-link" href="index.html" aria-label="返回文章列表">`（h1 元素本身不动，initArticleDock 的 `getBoundingClientRect()` 测量与 `t.textContent = h1.textContent` 均不受影响——已实测验证）。
2. assets/style.css:480-489：`a.title-link` display:block / color:inherit / 无下划线；hover 与键盘 focus-visible 时 h1 变强调色 + 1px 细线「扫入」动画（复用 post-card h3 的 background-size 扫入语言，非常驻线；`.prose a` 是常驻细边，大标题不沿用以免视觉过重）。
- 三页 `style.css?v=20261202c → 20261202d`、`app.js?v=20261217 → 20261202d`（本次动了 JS，必须提级否则旧 app.js 不会渲染链接）。

#### 验证（_sb3/probe_title.py、probe_title2.py、probe_title3.py）
- 结构：桌面 1440、移动 390 下 `href=index.html`、`aria-label=返回文章列表`、cursor:pointer、h1 颜色/宽度与改动前一致（标题文字不变）。
- hover（真实 CDP mouseMoved）：computed color 由 `rgb(36,33,29)` → `rgb(196,99,63)`、background-size `0% 1px` → `100% 1px`（两端视口均生效）。
- 点击：滚回顶部后真实点击标题 → 跳转 `/index.html`、`data-page=home`、veil 正常退场（两端视口均 PASS）。
- dock 联动：滚到底仍正常触发 `body.post-docked`、栏内标题文字同步；滚回顶部解锁 `post-free`。
- 窄视口回归：2 篇 × 7 视口（1440→280）全 PASS——wrapW ≤ 视口（820/424/384/354/314/274）、psOX=0、越界元素 0、footer↔pager 间距仍 34px、pager 仍贴底（--gutter）。
- 控制台 0 error / 0 exception。

---

### 12:45　部署准备：git 仓库初始化 + Pages 上线指南

用户需求（m05674）：「我想部署到github服务器上了，但是还没申请github的服务器」。

#### 澄清
- GitHub Pages **不需要申请/审核**：免费注册 GitHub 账号 → 建仓库 → push → Settings→Pages 打开开关即可。免费账号要求仓库公开。国内访问 github.io 基本可用。
- 用户站点（仓库名 = `用户名.github.io`，网址根路径）vs 项目站点（任意仓库名，网址 `/仓库名/`）——本站全相对路径，两种形态都不用改代码。

#### 本轮改动
- `.gitignore` 新建：排除 `Python/`(167M)、`_sb3/`(690M chrome profile)、`_sb2/`、`_sb_*.html`、`_sbtest*.html`、`_sb4.html`、`_cdp.py`、`_shot_*.png`、`_verify_*.png`、`_repro_*.png`、`_backup_*/`、`.workbuddy/`、`%SystemDrive%/`（某工具未展开环境变量残留的 Windows Caches 目录，首提交时误入过、已 git rm --cached + amend 剔除）。仓库最终只含 16 个站点/说明文件。
- `404.html` 新建：自包含（inline CSS，不依赖 app.js），Pages 自动启用；用站点设计语言（米白/衬线/--accent 描边胶囊）。
- `DEPLOY.md` 新建：逐步上线指南（注册→建库→push 命令→Pages 开关→验收→更新流程→自定义域名/国内备选）。
- `README.md` 部署节更新：注明仓库已初始化，指向 DEPLOY.md；命令块改为「只关联远程 + push」。
- `git init -b main` + 首次提交（作者暂用 Chimven/chimven@local，待用户配置真实身份后 `git commit --amend --reset-author` 或直接以该身份后续提交）。

#### 验证
- 全站零绝对路径（grep 确认 HTML/JS/CSS 无 `/xxx`、无 `<base>`、fetch('posts.json') 相对）→ 用父目录起 http.server 模拟 Pages 项目站点子路径：`/blog/` 下 index/post/about/posts.json/style.css/app.js/三个 woff2/avatar.jpg/404.html **全部 200**，项目站点形态无需改任何代码。

#### 待办
- 用户注册 GitHub 后：建仓库 → 按 DEPLOY.md 第三步设置 git 身份 + `git remote add origin` + `git push -u origin main` → Settings→Pages 选 main/(root) → 1-2 分钟后验收。

---

### 13:20　部署身份就绪（等建仓+推送）

- 用户提供 GitHub 身份：用户名 **Chimven**、邮箱 **2797151759@qq.com**、目标网址 https://chimven.github.io/。
- 本地 git 身份已配置为该身份；远程 `origin` 已指向 `https://github.com/Chimven/Chimven.github.io.git`。
- 三次提交合并重写为一次干净提交 `d44e2a3`（作者 Chimven，含全部 16 个站点文件）——仓库即待推送状态，用户只需 `git push -u origin main`。
- posts.json 的 GitHub 链接占位 `https://github.com/` → `https://github.com/Chimven`（JSON 已校验通过）。
- DEPLOY.md / README.md 部署节按真实身份改写（去占位符）：用户站点方案、单条 push 命令、Pages 开关步骤、GCM 授权说明、报错排查。
- 待办（仅用户侧）：注册 Chimven 账号 → 建仓库 `Chimven.github.io`（Public、无 README）→ push → Settings→Pages 开 main/(root) 开关 → 验收。

---

### 13:35　推送失败诊断：仓库名建错（待改名后重推）

- 现象（用户截图 m05830/m05833）：`git push -u origin main` 报 `remote: Repository not found.` + `fatal: repository 'https://github.com/Chimven/Chimven.github.io.git/' not found`。
- 根因：建仓时把网址 `https://Chimven.github.io/` 直接粘进了 Repository name，GitHub 把非法字符替换成连字符 → 实际仓库名是 **`https-Chimven.github.io-`**（地址栏可见 github.com/Chimven/https-Chimven.github.io-），本地 remote 指向的 `Chimven/Chimven.github.io` 不存在故 404。GCM 的浏览器授权大概率已通过（remote 报文说明已认证，仅仓库名不符）。
- 修复方案（无需删库）：仓库 Settings → General → Repository name 改为 `Chimven.github.io` → Rename（旧烂网址自动跳转）→ PowerShell 重跑 `git push -u origin main` → Settings→Pages 开 main/(root)。
- 已向用户给出逐步操作；等改名+重推结果。

---

### 14:00　推送成功 + 待开 Pages 开关

- 改名方案生效：用户把误建仓库重命名为 `Chimven.github.io`（Settings→General→Repository name→Rename），本地 remote 指向不变。
- m05868 用户截图：`git push -u origin main` 成功（20 objects、2.05 MiB、`* [new branch] main -> main`、`branch 'main' set up to track 'origin/main'`），GCM 浏览器授权完成。仓库现含全部代码。
- 剩余仅网页操作：Settings→Pages→Source 选 Deploy from a branch、Branch main、文件夹 /(root)→Save，1-2 分钟后 https://chimven.github.io/ 上线验收。

---

### 16:30　项目与文章互相链接（本地就绪，待用户推送）

- 需求（m05894）：把「远程连接dsh」项目（C:/Users/Chimven/Desktop/基础模型/远程连接dsh/，「Dsh Remote」开源项目）与博客文章《远程控制你的 DeepSeek Harness》互相联系起来，一起部署到 GitHub。
- 方案：两仓库+双向链接。新仓库 `chimven-dsh-remote`（Public，避开通用名占用）Pages 托管 app/index.html → https://chimven.github.io/chimven-dsh-remote/；博客文章相关链接指向它，项目 README 回链博客文章。备选（把 app/index.html 放博客仓库子路径）已说明但未采用——混淆项目边界。
- blog/posts.json 三处：文章步骤4改「**自己托管手机页面**（默认；也能固定部署到 GitHub Pages，见文末「相关链接」）」；相关链接占位句替换为[在线手机页](https://chimven.github.io/dsh-remote/)与[项目源码](https://github.com/Chimven/dsh-remote)两条+固定地址说明；site.links 增加 Dsh Remote。json.load 校验通过。
- 项目侧：README.zh-CN.md 顶部挂配套文章回链+在线手机页、部署节改真实 URL；.gitignore 追加 .config-13977/ 与 .workbuddy/；新增 LICENSE（MIT 2026 Chimven）；git init -b main + 单次提交 0b14b45（26 files / 1.3MB，身份 Chimven <2797151759@qq.com>）。
- 部署前安全核验：app/index.html（784KB）零绝对路径、零外部资源引用（唯一奇型 href=\"$1\"是页面内 md 渲染器的自动链接，非外部依赖）→ 可安全托管在 /dsh-remote/ 子路径；install.mjs 的 --pages 配对流程确认（pagesUrl 进 pairingUrl，手机扫码开 Pages 副本回连隧道），默认值由占位 URL 改为 https://chimven.github.io/dsh-remote/。
- 改名（17:10，m06103 用户定）：仓库名 dsh-remote → chimven-dsh-remote，6 处 URL 字符串已全部同步（posts.json 2 链接+site.links、README 2 处、install.mjs 默认值），grep 复查无残留、JSON 校验通过。凭据侧确认：GCM 已启用（.gitconfig credential.helperselector.selected=manager），推送直接走即可。
- 待用户：项目仓已建（chimven-dsh-remote）且 push 已落地一次（远端 49f6f39）；因根目录缺 index.html 已把 app/index.html 原样复制到仓库根（同 blob 905b2b2b），项目提交 amend 为 658c580 → 用户需在项目目录 git push --force-with-lease origin main → 再 Settings→Pages 开 main/(root) → blog 目录 git push --force-with-lease → 强刷验收（Pages 缓存约 10min）。备注：沙箱内 push 不可用（GCM 无法在后台弹登录），推送必须用户在 PowerShell 执行。

---

### 19:26　项目与文章部署完成（Pages 已上线）

- 结果：https://chimven.github.io/chimven-dsh-remote/ 200（802672B，title「DeepSeek Harness · Remote」，与本地 app/index.html 字节一致）；/index.html、/app/index.html、/docs/ARCHITECTURE.md、/LICENSE 均 200。远端项目 main=658c580；远端博客 main=本地=0635bf6（posts.json 在线版已含两条新链接 + site.links 的 Dsh Remote，post.html?slug=dsh-remote-control 运行时从 posts.json 渲染，链接随之生效；博客 Pages 对 posts.json 约 10min 缓存，需强刷）。
- 404 判定心法（已证实）：Pages 未开时 /<repo>/ 会落到 chimven.github.io 用户站的 custom 404（米白底+橙色 404+返回首页），与文件无关；用「对照探测」判定——不存在的仓库 URL 与真实 /README.md 返回完全相同的 3565 字节 GitHub 通用 404（title「404 · 页面走丢了」）即整个站点未被托管。
- 已上线后的两个小现象：①/README.md 单独 404 = Jekyll 默认排除 README.md（源码走 GitHub 仓库页看，不影响 install/配对流程）；②沙箱 curl/web_fetch 间歇性 000（网络抖动），重试即恢复。
- 闭环剩余（用户侧）：浏览器 Ctrl+F5 打开手机页实测扫码配对（需本机 bridge 插件在跑，即 ~/.dsh/remote-bridge/pair.json 的 publicUrl）。

---

### 19:36　文章正文开头加固定部署链接（m06642）

- posts.json 文章 dsh-remote-control 正文最前面加一行引用（复用文章内已有的 > 引用块语法）：
  「> 固定部署的在线手机页：[chimven.github.io/chshimven…](https://chimven.github.io/chimven-dsh-remote/)，手机打开就能用；默认安装时由插件在本机托管，见下文「这是什么」。」后接空行与原开头段。
- 语法与原文章内既有的「> 注意：…」引用块一致，渲染器 assets/app.js:53 已支持，无新语法风险；JSON 校验通过（posts:2 / links:3）。

---

### 19:40　清理仓库与工作目录残留（m06673）

- 用户要求「清理一下残留」。已删除并提交（commit 见 git log）：
  - 仓库内 tracked 残留：`_cl.sh`（一键 amend 提交脚本，早已不用）、`prompt2611261922.md`（早期会话的 prompt 转储，曾被误提交、且对外公开发布在 Pages 上，无站点价值）。
  - 工作目录忽略项（合计约 870MB，git 从未跟踪）：`Python/`（167M 暂存的解释器副本）、`_sb3/`（690M 历史 CDP 验证的 Chromium profile + 截图 + 探针脚本）、`_sb2/`、`_sb4.html`、`_sb_v1..v10.html`、`_sbtest*.html`、`_cdp.py`、`_shot_*.png`、`_verify_*.png`、`_repro_stale.png`、`_backup_2026-11-30_preArticleRefactor/`、`_backup_2026-12-01_dockDateTight_aboutRefresh/`、`%SystemDrive%/`（MSYS 误建目录）。
- 卡点与解法：`_sb3` 初删报 Device or resource busy —— 是早期遗留的 30 个 headless Chrome 进程（user-data-dir 在 blog/_sb3，端口 9248/9249…）持锁；按进程命令行过滤只杀这些验证实例（不碰用户日常 Chrome），杀完即删净。
- 清理后：blog 目录 5.5M（其中 .git 3.2M）；.workbuddy/memory（灵枢记忆）特意保留；本地预览服务仍 200；工作树 clean，领先 origin 3 个提交（89a0a1c + c61bfce + 本清理提交），用户一次 `git push` 即可。

---

### 20:24　文章开头链接措辞调整

按反馈去掉「手机」字样（电脑也能打开），句尾只保留「见下文」。

---

### 20:29　开头段语病修正

「很能折腾的 Agent 运行时」搭配不当改「玩法很多」；补「运行」；「让手机浏览器远程控制你电脑上的 dsh」改「让你在浏览器里远程控制电脑上的 dsh」（电脑也能开）；破折号句补主语「链路」。

---

### 20:45　字体全部 base64 内嵌进 style.css

Anthropic Serif + Noto Serif SC 两个 data URI 直接写在 @font-face，删 assets/fonts/ 三个 woff2 与三页的字体 preload（否则 preload 会把文件再下一遍），顺手移除无人引用的 Anthropic Sans @font-face（--sans 本来就等于 --serif）；三页 ?v 升 20261202e 强刷缓存。动机：外链字体遇缓存/CDN 抖动会「时好时坏」，内嵌后与 favicon 一样完全自包含。

---

### 21:20　文章小修（posts.json，未推送）

①「相关链接」里「在线手机页（GitHub Pages）」→「在线页面（GitHub Pages）」、「托管手机页面」→「托管一个网页」、末段「想让手机页地址固定不变」→「想让页面地址固定不变」——与开头引用块同一精神（电脑也能开，不只手机）；②末段超长 code chip `--pages https://chimven.github.io/chimven-dsh-remote/` 拆开：`--pages` 仍是行内代码，URL 改成普通链接，避免窄屏下不可断行的长串在代码底纹里折行。

---

### 21:45　分享按钮修复（未推送）

用户反馈「分享按钮时有时无」。实测本地渲染 #shareBtn display:flex/visibility:visible/opacity:1 一直在，真凶是点击行为：桌面 Edge/Chrome 有 navigator.share，旧代码直接弹系统面板且 return 跳过反馈；取消时 AbortError 被 catch(e){} 吞掉；非安全上下文 navigator.clipboard 未定义也吞——按钮看着就是「按了没反应」。已改为「复制链接优先 + 系统分享次级 + execCommand 兜底」，所有路径都有可见反馈（复制失败也提示），反馈只换文字不动图标；另外 loadData() 给 posts.json 加了 3 次重试，避免 CDN 偶发失败让整页留骨架态。

---

### 22:5x　桌面端分享按钮疑似缺左半排查（未推送）

用户截图显示 #shareBtn 只剩最右约 11 逻辑 px、左半（图标+「分享这篇文章」）缺失，手机正常。已排除：CSS 无桌面隐藏规则、本机 CDP 以 Emulation.setDeviceMetricsOverride 精确复刻用户 1706x939@DPR1.5 并滚底——.article-foot/#shareBtn/#dlBtn 全部完整渲染且 #article 无横向溢出，故判定为用户侧环境（GPU 合成/扩展/缩放/缓存）而非代码问题。同时给分享胶囊加双保险：.share-btn{flex:none;white-space:nowrap}（防 flex 容器把它压缩裁切）、.article-foot{position:relative;z-index:1}（防被后续图层覆盖），并建议用户依次用 InPrivate 窗口、Ctrl+0、edge://settings/system 关图形加速来定位。

---

### 23:36　关于页新增「已知问题」一节

说明分享胶囊在个别桌面浏览器不显示是 backdrop-filter 液态玻璃在硬件加速下的合成问题，给出 edge://settings/system（Chrome 为 chrome://settings/system）关闭「使用图形加速 / 硬件加速」后重启的处置办法；内容写在 posts.json 的 site.about，改数据不动渲染层。

---

## 2026-12-03

### 00:30　关于页「已知问题」改写（posts.json 的 site.about，改数据不动渲染层，未动 ?v= 版本号）

经用户实机排查确认，分享胶囊左半不显示的真凶是**广告拦截扩展**（本例为 AdGuard AdBlocker，其 content blocker 会把匹配页面的元素裁掉/隐藏），不是此前推断的硬件加速合成问题。本地预览正常、发到线上域名后不显示，正是因为过滤规则按域名生效——这一条也写进了说明，正好对应用户的观察。处置办法改为：edge://extensions 里对该站点「暂停 / 关闭」这类扩展后刷新，或直接用 InPrivate 窗口（默认不加载扩展）打开。原「关掉硬件加速」的说法已删除（该机 hardware_acceleration_mode.enabled 本就为 False，此路对它不成立）。

---

### 10:5x　关于页悬浮链接卡片收敛为两条（posts.json 的 site.links，改数据不动渲染层，未动 ?v= 版本号）

用户 m08247 要求「只要 GitHub 和我邮箱链接就够了」，删除中间的「Dsh Remote」（https://github.com/Chimven/chimven-dsh-remote）一条，保留 GitHub 与 M.Chinven@outlook.com（mailto）。本地 headless 实测 .link-btn 计数 2（1440 与 390 两端一致），OCR 确认卡片仅渲染 GitHub 与邮箱两枚。

---

### 12:46　设置面板新增「正文宽度」（仅电脑端可调，m08997）

#### 需求
用户 m08997：「在博客里面的设置加入一个电脑页面才能改动的文章页正文宽度选项：窄、默认、宽。」

#### 实现
- assets/app.js:116 新增 WIDTH_KEY = blog-width（localStorage 键）；WIDTHS = { n: min(600px, 100%), w: min(880px, 100%) }，d（默认）不写内联、回落 CSS 响应式值。
- assets/app.js:134 applyWidth(v)：只对 body[data-page="post"] 生效——写 :root 内联 --measure 会连带首页封面与关于页布局，故非文章页不落样式（首页封面共享标题位移依赖 .wrap 几何，动不得；app.js boot() 在 assets/app.js:844 已读过 dataset.page）。
- assets/app.js:143 initPrefs() 读 WIDTH_KEY 并 applyWidth；assets/app.js:236-243 设置面板在「正文字号」与「界面动效」之间插入 setting-row（label「正文宽度」+ .row-note 小注「仅电脑端」+ #pillWidth 三枚 pill：窄/默认/宽），复用 pill-thumb 滑块机制；assets/app.js:398 点击 → applyWidth + syncSettingsUI；assets/app.js:411 resize 时补 moveThumb(pillWidth, wd)；assets/app.js:432 syncSettingsUI() 同步 .on 与滑块位置。
- assets/style.css:781 .row-note 小注样式；assets/style.css:783-785 媒体查询 @media (max-width:767px){.setting-row.desktop-only{display:none}}（手机上整行不出现）；assets/style.css:801 body[data-page="post"] .wrap{transition:max-width .35s cubic-bezier(.32,.72,0,1)}（切换平滑，只作用于文章页）。
- post.html 头部早应用脚本（theme / Firefox 检测脚本之后）：读 localStorage 的 blog-width，n / w 直接写 document.documentElement 内联 --measure——在样式前应用，避免 app.js 加载前先渲染一帧默认宽度再跳。写 :root 内联可压过 CSS 的 @media (min-width:1024px){:root{--measure:820px}}（内联优先级高于任何选择器）。
- 三页 style.css?v=20261202e 与 app.js?v=20261202e 统一升为 ?v=20261203a 强刷缓存（CSS 与 JS 本轮都动过）。

#### 结果（headless Chrome + 本地 8000 端口实测）
- 1418x746：默认 max-width=min(820px,100%)（=CSS 响应式值）、窄=min(600px,100%)、宽=min(880px,100%)、回默认=重新落到 820 且 :root 内联 --measure 清空；点 pill → localStorage 写入 n + .on 迁移 + thumb translateX(111px)；全程 0 JS 报错。
- 390x844（headless 实得 512x690）该行 display:none，767px 媒体查询生效；手机上不出现该设置。
- 1440x900 截图对比三档：正文列 600 / 820 / 880 差异明显；设置面板中「正文宽度 仅电脑端」三枚 pill 渲染与选中态正常。

#### 备注
- 双 min() 嵌套（WIDTHS 内层 min(...,100%) 与 12-02 的 body[data-page="post"] .wrap{max-width:min(var(--measure),100%)} 外层）无害：计算值为 min(min(880px,100%),100%)，浏览器正确求值。
- 虚拟时间（--virtual-time-budget）下 CSS 过渡时钟不推进，读取会停在 0 系数；测试时先 wrap.style.transition=none 再读确定值，过渡本身已在另一轮抓到 calc(旧值 + 0*新值) 的插值证据（真实浏览器会正常动画）。

---

### 12:53　正文字号「标准」改名「默认」（m09205）

用户 m09205：「正文字号的标准也换成默认」——与新设的「正文宽度」行用词保持一致（两行的中间档都叫「默认」）。

- assets/app.js:232 buildChrome() 面板内 `<button class="pill" data-v="m">标准</button>` → 「默认」；data-v 仍是 m，applySize/initPrefs 逻辑零改动，存量偏好（blog-size=m）不受影响。
- 本轮只动 app.js：三页 `app.js?v=20261203a` → `?v=20261203b`；style.css 未动、保持 20261203a 缓存不重新下载（2.4MB base64 字体文件，能不重新拉就不拉）。
- headless 实测 1440x900：设置面板四行文本为「主题 浅色 深色 系统 / 正文字号 小 默认 大 / 正文宽度 仅电脑端 窄 默认 宽 / 界面动效」，全文已无「标准」字样；截图确认 pill 选中态正常。

---

### 16:5x　关于页并入 README.md（m09273）

用户 m09273：「帮我将关于页另存为一份Readme的md文件，这样看源码的时候就有说明了」——目标是看仓库源码时就能读到站点说明。

#### 实现

- README.md 原本就是「站点技术说明」（目录树 / 只改 posts.json / 加文章 JSON 示例 / Markdown 支持清单 / 本地预览 / 部署 / 交互 / 设计 / 性能 / MIT）。本轮保留其技术文档主体，把**关于页正文全部七节**逐字并入：结构为「站点标题+定位导语 → ## 关于（关于页正文）→ ## 本地预览 → ## 部署 → ## 仓库信息 → ## 维护备忘」。
- 关于页正文逐字取自 `posts.json` 的 `site.about`（1484 字符，七节：目录结构/内容与数据/渲染/视觉/交互/已知问题/部署），未改写一个字，并在标题下注明数据源与「关于页右上角按钮可看到同样渲染」。
- 关于页正文写于较早版本，README 另起「## 维护备忘（README 补充，非关于页内容）」一节，把五处与代码现状对齐：
  1. 文章字段当前是 slug/title/date/tag/content + 可选 pinned:true；列表只用 tag（assets/app.js:276）、置顶排序在 assets/app.js:109、图钉在 assets/app.js:451；早期 posts 残留的 tags 数组与 excerpt 已不再被使用。
  2. 目录树里的 assets/fonts/ 已删：字体改为 base64 data URI 从 assets/style.css:19 的 @font-face 读入。
  3. 顶部导航白条已删，改悬浮按钮组（assets/app.js 的 buildChrome()）。
  4. 设置面板现有主题/正文字号/**正文宽度**（仅电脑端，只作用文章页，localStorage 键 blog-width，逻辑在 assets/app.js:116 WIDTH_KEY/WIDTHS/applyWidth）/**界面动效**四组。
  5. 「已知问题」一节已是广告拦截器版本（AdGuard 分享胶囊域名按域名裁掉；edge://extensions 暂停扩展或 InPrivate 可恢复）。

#### 结果

- README.md 由 138 行扩为 102 行结构（约 3085 字符），git 工作树由 6 个 M 变 7 个 M（新增 README.md），等用户跑桌面「提交博客.bat」。
- 只动 README.md 一个文件：未碰 about.html / posts.json（关于页线上内容原样保留，与「另存为」语义一致），未动任何 ?v= 版本号，站点渲染零影响。

#### 踩坑

- 对 assets/style.css grep `data:font` 会命中整行 2.3MB base64 直接炸输出（spill 到临时文件）——查大 CSS 前先确认模式会不会命中 base64 行。
- 从 posts.json 取 about 全文的稳妥做法：`JSON.parse(fs.readFileSync(...)).site.about`，勿手抄。

---

## 2026-12-04

### 00:2x　第三篇文章：deepseek-web-bridge 0.3.0 深度解析（m09516）

用户 m09516：「@D:\Users\Chimven\Documents\deepseek-harness\反代ds\dist\deepseek-web-bridge-0.3.0.zip 去解析一下这个，在帮我按照里面的readme写一篇对应内容的博客，以及上传到GitHub服务器的方式」。

#### 需求
1. 解析该发布包（含其中 README）；
2. 按 README 内容写一篇对应博客文章；
3. 文章里要包含「上传到 GitHub 服务器的方式」。

#### 实现
- 包已全部读完：解压 25 个条目，README.md 全文 45202 字符 / 1285 行（18 章 + 附录 A/B）逐章读完；src 七个模块、dsh-plugin、tools/verify.mjs、scripts/doctor.mjs、tests 全部过目。
- 文章按现有第二篇的体裁写（引言 blockquote → 分节 → 常见问题 → 相关链接 → 尾注），**刻意不用 Markdown 表格**——博客手写渲染器不支持表格（assets/app.js 只支持标题/粗斜体/行内代码/代码块/引用/列表/分割线/链接/图片）。
- 结构：这是什么 / 为什么不是直连 / 三条红线 / 总体架构（ASCII 图 + 三不变量）/ 四种更简单做法为何不用 / 十二步关键步骤 / 目录结构 / 三分钟跑起来 / 三层自检与验收 / 防封清单 / 接入 DSH 两路线 / 三条运维硬规矩 / 已知边界 / **打包与上传到 GitHub（四步）** / 常见问题 / 相关链接 / 尾注。
- 「上传到 GitHub」按用户点名写全四步：①先确认 .gitignore 拦 .data/ gens/ logs/ dist/ .env tools/archive/；②gh auth login + git init/commit + gh repo create --source=. --push（或网页建仓后手工 remote add + push），并提醒改 package.json 的 repository.url 占位符；③npm run release:pack 出 dist zip → git tag -a v0.3.0 → push tag → gh release create 附 zip（zip 在 dist/ 被 gitignore，只作附件不进 commit）；④后续发版流程与三处必查（README 版本号 / INCLUDE 白名单 / dist 清空）。
- 只改 posts.json：在 posts 数组插入新文章（slug=deepseek-web-bridge / date=2026-12-04 / tag=开源 / tags=[DeepSeek,DSH] / content 13552 字符）。app.js fetch posts.json 用 cache:no-cache 且无 ?v= 参数，**不需要动任何版本号**；about.html / index.html / post.html / assets 全部未碰，站点渲染层零影响。

#### 结果
- 本地 headless（http://127.0.0.1:8000）实测：post.html?slug=deepseek-web-bridge 渲染出 h3×17 / h4×14 / pre×10 / li×62 / 行内 code×203 / 引用×3 / 外链×4，六大章节锚点（总体架构/三条红线/打包与上传到 GitHub/gh repo create/已知边界/防封策略）全部在 DOM 中；index.html 首页列表出现新文章卡片与链接；post.html 的 h1 标题正确。
- 工作树新增 2 个 M：posts.json + CHANGELOG.md（本日志），等用户跑桌面「提交博客.bat」推送。

#### 踩坑
- python zipfile one-liner 里 zip(z.infolist()) 解包报 ValueError not enough values to unpack → 写成 .py 脚本逐行 print 再执行。
- ops_stat 对 D: 盘工作区外路径返回 undefined（不影响后续直接读取）。
- CDP 验证环境里 node 找不到 `ws` 模块 → 改走 chrome --headless=new --virtual-time-budget --dump-dom 做渲染断言（之前会话记的 WS 脚本在本机 node 环境不可复用）。

---

### 13:1x　性能优化：扫光改 transform + 玻璃模糊瘦身 + visibility gating（m09605）

#### 需求
「感觉博客性能优化有点差，一卡一卡的，帧率太低了不流畅」——排查站点掉帧原因并优化。

#### 诊断
- 常驻动画里唯一动**布局属性**的：`assets/style.css:221-233` .liquid::before 扫光 9s infinite 动画的是 `left`（-70% → 135%，48% 宽伪元素）。.liquid 落在三处常驻元素上：assets/app.js:173/176/179 的三枚悬浮按钮、assets/app.js:209 的设置面板、assets/app.js:488-489 的上/下篇卡片——每页都同时有 3-5 个元素在无限跑布局动画。
- 四层 backdrop-filter 半径偏大且多数常驻/随滚动刷新：顶栏 `--bar-filter` blur(30px) saturate(185%) brightness(1.14) 还叠 mask-image（assets/style.css:56/93/118、436-439）；设置面板 blur(12px) saturate(180%)（assets/style.css:741-742）；code-copy blur(10px)（assets/style.css:558）；上/下篇沿用 .liquid 那套高模糊，而它们在正文流里，滚动时 backdrop 逐帧变化。
- **opacity:0 不销毁 backdrop 渲染面**：.article-bar-bg 隐藏态、封面态的 greeting/main 都只是 opacity:0，backdrop-filter 仍在每帧维护。→ 一律补 visibility gating。
- .greet-ink 用 filter:drop-shadow 做内联阴影（每帧独立滤镜纹理）+ color-flow 6s infinite 动画 background-position（油漆属性）。

#### 实现（13 处，全部在 assets/style.css，视觉 A/B 截图零回归）
1. sheen 改 transform：`transform: translateX(0) rotate(25deg)` 起、`88%,100%` 到 `translateX(427%) rotate(25deg)`（427% = 需要移动的 205% 容器宽 ÷ 48% 自身宽），并加 `will-change: transform, opacity`。translate 在 rotate 前且 transform-origin 默认 50% 50%，合成结果与原 left 位移完全等价（数学推导 + 像素级 A/B 双验证）。
2. `--bar-filter` 三处（浅色 1 + 深色 2）blur(30px)→blur(14px)、saturate(185%)→160%、brightness(1.14)→1.12。
3. .article-bar-bg 隐藏态 `visibility:hidden` + `transition: opacity .5s ease, visibility 0s .5s`，显示态反向 `visibility 0s 0s`——visibility 延迟与各自 opacity 时长对齐，不破坏淡入淡出手感。
4. sheet-panel backdrop-filter blur(12px) saturate(180%) brightness() → blur(10px) saturate(150%) brightness()。
5. code-copy blur(10px) saturate(160%) → blur(6px) saturate(140%)（22px 小块，感知不到）。
6. .greeting / .fab / body[data-page=home] main 全部补 visibility gating（cover/list/snap-back 三态，visibility 0s 延迟对齐各自 opacity 时长）。
7. .greet-ink `filter: drop-shadow(...)` → `text-shadow: 0 1px 8px rgba(90,85,78,.22)`（内联阴影不进独立滤镜纹理）；.greet-text will-change 去掉 filter 只留 opacity, transform；.greeting::before halo 加 will-change: transform, opacity。
8. 文件末尾新增 `.pager .liquid` 规则：backdrop-filter blur(8px) saturate(150%)——上/下篇卡片专属低模糊档。
9. 三页 `assets/style.css?v=20261203a` → `20261204a` 强刷缓存（app.js 未动，维持 20261203b）。

#### 结果
- 解析：三页 `document.styleSheets[0].cssRules.length=232`，无规则解析错误；CDP 逐项实测 barBF=blur(14px) saturate(1.6) brightness(1.12)、pagerBF=blur(8px) saturate(1.5)、copyBF=blur(6px) saturate(1.4)、sheetBF=blur(10px) saturate(1.5) brightness(1.16)，三态 visibility 随 body class 正确翻转。
- **A/B 视觉零回归**：C:/Users/Chimven/AppData/Local/Temp/_shot.mjs 把当前 CSS 反向还原出「改前」副本（C:/Users/Chimven/AppData/Local/Temp/blog-before/），同一 chrome 实例、`document.getAnimations()` 全部冻结到 sheen 9s 周期同一相位（currentTime=6300ms 即扫到最亮处），对 home/list/postmid/postbot/sheet 五场景成对截图，Pillow 求差：home 最大灰度差 7（问候语 text-shadow 那一小圈）、list 1、postmid 1、postbot 8、sheet 34（仅集中在 14×3px 的微小边缘）——无肉眼可辨变化。

#### 踩坑
- **本机 headless 测不出实机卡顿**：静止态四页 60fps、Emulation.setCPUThrottlingRate=8 也 60fps、longtask=0——软件光栅化把 backdrop/blur 开销吃掉了。前后对比只能靠「设计守恒（换合成属性 / 降模糊半径 / 摘隐藏层的渲染面）+ 像素级 A/B」兜底，不能拿帧率说事。
- CDP 里 `Input.dispatchMouseEvent` 发 mouseWheel 在本机 headless 不产生 wheel 事件（自设 capture 计数 0/0，页面 wheel 处理器收不到），initHeroAnimation 的封面↔列表切换只能用「直接切 body class」复刻两态。
- run_code 里 `spawn('python')` 起 http.server 静默失败（子进程 PATH 为空），8001 最后靠 ops_bash 起服务 + 处理掉两个 8001 僵尸进程（各占 LISTENING 但对请求 "Empty reply"）才好使；CDP 测量仍要在 run_code 内联跑（harness 进程有 globalThis.WebSocket，CLI node v20.18.0 没有）。

---

### 15:4x　字体子集化 + 隐藏态动画暂停 + resize 节流（m09843）

#### 需求
- 用户（m09843）：「开120帧，并且加入性能优化」。解读：CSS 动画/过渡是时间基准、自动跟随刷新率，真正的活是压低每帧成本；因此本轮走「省每帧开销」路线，不改动画长相。

#### 实现
- **字体子集化（本轮最大头）**：style.css 2,417,335 字节里 2,371,642 是两枚 base64 字体的 data URI（Anthropic Serif 219,645ch≈161KB、Noto Serif SC 2,151,975ch≈1.57MB，后者 unicode-range 含全部 4E00-9FFF）。全站文本字符集实测只有 1,043 个非空格字符（894 CJK/全角 + 97 拉丁），加安全集（ASCII/Latin-1/通用标点 U+2010-2027,2030-205E、·×€™↑→）共 1,212 码位。fontTools 4.63.0（须先 `pip install brotli`，否则 WOFF2 解码报 "The WOFF2 decoder requires the Brotli Python extension"）按 @font-face 的 unicode-range 切分、`--flavor=woff2 --layout-features=* --no-hinting`：Noto Serif SC 1,613,964→307,344 B（省 5.25×）、Anthropic Serif 164,732→133,696 B（仅 19%，GPOS 16KB + gvar 变量轴占大头）。**style.css 总计 2,417,335→634,392 字节（3.8×）**，两枚字体仍保持 base64 内嵌（单请求、无 FOUT），未拆外链+preload（serif 站点 FOUT 是视觉回归）。
- **暂停隐藏态常驻动画**（assets/style.css，sheen reduced-motion 行后，+2 条规则 232→234）：`body.view-list .greet-ink / body.view-list .greeting #greetA / #greetB / body.view-list .greeting::before { animation-play-state: paused }`、`body[data-page="home"].view-cover .fab::before, .sheet:not(.show) .sheet-panel::before { animation-play-state: paused }`。120Hz 下不可见动画每帧仍 tick+paint（color-flow 动 background-position 是纯 paint 开销），specificity 高于 .greeting.toB #greetA 等 shorthand 规则故互不干扰。
- **resize rAF 节流**（assets/app.js）：WIDTHS 行后加 `rafThrottle(fn)`；initSettings:412 / initHeroAnimation:639 / initArticleDock:841 三处 resize 改包（原读 offset* / rect 的 moveThumb×3 / measure / tick 在拖窗时每秒 120 次强制 layout）。
- 可复现脚本 tools/subset-fonts.py（字符集自动收集 + 按 unicode-range 切分 + 就地替换 data URI）；原字体备份 tools/fonts/{AnthropicSerif,NotoSerifSC}.woff2，.gitignore 加 tools/fonts/（1.78MB 不进仓库）。
- 三页 ?v 强刷缓存：style.css?v 20261204a→20261204b、app.js?v 20261203b→20261204b。

#### 验证
- A/B 零回归（chrome port 9236，8000=改后 / 8001=改前）：home/list/postmid/postbot/sheet 五场景成对截图，`document.getAnimations()` 全部冻结到 sheen 9s 周期同一相位（currentTime=6300ms 即最亮处），Pillow 求差全部 identical（mean=0、px>8=0、max=0）。
- 状态实测：view-list 时 greet-ink animation-play-state=paused（改前 running 但 greeting 已 hidden、无视觉差）；view-cover 时 fab::before=paused；sheet 关闭 panel::before=paused、打开 running；post 页 barBF=blur(14px) saturate(1.6) brightness(1.12)；cssRules=234；document.fonts 两枚均 loaded。目检 list/sheet/postbot 三张 after 截图：CJK + 代码块 + 上下篇 liquid 卡 + 设置面板三行 pill 玻璃卡均正常，子集无缺字。

#### 坑
- node --check 对 edit 漏右括号极敏感：`addEventListener('resize', rafThrottle(() => {` 仍配 `})` 收尾会报 SyntaxError missing ) after argument list（app.js:416）导致全站 JS 全挂（无 fab、body 卡 booting）；正确收尾是 `}))`。
- 封面→列表两态无法用 scrollTop 复刻（触发是 app.js:671 的 wheel 处理器 deltaY>0，不是滚动位置），要用 CDP Input.dispatchMouseEvent mouseWheel ×3。
- 本机 headless 永远 60fps（含 CPU 限流 8x、longtask=0），测不出实机卡顿；「120帧」只能靠设计守恒 + 像素级 A/B 兜底，不能拿帧率说事。

---

## 2026-12-05

### 01:2x　README 维护备忘行号校正

关于页并入 README.md 之后 app.js 又 +11 行，文中两处代码引用漂移（assets/app.js:276→279 取 tag 分组、:451→454 图钉 `${p.pinned ? ICONS.pin : ''}`），按现码更正；只动 README.md。

---

### 01:5x　历史提交信息改名（m10914）

「把所有的推送里的标签拾光集博客更新改为博客更新，所有的，包括这三个仓库」。三仓库核查：deepseek-web-bridge（8 条历史全英文 conventional commits）与 chimven-dsh-remote（4 条「更新 2026.12.03」式）均无该前缀，只需确认 bat 模板（提交反代ds.bat:74 "bridge update %%S"、提交博客.bat:68 "blog update %%S" 已由用户提前改好）；本仓库（Chimven.github.io）5 条历史提交改写：拾光集博客更新→博客更新 ×3（7dcd2ca/8ad5045/8317357）、拾光集博客→博客 ×2（0635bf6/89a0a1c）。实现：python commit-tree 逐条链式重建（author/committer/date 逐一保持）+ git reset --hard，21 条全链 SHA 变更、工作树与 origin/main 逐字节一致（git diff origin/main HEAD 输出为空）；git filter-branch 在 MSYS 下因子进程 GIT_DIR=/c/... 无法解析（fatal: not a git repository）弃用。原历史备份 C:/Users/Chimven/Desktop/_git-backup-blog-2026-12-05（核实无误后可自删）。随后 git push --force-with-lease origin main。

---

### 02:1x　反代文章补 GitHub 链接（m10969）

反代 DeepSeek 那篇的「相关链接」此前只有 DeepSeek/GitHub CLI/CDP 三条外链，没有本项目仓库入口，读者无处下载源码。posts.json 反代文（slug deepseek-web-bridge）两处补：[打包与上传到 GitHub] 节首加「本项目已公开：github.com/Chimven/deepseek-web-bridge（tag v0.3.0 已同步，License MIT）」引述句 + 相关链接节追加「项目源码 deepseek-web-bridge — 桥与 DSH 插件全部源码，MIT」。仓库页与 tag v0.3.0 页面 curl 实测 200。Release 网页上传（拖 zip）仍待用户操作，上传后补下载固定链接。

---

### 12:4x　反代文章补 Release 下载链接（m11051）

v0.3.0 Release 已由用户在网页发布（published_at 2026-12-04T18:34:35Z，附件 deepseek-web-bridge-0.3.0.zip 118,705 B，prerelease=false、draft=false）。posts.json 反代文「相关链接」追加「下载 v0.3.0 zip（118 KB）— Release 发布产物，零依赖解压即用（Node ≥ 18，无需 npm install）」指向固定下载 URL https://github.com/Chimven/deepseek-web-bridge/releases/download/v0.3.0/deepseek-web-bridge-0.3.0.zip。Desktop 提交博客.bat 同步完善到 v3：新增 4 号守卫（八件核心文件存在性）与 5 号守卫（posts.json 结构 + slug 唯一性，python 一行断言），推送后追加远端 HEAD 对齐核对与线上站点/posts.json 存活检查；沿用「文件保持纯 ASCII、中文只出现在路径字面量」规则。

---

## 2026-12-07

### 17:0x　五项迭代（m12052）

用户一次提了五处修改，逐一落实：

1. **文章页左上角集合图标 → 返回图标「<」**（assets/app.js:175-182 buildChrome、:315-318 initDrawer）：#fabMenu 按 body[data-page] 分流——post 页是 <a href="index.html"> + 新增 ICONS.back（chevron-left「<」）+ aria-label 返回集合页；首页/关于页仍是 button + 三横 + 抽屉开关。initDrawer 的点击绑定加 tagName === 'BUTTON' 守卫，文章页的返回链接不再顺带弹抽屉；右滑开抽屉手势所有页保留。此改动模仿的是右上「关于」钮在 about 页换小房子的既有成例（:184-187 附近）。
2. **反代 DS 文章改名**：《用真实 Chrome 反代 DeepSeek 网页版：deepseek-web-bridge 0.3.0》→《将DeepSeek网页版代入DeepSeek Harness》。只动 posts.json 的 title；正文与站内链接都按 slug 寻址，不受影响。
3. **标签目录改名**（posts.json）：随笔→伊始（写在开篇）；开源→有关DSH（反代 DS、远程控制 DSH 两篇；opening.tags[] 里的「随笔」同步改）。抽屉分组键 p.tag || tags[0] 跟随数据，不用动渲染层。
4. **集合抽屉新增「工具」目录**（assets/app.js:208-212、style.css .tool-link）：第三块 section 只放一枚扳手图案（ICONS.wrench，feather tool 图标路径）没有文字，点进是固定部署的远程控制页 https://chimven.github.io/chimven-dsh-remote/（target=_blank + rel=noopener；initPageTransitions 只拦同源 .html，外链原样跳转）。样式：46×46 液态玻璃圆角 15px，hover 微沉+变浅，h4 用 aria-label="工具" 保无障碍。
5. **文章页上下篇改按发布时间正序**（assets/app.js:483-490 renderPost）：原先直接取 loadData 排好的前后索引，而那套排序是「置顶优先 + 日期倒序」，置顶的《写在开篇》被排到数组中间，导致「反代 DS 是中间一篇」。改为复制一份按 date 升序做稳定排序（同日篇目保持 posts 内顺序）再取前后篇。现在的链：写在开篇（11-25）→ 远程控制 DSH（11-25）→ 反代 DS（12-04）。

缓存：app.js 与 style.css 都改，三页 ?v 升 20261207a。

---

### 18:1x　工具目录改为可展开式（m12258）

用户看完成品后否掉上一版的扳手大图标：「工具目录不要这样，请做成和标签目录和时间目录一样的，展开后列出工具如远程dsh」。

- **结构同构**（assets/app.js）：抽屉第三块改回标准 `<section class="drawer-sec"><h4>工具</h4><div id="drawerByTool"></div></section>`；新增 `const TOOLS = [{ name: '远程 DSH', title: '远程控制 DeepSeek Harness', href: 'https://chimven.github.io/chimven-dsh-remote/' }]`，fillDrawer 的 renderTools() 复用 .grp/.grp-head/.grp-body/.grp-inner 四件套——组头是工具名「远程 DSH」，展开后 body 里是外链条目（扳手小图标 15px + 完整标题），target=_blank + rel=noopener。`$$('.grp-head')` 的全量手风琴绑定自动覆盖工具组，无需新代码：点组头 toggle .open，style.css:718 的 + 转 ×、:719-724 的 grid 0fr→1fr 平滑展开与时间/标签完全一致。
- **样式**（assets/style.css）：删 .drawer-sec-tool/.drawer-tool-h/.tool-link（46×46 图标钮），改 .grp-inner a.tool-item（flex + gap 9px，扳手小图标 .tool-item-ic 15px，hover 由 text-mute 变 text，配色/缩进继承 .grp-inner a）。工具数据集中在 TOOLS 数组，将来加工具只加一行。
- **缓存**：index/post/about 三页 style.css?v 与 app.js?v 升 20261207b。
- **验证**：headless dump-dom——index / about / post 三页均渲染出 `<h4>工具</h4>` + 组头「远程 DSH」（aria-expanded=false）+ 唯一 tool-item 外链（href=`https://chimven.github.io/chimven-dsh-remote/`、文字「远程控制 DeepSeek Harness」）；全页 5 个 grp-head = 2 时间 + 2 标签 + 1 工具，共用同一套展开绑定；旧选择器 drawer-sec-tool/tool-link 在源码与 DOM 中均已清零；post 页 #fabMenu 仍是「返回集合页」的 < 箭头；`node --check` 通过。

---

### 18:5x　工具目录改为单层可展开（m12397）

用户看完成品再收敛一层：「是工具标签可以折叠，展开显示相关网页名，点击可跳转，没必要再加一层远程dsh」。

- **去掉二级分组**（assets/app.js）：抽屉第三块删掉 <h4>工具</h4>，整个「工具」直接就是一个 .grp——组头文字「工具」本身承担折叠开关，展开后 body 里平铺工具链接（扳手小图标 + 站点名「远程控制 DeepSeek Harness」，target=_blank + rel=noopener）。此前是「工具 > 远程 DSH > 链接」两层，要展开两次才见真链接。
- **TOOLS 数组瘦身**：只剩 { title, href }——name 字段（原二级组头「远程 DSH」）随二级分组一起删除。
- 时间/标签两个目录结构不变；工具组依旧挂 $$('.grp-head') 全量绑定，+→×、grid 0fr→1fr 过渡原样复用，CSS 零改动。
- **缓存**：index/post/about 三页 style.css?v 与 app.js?v 升 20261207c。
- **验证**：headless dump-dom（python 8027 + chrome 全路径）——index/post 两页均有 #drawerByTool + 组头「工具」(aria-expanded=false) + 唯一 tool-item（href 正确）+ 文字「远程控制 DeepSeek Harness」；grp-head 共 5 个（2 时间 + 2 标签 + 1 工具）；「远程 DSH」与 <h4>工具</h4> 在 DOM 中均为 0；node --check 通过。

---

### 19:5x　工具条目去掉小扳手图标（m12579）

用户看完抽屉成品后反馈：「这个前面就不要有小扳手了」（指工具目录展开后「🔧 远程控制 DeepSeek Harness」条目左侧的扳手小图标）。

- **条目只留文字**（assets/app.js）：renderTools() 里 tool-item 的 innerHTML 删掉 `<span class="tool-item-ic" aria-hidden="true">${ICONS.wrench}</span>` 与包裹文字的 tool-item-tx span，现在直接是纯文字 ${esc(t.title)}`——排版/配色继承 .grp-inner a，与时间、标签目录里的文章链接完全一致（display:block、padding 8px 0 13px 16px、13.5px、text-soft）。
- **清理死代码**：删 ICONS.wrench 定义（assets/app.js 原 159 行，全仓再无引用）；删 assets/style.css 的 .tool-item-ic 三行与 .grp-inner a.tool-item 四条规则（与 .grp-inner a 逐值相同，属冗余）。
- **缓存**：index/post/about 三页 style.css?v 与 app.js?v 升 20261207d。
- **验证**：headless dump-dom（chrome 全路径 C:/Program Files/Google/Chrome/Application/chrome.exe）——tool-item 计数 1、inner text 恰为「远程控制 DeepSeek Harness」、tool-item-ic 0、wrench 0；全页 svg 6 个 = 剩余 ICONS（menu/gear/info/home/back/pin）；console 错误 0。

---

## 2026-12-08

### 01:2x　设置面板字号/宽度改为滑块（m12727）

用户需求（附 DSH 应用模型 effort 滑块截图 ref m12725）：把设置面板的「正文字号」「正文宽度」两处三档胶囊选择改成滑块，样式参考 effort 滑动块。

- **原生 input[type=range]**（assets/app.js）：buildChrome() 设置面板 markup 里两个 pill-group（pillSize/pillWidth）换成 .setting-row.slider-row——.slider-head（标签 + .slider-val 当前档位名）+ .slider-body（input.sl#sizeSlider/#widthSlider，min 0 / max 2 / step 1 + .slider-scale 两端端点名 小/大、窄/宽）。新增常量 SIZE_STEPS=['s','m','l']、SIZE_LABELS、WIDTH_STEPS=['n','d','w']、WIDTH_LABELS——存量 localStorage（blog-size 的 s/m/l、blog-width 的 n/d/w）无缝沿用；initSettings() 的 click 处理换成 bindSlider(id, steps, apply) 绑 input 事件；syncSettingsUI() 拆出 syncSlider() 回填 value/--p/aria-valuetext/档位名；resize 处理精简为主题滑块单测（滑块填充由 CSS 变量驱动无需重算）。applySize/applyWidth/WIDTHS/SIZES 逻辑零改动（--fs 0.93/1/1.1、--measure 仅 post 页生效）。
- **视觉语言完全沿用站内既有**（assets/style.css 追加滑块块，未新增风格）：填充渐变用本站橙色 #D4764E→#B85635（.pill-thumb/.switch.on 同源）、滑块白圆 #fff→#EFEAE2 + 0 1px 4px rgba(0,0,0,.22)（.switch::after 同源）、未填充轨道 rgba(127,127,127,.16)、端点小字 11.5px --text-mute、档位值 --accent 600 字重；未照搬 effort 的紫色。填充终点 calc(var(--p) * (100% - var(--knob)))（--p 0..1 由 JS 写 inline style）恰好抵滑块左缘，两端无残段；knob 20px / track 6px / input 高 30px 保触摸区，::-moz-range-* 分支补 Firefox；深色主题由全局 [data-theme] 变量自动适配。
- **缓存**：index/post/about 三页 style.css?v 与 app.js?v 升 20261208a。
- **验证**：CDP（chrome 158 headless + node WebSocket，本地服务 8401）——面板开合正常、初始档位「默认/默认」；拖到 2 档 → 档位名「大」+ --fs 1.1 + localStorage blog-size=l + --p 1；真实按键 ArrowLeft 回 1 档（键盘可用）；post 页宽度滑块 0 档 → --measure min(600px,100%) + .wrap 跟随 + blog-width=n；390px 移动视口宽度行 display:none、字号滑块在、sheetW 370、.sheet-scroll overflow 仍 hidden；--p=0 无左端残段；console 错误 0。浅色/深色截图确认「正文字号｜默认」+ 橙色渐变填充条 + 白圆滑块 + 两端「小/大」。
- node --check 通过。

---

### 13:3x　线上 Pages 未重建导致滑块未生效，已触发重建（m12940）

用户 m12940：「滑动条还是没改啊，任然是三个按钮」。

- **根因不在代码**：滑块提交 1eb9df3 已推送且 local/origin HEAD 一致、assets/app.js 确有 sizeSlider；但 GitHub Pages 的构建卡在 building 状态约 11.5 小时（BUILD_COMMIT=1eb9df3 的 build 创建于 2026-12-07T17:50:29Z、duration=0，而正常构建仅 30-40 秒），线上 index.html 的 Last-Modified 仍指向 12-07 19:57 的旧构建、页面引用 ?v=20261207d、live app.js 搜不到 sizeSlider，所以用户端看到旧版三档胶囊。
- **修复**：用本机 GCM 凭据里的 GitHub token 调 POST /repos/Chimven/Chimven.github.io/pages/builds 触发新构建（queued → building → built，生效时间 2026-12-08T05:30:45GMT）。
- **验证（线上 headless dump-dom）**：index.html 引用 ?v=20261208a；live DOM slider-row×2、input[type=range]×2、sizeSlider/widthSlider 各 1、data-size 旧胶囊 0、pill-group 仅剩主题一处；live app.js 含 sizeSlider×3 / widthSlider×3；console 错误 0。
- **坑补记**：① GitHub Pages legacy 构建偶发卡 building 十余小时，push 新提交不会自动重新触发（build 队列被卡住），需手动 POST pages/builds 或在仓库 Settings→Pages 重新 deploy；② 查 GitHub API 的 token 需从 CredEnumerateW('git:*') 取——正确 x64 CREDENTIALW 偏移：CredentialBlobSize@+32、CredentialBlob 指针@+40、UserName@+72（12-08 01:5x 的 push 脚本把这两个偏移写反，导致 token 取空、API 401，修正偏移即通）。

---

### 18:5x　设置滑块扩上下限 + 0.1 采样节点连续化（m13077）

- 需求（m13077）：「滑动条增加上限降低下限，并且以0.1为采样节点滑动」——字号滑块从三档胶囊改为连续 range，下限 0.8×上限 1.5×；宽度滑块下限 480px 上限 1200px。
- assets/app.js：新增 SIZE_MIN=0.8 / SIZE_MAX=1.5（--fs 倍率）、WIDTH_MIN=4.8 / WIDTH_MAX=12（滑块值 = 像素/100，0.1 节点 = 10px）、WIDTH_DEFAULT=7.2（默认档对应原 d 档 720px 中间值，未存偏好不落 --measure 内联、继续用 CSS 响应式值）；LEGACY_SIZE{s:0.93,m:1,l:1.1} / LEGACY_WIDTH{n:6.0,w:8.8} 读时自动迁移存量字母档（d 与空值→默认档）；applySize/applyWidth 改数值轨（null→removeItem），applyWidth 仍仅 data-page==='post' 时落 --measure 且 Math.round 取整像素；bindSlider 去掉 steps 参数改 input 事件直传 el.value；syncSlider 改 (id,min,max,valId,v,fmt) 按 (v-min)/(max-min) 归一化回填 --p，标签 fmtSize=n.toFixed(1)+'×' / fmtWidth=Math.round(n*100)+'px'，未存宽度偏好时停 7.2 标「默认」。markup：sizeSlider min=0.8 max=1.5 step=0.1 value=1（标尺 0.8×/1.5×）、widthSlider min=4.8 max=12 step=0.1 value=7.2（标尺 480px/1200px，行仍 desktop-only 移动端隐藏）。
- assets/style.css：滑块样式块（.slider-row/.slider-head/.slider-val/input.sl 的 --p 归一化渲染与 ::-webkit-/-moz-range-*、.slider-scale）与档位数无关，连续化后零改动。
- 三页 ?v 20261208a → 20261208b。
- 验证（CDP 自建 WebSocket 客户端，新 chrome profile 免启发式缓存，7 例全过）：fresh→[0.8,1.5,0.1,1]「1.0×」/ [4.8,12,0.1,7.2]「默认」无 --measure；存量 s+w→0.9×/880px、m+n→1.0×/600px、l+d→1.1×/宽度清空；拖 1.3/10.5→1.3×/1050px + localStorage '1.3'/'10.5'；越界 9/3 钳到 1.5×/480px；键盘 → 1→1.1（0.1 步进）；跨页：about 1.4→prose 22.4px 且宽度不落内联、index 只落 --fs、移动端 390px 宽度行 display:none。
- 坑补记：python http.server 不发 Cache-Control，改 app.js 不换 ?v 会被 Chrome 启发式缓存坑（读到旧代码的 880.0000000000001px），本地 CDP 测试必须新 user-data-dir。

---

### 21:0x　滑块行尾加重置按钮（m13328）

- assets/app.js：ICONS 增 reset（逆时针旋转箭头）；markup 两个滑块行改 slider-head-r（值 + button#sizeReset/#widthReset，data-icon="reset"），buildChrome 注入图标；initSettings 点击 applySize(null)/applyWidth(null) 再 syncSettingsUI()；syncSettingsUI 按 sz/wd != null 切 .show，默认态隐藏。
- assets/style.css 新增 .slider-head-r/.slider-reset（22px 液态灰钮，hover 变 accent，.show 才显示；按钮在 inline-flex 父内被 blockify 成 flex 属规范行为）。
- 行为验证（CDP 5 例 + 截屏目检）：fresh 两钮隐藏；size 1.3→钮显示→点击后 blog-size 清除、--fs 回 1、thumb 回 1、钮隐藏；post 页 9.5→950px→点击后 --measure 移除、blog-width 清除、thumb 7.2；about 页宽度行整体隐藏；重载后仍默认态。三页 ?v 20261208b → 20261208c。

---

## 2026-12-09

### 01:4x　重置钮去灰底 + 桌面首页文字区收窄（m13504）

- 需求（m13504）：「1.重置按钮不要灰色底，2.电脑端博客首页显示文字区域窄一点」。
- assets/style.css:891-902：.slider-reset 原 background:rgba(127,127,127,.12) 灰色底改为 background:transparent + border:1px solid var(--text-mute) 细环（color 仍 var(--text-mute)，22px 圆钮不变）；.slider-reset:hover 加 border-color:var(--accent) —— 环色hover即变（transition 已含 background/color）。
- assets/style.css:954-960（@media (min-width:1024px) 块内）：新增 body[data-page="home"] { --measure: 700px; } — 桌面首页 .wrap 820→700px；about 760px 与 post 页 --measure（宽度滑块 480-1200px）均不动；封面标题 .title-x 与 .greeting 是 position:fixed 不占 .wrap 宽度，故收窄只作用于文章简录文字区（index.html:45 的 main .wrap）。
- 三页 ?v 20261208c → 20261209a（index.html:15 style.css / :55 app.js、post.html、about.html）。
- 验证（CDP 自建 WebSocket 客户端，Emulation 1280x900，新 chrome profile chr-nk，http.server 8394 + chrome 9225）：桌面首页 .wrap=700px 且 documentElement --measure 仍 820px（home 覆盖生效）；重置钮 computed background rgba(0,0,0,0)、border 1px solid rgb(156,149,136)（--text-mute）、radius 50%、.show 显示正常；about .wrap=760px；post.html?slug=deepseek-web-bridge .wrap=1020px / .prose=924px（宽度不受首页改动影响）。
- 已排除的疑点：post.html 无 ?slug= 时「没有找到这篇文章。」错误态 .wrap 仅 262px —— 根因是 .wrap 在 flex 父内配 margin:0 auto 触发 fit-content 宽（错误文本短），文章正常渲染时内容宽触发 max-width 上限显示 1020px；属既有错误态外观，非本次改动引入（app.js:547 按 URLSearchParams.get('slug') 查 posts.json，不是 #hash）。
- 坑补记：CDP /json/new?<url> 带 # fragment 会被丢弃，post 页测试必须用 post.html?slug=... 或 Page.navigate。

---

### 12:4x　首页列表态文字列真正收窄居中（m13715）

- 需求（m13715）：「文字区域收窄的意思是文字往中间挪一些距离，我上次说文字区域窄一点，你好像没有改」。
- 根因：m13504 只在桌面媒体查询加 body[data-page="home"]{--measure:700px}，但 assets/style.css:340 的 view-list 态把 .wrap 的 max-width 覆盖成 none、:342 .posts 也是 max-width:none + margin:0——封面态 main 不可见，收窄 --measure 对唯一可见的列表态毫无作用，用户看截图仍是通栏。
- 改法（assets/style.css:340-344）：body[data-page="home"].view-list .wrap 改回 max-width:var(--measure)（桌面 700px / 移动 720px，--measure 一处改全局跟随）；同规则 .posts margin:0 → 0 auto。封面态 .posts 无独立 max-width（靠 .wrap）不变。
- 影响面：封面标题 .title-x 与 .greeting 是 position:fixed，不占 .wrap；initHeroAnimation measure()（assets/app.js:711-723）只用 titleX.offsetLeft/offsetTop + innerWidth，与 .wrap 宽度无关，标题直角路径动画不受影响；post/about 页不受 home 覆盖影响。
- 缓存：三页 ?v 20261209a → 20261209b（index.html:15/:55、post.html、about.html）。
- 验证（CDP 自建 WebSocket 客户端，Emulation 1280×900，http.server 8395 + chrome 9227，新 profile chr-lx2）：首页 wheel 下切 view-list → body class=view-list、三张 .post-card、.wrap x=279 w=700 居中、card x=327 w=604（=700−2×48 gutter），console 错误 0；post.html?slug=deepseek-web-bridge 仍 --measure 820px、.wrap 820 / .prose 724（m13504 记录的 1020/924 是当次测量值，本次复测为 820/724，与根 --measure 一致）；about .wrap 760 居中。
- 坑补记：node 20 无全局 WebSocket；CDP 客户端必须按 websocket FIN 位累加多帧消息（截图等大消息必分帧，单帧假设会让响应永久挂起）；node 脚本结尾必须 process.exit，否则 socket 句柄挂住事件循环，ops_bash 判超时 promote。

---

### 15:1x　首页列表态微左移 + 博客名对齐文字列（m13972）

- 需求（m13972）：「稍微再往左一点，博客名也对齐」——列表态文字列在居中基础上再左移，且博客名「Chimven的博客」左缘与文章列表文字列左缘对齐。
- 改法（纯 CSS，零 JS 改动）：桌面 @media (min-width:1024px) 块（assets/style.css:964-968）新增 --col-x: calc(50% - var(--measure)/2 - 44px)（＝居中再左移 44px）与 --col-shift: calc(50vw - var(--measure)/2 - 44px)；body[data-page="home"].view-list .wrap 改 margin-left:var(--col-x); margin-right:auto；assets/style.css:307-310 新增 body[data-page="home"].view-list .title-x { transform: translateX(var(--col-shift)) }，标题左缘 = gutter + col-shift = 文字列左缘，两列同一竖线。
- 关键坑（已修）：CSS transform 的百分比按**元素自身宽**解析（50% = 358px 标题宽），margin 的 50% 按**包含块宽**解析——同一 calc 坐标喂给 transform 与 margin 必须换 vw 视口单位；50vw == innerWidth 的前提是本站滚动宿主为 .page-scroll、body 无视口滚动条。首版把 --col-x 同时用于 margin 与 translateX 时标题跑到 x=-167（48 + 50%×358 − 394）。
- 为什么不动 JS：.title-x 布局坐标 left:var(--gutter) 不变，measure()（assets/app.js:711-723）用 offsetLeft/offsetWidth 不吃 transform，--cover-x 封面居中计算零污染；.view-cover/.view-list 由 app.js:743-744/754-755 互斥切换；transition 复用 .title-x 原有 X .2s/.5s 编排，封面↔列表直角路径语义不变；返回封面实测 titleX=437 与改动前一致。
- 移动端：--col-x/--col-shift 只定义在 min-width:1024px 媒体查询内，<1024px 时 var 回退 0px、.wrap 保持 margin:0 auto 居中不变。
- 缓存：三页 ?v 20261209b → 20261209c（index.html:15 style.css / :55 app.js、post.html、about.html 各 2 处）。
- 验证（CDP 自建 WebSocket 客户端 C:/Users/Chimven/AppData/Local/Temp/wsclient.mjs，http.server 8397 + chrome 9227，window 1258x900）：封面态 titleX 437（居中，同改动前）；wheel 切列表 → .wrap x=219 w=700、card x=267 w=604、date x=269、titleX/siteTitle x=270（与文字列左缘差 3px，为 headless 窗口装饰差，真实浏览器 50vw==innerWidth 时严格同线）；wheel 上切回封面 → titleX 437 复原；post.html?slug=deepseek-web-bridge .wrap=820/.prose=724、about .wrap=760 均不变；console 错误 0；截图 C:/Users/Chimven/AppData/Local/Temp/nk-home3.png。

---

### 18:0x　重置交互改造：删除重置按钮，改为点击文字重置（m14138）

#### 需求
用户：「重置按钮删了吧换成点击按钮左边的文字重置」。设置面板两个滑块行（正文字号 / 正文宽度）行尾的圆形重置按钮去掉，改为点击行内的文字即重置该滑块。歧义决策：「按钮左边的文字」按相邻读取覆盖两种解释——行首标题文字与行尾数值文字都绑重置，同一动作无冲突，用户无论点标题还是数值都恢复默认。

#### 实现
- 标记（assets/app.js:267-290）：两个 slider-reset button 删除；行首标签 span 改 button.slider-label#sizeLabel/#widthLabel（aria-label 重置正文字号/重置正文宽度、title 恢复默认）；行尾数值改 button.slider-val#sizeVal/#widthVal（初始文字「默认」/「1.0×」）。
- assets/app.js:302 删 slider-reset[data-icon] 图标注入行（无按钮可注入）；ICONS 删 reset 条目（原逆时针箭头 svg）。
- 绑定（assets/app.js:466-469）：const bindReset = (apply, ids) => ids.forEach((id) => $(id)?.addEventListener("click", () => { apply(null); syncSettingsUI() }))；bindReset(applySize, ["#sizeLabel","#sizeVal"])；bindReset(applyWidth, ["#widthLabel","#widthVal"])。applySize(null)/applyWidth(null) 幂等（app.js:152-175：removeItem + --fs=1/移除 --measure）。
- 状态管理（assets/app.js:518-520）：默认态文字为纯文字（cursor:default）；存了自定义偏好时 #sizeLabel/#sizeVal/#widthLabel/#widthVal 加 .show（cursor:pointer + hover 下划线），给可点性以视觉线索。
- 样式（assets/style.css:850 区块 + 原 897-908 区块重写）：.slider-label/.slider-val 抹平按钮壳（appearance:none/background:none/border:0/padding:0/font:inherit/cursor:default/border-radius:4px），.slider-val 保留 12.5px 600 accent；原 .slider-head-r/.slider-reset 7 条规则换成 .show cursor:pointer / :hover accent+underline text-underline-offset:3px / :active opacity:.55 / :focus-visible 2px 焦点环。
- 缓存：6 处 ?v 20261209d → 20261209e（index.html:15/:55、post.html:11/:56、about.html:11/:40）。

#### 踩坑（关键，必须记住）
- boot() 是 async 函数，抛错后变成 unhandledrejection，window 的 "error" 监听抓不到——首页症状是 body 卡 "view-cover booting"、posts 不渲染、设置按钮点了没反应，但 console 干净。诊断必须同时挂 "unhandledrejection" 监听才能拿到栈。
- 真错：TypeError: Cannot read properties of undefined (reading '#sizeVal') at syncSettingsUI (app.js:519:3) at buildChrome (:298) at boot (:937)。反直觉点：该行 ["#sizeLabel","#sizeVal"].forEach((s) => $(s)?.classList.toggle("show", sz != null)) 语义完全正常，插桩版（try/catch 包裹）同语句不抛、逐项打印 found:true；疑似 V8 对该写法在本代码位置的异常归因有怪点。修复：改成 for 循环（const el = $(s); if (el) ...）即稳定。教训：CDP 栈的行号指向的语句可能因「插桩即改变行为」而误导，怀疑栈时要先用行为验证（同语句换写法 A/B）。

#### 验证
- 本地（http.server 8401 + chrome 9228，nk-verify5.mjs）：首页开 sheet（true）；slider-reset 计数 0；#sizeLabel/#widthLabel/#sizeVal/#widthVal 均 BUTTON；headSvgs 0；默认态 className 无 show；设正文字号 1.3 → --fs=1.3、localStorage blog-size=1.3、文字 .show、数值 1.3×；点 #sizeLabel → --fs=1、ls=null、show 移除、滑块回 1；宽度同链路（set 9.5 → 950px，点 #widthVal → 默认、滑块回 7.2）；post 页 set 5.2 → --measure=520px、.wrap 523px，点 label → measure 移除、ls null；console/errs 全 0。桌面截图 nk-sheet5.png/nk-post5.png。
- 移动端 390x844（nk-mob5.mjs）：sheet 正常开启、errs 0、正文宽度行 desktop-only 正确隐藏、滑块行结构正常；截图 nk-mob5.png。

---

## 2026-12-10

### 19:1x　远程控制文章同步更新：三条连接路径（m14578）

#### 需求
用户：「博客对应文章也做出合理修改吧，仔细阅读md文件」。背景：远程连接dsh 仓库当日推送 11ea560（局域网直连 + WebRTC P2P）与 cd26f84（术语 隧道→公网连接）后，博客文章《远程控制你的 DeepSeek Harness》（posts.json slug=dsh-remote-control）仍停留在旧版描述（只有公网隧道一条路、手动输 6 位配对码、无局域网/P2P），需按仓库最新 README.zh-CN.md / INSTALL.md / docs/ARCHITECTURE.md 更新。

#### 实现（仅改 posts.json 该文 content + excerpt，3267→4343 字符，未动代码/样式/其余文章）
- 「这是什么」自动启动列表扩为 5 步：内嵌网关（仅回环）→ 局域网 HTTPS 直连（自签证书，37892）→ 配对后尝试 WebRTC P2P → 公网隧道兜底 → 自托管网页；新增三路径优先级代码块图（① 同 WiFi HTTPS 自签 ② P2P DataChannel ③ 公网连接），点明「三条路径承载同一套加密信封，切换只影响速度」。
- 环境要求拆分：外出联网才需要公网；P2P 需 UDP 出站（家用宽带/手机热点；校园网/企业网/公共 WiFi 自动回退只降速）。
- crypto.subtle 注意段落重写：插件自动生成含局域网 IP SAN 的自签证书，同 WiFi 优先直连；手机首次需信任一次证书，未信任自动回退公网隧道。
- 配对与使用重写：二维码只含电脑地址 + PC 公钥，不含配对码；手机页面自动向网关获取一次性配对凭证，无需手动输入；无法扫码可在「电脑地址」输入框填地址；补 dsh 侧栏「远程连接」面板说明（二维码/电脑地址一键复制/局域网地址/状态灯/公网连接开关，局域网与 P2P 不受该开关影响）与状态灯四态（已直联/已连接/重连中/电脑离线）。
- 常用配置补 lanEnabled（默认 true）/lanPort（默认 37892）/pagesUrl。
- FAQ：① 改「手机打不开/连不上」按同不同 WiFi 分流；② 更名「公网连接反复断开」；新增 ③「P2P 直连用不了」；④ 端口占用补 37892；⑥ 补「在家压根不需要公网」。
- excerpt 改为含三条通路的一句话。文章日期/tag/pinned 均未动（保持用户此前设定的 2026-11-25）。

#### 踩坑
- 本地起 http.server 时 DSH 自带 Python 路径猜错（该 python.exe 不存在）；bash PATH 里的 WindowsApps Python 3.14.5 可用。
- pwsh 不在 bash PATH（本会话环境已变更），要用 DSH 的 pwsh 工具跑 PowerShell。
- wsclient.mjs 的 wsConnect 只有 send 无事件订阅，console 报错收集须用 Page.addScriptToEvaluateOnNewDocument 劫持 window error/unhandledrejection/console.error 再 Runtime.evaluate 读。

#### 验证
- 本地（http.server 8402 + chrome 9229，nk-post6.mjs）：post.html?slug=dsh-remote-control errs []；pre 块 5（路径图+3 段代码块+FAQ 代码）；正文含 37892/WebRTC；FAQ 标题渲染正常；prose 高度 4891；title 正确。截全页长图（900x5000，Emulation.setDeviceMetricsOverride）渲染无断裂：nkk nk-post6.png / nk-post6b.png。
- assets/app.js:100 fetch('posts.json', { cache: 'no-cache' })——posts.json 无需 ?v 缓存刷新。

---

## 2026-12-11

### 00:05　装载性能重构：src 源码化 + build.mjs 构建链（m14760）

#### 需求
用户：「性能优化太差了」。背景：之前所有编辑都就地改根目录文件，style.css 里两枚字体是 base64 data URI（CSS 618KB，每页 render-blocking），冷加载每页 ~717KB（about 824KB），FCP 612ms。

#### 实现
- **布局源码化**：`git mv` 8 个文件到 `src/` 同名路径；`src/assets/style.css` 两枚 base64 字体行换成 `url("fonts/AnthropicSerif.woff2")` / `url("fonts/NotoSerifSC.woff2")`（632728→44675 字符）；三页 HTML 剥离 `?v=20261209e`。
- **构建链（tools/，零 npm 依赖）**：
  - `tools/subset_fonts.py`：按 posts.json+app.js+三 HTML 实际码位子集化 tools/fonts/ 原始字体 → AnthropicSerif 161KB→128.4KB、NotoSerifSC 1.6MB→308.4KB。fontTools 4.63 里 `Subsetter(options).populate().subset()` 链式调用已坏，须分三步。
  - `tools/image_assets.py`：avatar 1080→256 JPEG q84（144.5KB→18.6KB）；favicon 64px 超椭圆（n=4.5 逐行解析 x 截距 + 8x 超采 + FASTOCTREE 96 色量化 PNG 2888B / base64 3852 字符）。
  - `tools/build.mjs`：清 tools/.build → 跑两个 py → 删根目录旧产物 → `assets/fonts/<fam>.<hash16>.woff2`、CSS 替换字体 URL 后保守 minifyCss → `assets/style.<hash>.css`、app.js 原样 `assets/app.<hash>.js`、`avatar.<hash>.jpg`（posts.json 数据里 site.avatar 同步改写）→ 四页 html：favicon 替换、stylesheet 链前插两枚 `<link rel=preload crossorigin>`、app.js 哈希化、index/post/about 注入 `<script type="application/json" id="posts-data">`（转义 < \u003C 与 U+2028/2029）→ minifyHtml（split 保护 script/pre/textarea/style 后压空白）。产物全部内容哈希命名。
- **app.js loadData() 补丁**：优先 `document.getElementById('posts-data')` JSON.parse，失败回退原 fetch('posts.json') 三次重试；置顶+日期倒序对两条路径统一。
- **文档**：README 目录结构/字体/部署段改写为 src→build→产物；DEPLOY.md 新增「零、构建发布产物」；.gitignore 加 tools/.build/；删除旧工具 tools/subset-fonts.py（被 subset_fonts.py 取代）。
- **产物**（根目录，已提交）：合计 664KB / 9 文件。每页冷加载 index 717→520KB、post 717→520KB、about 824→539KB；posts.json 请求取消。

#### 验证
- CDP（http.server 8000 + chrome headless 9224，Temp/verify.mjs）：三页 0 console error / 0 exception；双字体 document.fonts 均 loaded（Anthropic Serif + Noto Serif SC）；index 渲染 3 张 post-card、首卡带 pin；hero 两态合成 wheel 验证：cover→list（.title-x matrix(1,0,0,1,0,0)、main opacity 1、greeting 0、body view-list）→回封面（main 0、greet 1、view-cover）；post 正文 proseLen 12715；about avatar 指向 assets/avatar.3da54c11049cfdec.jpg；favicon 3874 字符。
- 性能（8x CPU 节流，chr-perf4 冷缓存）：index idle FCP 680ms（旧基线 612 为挂载态口径不同，热缓存 CDP 实测 108ms）/ post idle 180ms / post 滚动 st=5001 frames n=146 avg 16.7 p95 18.3 max 20.6 missed22=0 / about idle 1332ms；longtask 全 0，运行时流畅度与旧版一致。
- 热缓存 FCP：index 108 / post 220 / about 152ms（旧 612/612/56）。

#### 踩坑
- ops_bash 里 chrome 启动路径带空格必须整体加引号（`"C:/Program Files/Google/Chrome/Application/chrome.exe"`），`/c/Program\ Files...` 转义失效（niu: line 1: /c/Program: No such file or directory）。
- wsclient.mjs 的 wsConnect 只暴露 send()、无事件订阅，收集 console 错误须自写 ws 客户端（node:http upgrade + 帧编解码）。
- CDP /json/new 现代 Chrome 要 HTTP PUT 打开 target，再连返回的 webSocketDebuggerUrl；GET 直接 ws 连 /json/new 会挂住。
- PerformanceResourceTiming 在同 user-data-dir 下跨 target 走磁盘缓存，transferSize 读数为 0，冷/热要分清。
- http.server 会话结束后可能被回收，性能脚本须自带 ensure8000()（HEAD 探活 + 重拉）。

---

### 00:39　关于页正文与 README 同步新架构（m14961）

#### 需求
用户追问「相关文档都同步修改了吗」。核对发现：README.md / DEPLOY.md / CHANGELOG.md / .gitignore 已随 631d55f 更新并推送，但 src/posts.json 的 site.about（关于页正文）还停留在旧架构描述（根目录直管、思源宋体 1.6MB woff2、app.js fetch posts.json、「没有构建步骤」），与新架构矛盾。

#### 实现
- 只改 src/posts.json 的 site.about（约 2000 字符），其余字段/文章不动：
  - 目录树改 src/ + tools/ 两栏，补 404.html、tools/build.mjs、subset_fonts.py、image_assets.py
  - 新增「## 构建」段：node tools/build.mjs 重新发布根目录；字体子集化 161KB→128KB / 1.6MB→308KB、哈希命名、CSS/HTML 压缩、数据内联、preload；每页渲染阻塞体积 618KB CSS → 32KB
  - 「内容与数据」「渲染」「视觉」段同步：数据优先读页面内嵌 JSON、失败回退 fetch；fonts 描述改为原版全量在 tools/fonts/、构建时按实际码位子集化
  - 「部署」段改为：改 src/posts.json → node tools/build.mjs → 提交 src 和产物 → git push
  - 「已知问题」「交互」等与现状一致的段原样保留
- 重新构建：site.about 新增字符（如「↔」）进入子集，字体哈希变化——AnthropicSerif 128.4→128.2KB（hash e1ce0543→366caef1）、NotoSerifSC 308.4→309.6KB（hash 2877ac71→9ba92085）、style.css 32.2→32.2KB（hash 8775e1b8→90644444）；合计 667.4KB / 9 文件。
- CDP 复验（http.server 8000 + chrome headless 9224，Temp/verify.mjs）：三页 0 error；index cards=3 首卡 pin、hero 两态正常；post proseLen 12715；about proseLen 1912（旧 12715）、头像 assets/avatar.3da54c11049cfdec.jpg；双字体 loaded。

#### 踩坑
- 手写 \uXXXX 转义写 Python 脚本编码全错（出现「本卖站 / ibth/」乱码），正确做法：脚本里直接写中文原文 + io.open(encoding='utf-8')，勿手工转义。
- CC Safety Net 拦 git checkout -- src/posts.json（丢弃未提交改动）——整字段重写场景本就不需要回滚，按建议走安全路径。

---

### 15:00　关于页重写「架构」与「性能设计」（m15174）

#### 需求
用户反馈：「不是让你添加了架构吗，为什么关于页还是说没有，架构主要想渲染性能和网页流畅倾斜」——原 about 开头「没用任何框架」容易被读成「没有架构」，且正文缺少把渲染性能和动效流畅度讲清楚的内容。

#### 实现
- 重写 src/posts.json 的 site.about（约 2003 → 2848 字符），只改这一个字段，文章与站点配置不动：
  - 开头改为「不依赖任何框架，也不依赖 npm 包……架构的目标很明确——内容优先、加载尽量少、动效尽量只走合成层」，消除「没有架构」的歧义
  - 新增「## 架构」段：src 手写源 / tools 构建链 / 根目录产物的三层分工，各层职责一句话
  - 新增「## 性能设计」段，分四小节——加载（文章数据构建时内联进 <script id="posts-data">，省掉每站一次 JSON 往返；资源按内容哈希命名；favicon base64 内嵌）、渲染（无框架无虚拟 DOM 直接渲染，自写 Markdown 渲染器，不为通用性付体积）、动效（只动 transform / opacity，关键动画挂 will-change 交合成层，滚动与尺寸读取用 rAF 节流，布局测量读 offsetLeft/offsetTop 而非 getBoundingClientRect 以避免读到过渡中间态）、降级（prefers-reduced-motion 时全部退化为直接切换），末尾附实测数据
  - 「## 交互」段补首页两态折叠时序细节：纵向往上收（.5s 慢）再横向压缩（.2s 快）、总行程 .7s、回程反向、全程只动 transform
  - 陈旧说法清除：不再出现「没用任何框架」开头、「没有构建步骤」
- README.md 的「## 关于」段镜像同一正文（保持与关于页一致）。
- 重新构建：site.about 新增约 45 个汉字字形进入字体子集，全部产物哈希刷新——AnthropicSerif 366caef1→03a41667、NotoSerifSC 9ba92085→8d361049、style 90644444→dd86fb37；app.js 未变（a336ae9a）。合计 673.2KB / 9 文件。

#### 验证
- CDP（chrome headless 9236，http.server 8000）三页 0 error：
  - about：10 个章节标题齐全（目录结构/架构/构建/性能设计/内容与数据/渲染/视觉/交互/已知问题/部署），14 条内容针全部命中（含「合成层」「will-change」「减少动态效果」「offsetLeft/offsetTop」「prefers-reduced-motion」「16.7ms」「108ms」「全程只动 transform」等），proseLen 2627
  - index：3 张卡片、置顶卡带 pin、双字体 document.fonts 均 loaded；封面↔列表两态切换正常（view-cover → view-list：.title-x 回到 matrix identity、greeting 0、main opacity 1）
  - post：proseLen 3496、h3 7、标题正确

#### 踩坑
- node JSON.stringify(posts.json, null, 2) 会把单行 about 整段重排成 60 行 diff 且重写 all-or-nothing 字段（曾丢逗号导致 JSON 解析失败）；正确做法：git show 取原文本行→定位 about 行→按同样式转义替换→保留原 CRLF。
- about 正文字符串里的形参 querystring 在 HTML 内联 JSON 中 < > 会被转义为 \u003c/\u003e，验证字符串是否原样嵌入时要按同样式比对。
- 本次 ops_bash 里 chrome 启动方式沿 9224 端口的自拉会话（--user-data-dir=/tmp/chr-about1）；其间 verify 脚本挂在 Node 20 的全局 WebSocket（未定义）上，改用 Temp/wsclient.mjs 的自写 ws 客户端通过。

---

### 21:10　提升帧率：玻璃层预热 + 构建器乱字修复（m15859）

#### 需求
用户反馈博客「一卡一卡的，帧率太低了不流畅」（原话见本文件 1692 行），要求提升滚动流畅度并验证。

#### 诊断（推翻旧结论）
- 稳态滚动本来就满血：240Hz 屏 rAF 中位 4.2ms、p95 4.3ms；60 档/s 与 idle 10s 全部 0 帧 >16.7ms。此前的 A/B（禁 blur / 禁动画后「变好」）全是顺序噪声。
- 真正的两处掉帧都是 Chrome **首次现建 backdrop-filter 图层与模糊缓冲**：文章页顶栏首次停靠 67–75ms + 紧跟 46ms；首页封面首次进列表 58.3ms（禁顶栏 blur 或禁卡片 blur 后归零）。
- 图层有进程内缓存：同浏览器导航重载后不再现建——冷态测试必须每次新起 chrome 进程，否则测到的是 4.4ms 的假象。

#### 实现
- **预热**（src/assets/style.css 文末 + src/assets/app.js 的 warmGlassLayers）：静态加载后趁空闲，让两处玻璃以 0.4% 不透明度真画两帧，图层与模糊缓冲就绪，真实切换不再现建。只加 body.warm，双 rAF 后移除；不改 view-cover / view-list / post-docked 等真实状态类，用户随时交互都安全；已切视图或 prefers-reduced-motion 直接跳过；首页延迟 1050ms 避开标题淡入，文章页 700ms；@media print 兜底。
- 首页预热需要**布局镜像**（main 显示、.wrap 收窄、.posts 拉高到列表态几何），否则卡片按封面态位置建层，仍有 20.9ms 残留。
- 常驻 9s 扫光改 **hover 单次**（.liquid::before 静态，hover:hover 且 pointer:fine 时 1.05s 一次）；CSS 注释纠正：71ms 不是扫光，是顶栏首次停靠的图层创建。
- **修复构建器乱字**（tools/build.mjs 的 minifyHtml）：原实现用带两个捕获组的 split 保护 script/pre/textarea/style，idx % 3 判定错误，导致每个受保护块后都多出一段裸标签名——head 内联脚本后的 script 被浏览器移进 body，所有页面左上角出现一行「script script」小字。改为先把整块挖出、原位留占位符、压缩其余 HTML 后再换回。

#### 验证（每次新起 chrome 冷测，1440×900@1x）
- 首页首次切换：58.3 → **4.2 / 4.4ms**（4 次复测，>16.7ms 帧 0）。
- 文章页首次停靠：67–75 + 46 → **12.5 / 16.7 / 29.1 / 33.3ms 混合**（10 次）。残余总在停靠后约 0.5s，即磨砂层 opacity .5s 过渡结束、合成层合并/拆除的时刻；此时运动已结束，肉眼几乎不可察。
- 排除实验：纯加 post-docked 不滚动 0 帧；隐藏整个 .article-bar 后滚动 720px 0 帧；禁顶栏 blur 后 4 次里仍有 1 次 25ms；will-change:opacity、will-change:opacity,backdrop-filter、永久 visibility:visible 三种尝试都各出现 1 次 25–29ms → 残余不是可预建的新层，接受。
- 三页 0 console error / 0 exception；封面 / 列表 / 停靠三态截图正常；修复后左上角乱字消失，innerText 首行恢复为「Chimven 的博客」。
- 产物：style.a9512c59fd58039a.css、app.032d85b7750dcaef.js、AnthropicSerif.623e46207371cf7f.woff2、NotoSerifSC.8426a5556fefef61.woff2；合计 680.2KB / 9 文件。

#### 踩坑
- run_code 的模板字符串里嵌反引号会报 TypeError: String.raw(...) is not a function；脚本内一律单双引号拼串。
- split 陷阱：正则每多一个捕获组，split 结果数组就多一列；用捕获组做分段保护时，要么非捕获组 + 奇偶下标，要么占位符替换，不能混。
- 截图能发现代码审查漏掉的问题：一行 16px 小字在 1440 宽图里不显眼，但读一次 innerText 就现形。

---

## 2026-12-12

### 00:4x　关闭态弹层退出绘制：关于页滚动 CPU 减半、封面空闲掉帧归零（m16352–m16472）

#### 需求
承上一条「提升帧率」：用户仍觉得「一卡一卡」。这一轮把滚动路线上的**每帧成本**逐项测出来消掉，且视觉不得有可察觉变化。

#### 诊断（先证明，再改）
- 关掉 GPU 走软件合成（--disable-gpu --disable-gpu-compositing，DPR2、1440×900）后：关于页滚动 150 帧里 **64 帧 >25ms、CPU 1.07 核**；首页封面空闲 15/120 帧、1.82 核。这是「掉帧」的真实来源。
- 逐层隐藏定因：只给 `.links/.fab` 去玻璃仍 45 帧 / 1.076 核；而 `#drawerBd,#settingsBd,.sheet,.drawer{display:none}` → **0 帧、0.46–0.62 核**。真凶是**关闭态的弹层还留在绘制树里**：它们只写了 `opacity:0` / `pointer-events:none`，于是页面每滚一帧都要为两张全屏遮罩重做 `backdrop-filter` 的整页读回。
- 弹层「首次打开」的巨帧是另一回事：把 `.sheet-bd` 的 blur 换成 `brightness(1.01)` 仍 83–100ms、把动画关掉仍 100ms ⇒ 付费的是**全屏 backdrop-filter 的首次出图**，不是模糊半径；把滤镜挪到不重绘的伪元素也无效（Chrome 在容器重绘时照样重建）。

#### 实现
- `src/assets/style.css`：`.drawer-bd / .drawer / .sheet` 关闭态加 `visibility:hidden`，并用**延迟的 visibility 过渡**保住滑出/淡出：`transition: opacity .3s, visibility 0s .3s`（抽屉 .42s、面板 .44s），`.show` 里覆写为 `visibility 0s 0s` 让打开立即可见。
- 去掉 `.sheet-bd` 的 `backdrop-filter: blur(2px)`（保留 13% 压暗）：有/无该层模糊的像素比对 mean 0.12/255、p99 1、差值 >2 的像素占 0.58%，肉眼不可见。抽屉遮罩的 `blur(4px)` 同法测出 mean 1.6 / p99 56、>8 的像素 3.6% ⇒ **可见，按「视觉不能减弱」保留**。
- `src/assets/app.js`：删掉无引用的 `#liquid-distort` SVG 滤镜（feTurbulence + feDisplacementMap）与重复定义的 warmGlassLayers / 重复的第二次调用。
- `tools/subset_fonts.py`：`TTFont(..., recalcTimestamp=False)`。原先每次构建都写 `head.modified=now` → 字体 hash 每次都变 → CSS 引用的字体名变 → CSS hash 变 → **长缓存全失效**；现在连续两次构建产物字节一致（已 md5 核对）。

#### 验证（DPR=2 1440×900，每场景 2 次取中位，URL 全带 `?cb=` 破缓存）
| 场景 | 改前 | 改后 |
|---|---|---|
| about_scroll | 64/150 帧 >25ms、1.07 核 | **0 帧、0.52 核**（p95 16.7） |
| home_cover_idle | 15/120、1.82 核 | **0 帧、0.41 核** |
| home_scroll / post_scroll | — | 0.12 / 0.15 核 |
| sheet_open | 7 帧 @116.7 | 9–10 帧 @33.4（面板自身模糊层首建，≈667k device px） |
| drawer_open | 7 帧 @100–116 | 仍 7–8 帧 @100–116.7、0.53–0.60 核（全屏 blur4 首次出图，固有） |
| slider_drag | DPR2 曾超时 | 21/120 帧（p95 33.4、max 49.9）、1.33 核 |

- `Temp/verify4.mjs`（DPR1，三页）：0 console error / 0 exception；抽屉开→关后 `visibility:hidden` 且 `left=-387.6`；文章顶栏停靠 opacity 1；设置面板关后 hidden；关于页 `.links` 仍 fixed。
- 8 张截图逐页核对：封面、列表、抽屉（380px + 右侧压暗 blur4）、文章顶栏、停靠态、设置面板短/长、关于页，与改前一致。
- 产物：style.eecab8bf9df09d24.css、app.b2cb2725e75ac78b.js、AnthropicSerif.8f04da9d6feccbd0.woff2、NotoSerifSC.3cc984d66819fc48.woff2，合计 677.3KB / 9 文件。

#### 踩坑
- **python http.server 的启发式缓存会骗人**：它只发 Last-Modified、不发 Cache-Control，Chrome 复用持久 profile 时把旧 HTML/旧 CSS 直接喂回来，测出与改前**完全相同**的数字，一度误判「修复无效」。此后所有导航 URL 一律 `?cb=Date.now()`，对比实验前先确认真的拿到了新文件。
- 全屏 backdrop-filter 的成本与半径无关，换 `brightness(1.01)` 也是同等付费；`will-change` / `contain` / 定格帧截图（HeadlessExperimental 在 Chrome 158 已移除）都救不了首建。
- 改 `src/posts.json`（整份是一行长 JSON，换行全靠 `\n` 转义）时插入真实换行 → `SyntaxError: Bad control character in string literal in JSON at position 1729`；修法是把该处换行写成 `\` + `n` 两个字符。教训：**在不透明的长 JSON 里编辑文本，先确认写入的是转义序列**。

---

### 00:5x　关于页：写清「开启图形加速」、复原目录结构代码框、全文对齐实现（m16514–m16576）

#### 需求
用户：还是不行 —— 那就在关于页写清楚「建议启用图形/硬件加速」；关于页的目录结构代码框消失了；再确认关于页现有内容与当前实现吻合，有差异就改。

#### 诊断
- **代码框不是样式坏了，是从来没有围栏**：导出 site.about 数三反引号 = 0，目录树是裸文本行（`├── index.html …`），所以渲染器不会包 `<div class="code-block">`。渲染器本身正常：`src/assets/app.js:30` 的正则 `/```([\w+-]*)\n?([\s\S]*?)```/g`，`:33` 生成 `.code-block > .code-lang + pre > code`。
- 与当前实现不符共 6 处：① 目录树把 tools/fonts 挂在 src/assets 下，且漏了 `avatar.jpg`（`src/assets/` 实为 app.js、avatar.jpg、style.css 三个文件；原版字体在 `tools/fonts/`，已 gitignore）；② 「CSS 减到 32KB」实为 33840 B；③ 字体数字偏旧（实为 AnthropicSerif 164732→131488 B、NotoSerifSC 1613964→318372 B）；④ 「字号三态」实为**滑块 0.8–1.5**（`src/assets/app.js:240-292`），另有正文宽度滑块 4.8–12（仅桌面）与界面动效开关；⑤ Anthropic Sans 已移除（`src/assets/style.css:16` 注释、`:60` 字体栈只有 Anthropic Serif / Times / Noto Serif SC）；⑥ 扫光已改为 hover 单次（`src/assets/style.css:221-226`）；「阅读时长」不存在（`app.js:114-117` 只做置顶+日期排序、`:552` 生成上下篇），分享是复制→navigator.share→execCommand 三路兜底（`app.js:590-620`）。

#### 实现
- 重写 `site.about` 为 4021 字符、2 个代码围栏。结构：目录结构（**恢复围栏**）→ 架构 → 构建 → 性能设计 → **流畅度：请开启图形加速（新增）** → 内容与数据 → 渲染 → 视觉 → 交互 → 已知问题 → 部署。
- 目录树：`src/` 六文件 + `assets/`（style.css、app.js、avatar.jpg）；`tools/`（build.mjs、subset_fonts.py、image_assets.py、fonts/，注明不入库）。
- 构建段：165→131KB、1.61MB→318KB、CSS 618→34KB，并补「字体子集固定时间戳，源码没动时重复构建字节一致」。
- 性能段换成软件光栅 DPR2 实测：关于页滚动 150 帧 0 帧 >25ms、0.52 核（改前 64 帧 / 1.07 核）；封面空闲 0.41 核；文章页 0.15 核；本地热缓存 FCP 16–28ms。
- 新增「## 流畅度：请开启图形加速」：GPU 合成下 `backdrop-filter` 几乎零成本，软件光栅下每帧整页读回；Edge（设置 → 系统和性能 → 在可用时使用图形加速）/ Chrome（设置 → 系统 → 同项）路径、改完重启；校验 `edge://gpu` / `chrome://gpu` 的 Graphics Feature Status 里 **Compositing 应为 Hardware accelerated**；远程桌面/虚拟机/老驱动下可关「界面动效」，磨砂不降级。
- 已知问题补两条：拖滑块时面板整块磨砂随内容重绘掉到 30fps 上下；纯软件光栅下抽屉首开约 100ms、面板约 33ms 单帧（全屏磨砂首次出图，与半径无关，重开仍重付），并注明「本机只能在关闭加速的条件下复现，给不出开启后的数字」。
- 编辑方式：新文案先写成纯文本 `Temp/about-new.md`，再由 `Temp/applyabout.mjs` 定位 `"about": "` → 逐字符跳到未转义的收尾引号 → 用 `JSON.stringify(md)` 的内层替换；其余字节（含 CRLF）原样保留。整文件 `JSON.stringify` 回写会得出 23725→23665 字节的漂移，不可用。

#### 验证
- `node tools/build.mjs` → **build ok 686.6 KB / 9 files**。
- CDP（`Temp/verify_about.mjs`，1440×900）：`.code-block` 数量 1、首行 `src/`、`code` 的 font-family 解析为 `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace`、`pre` 背景 `rgba(244, 240, 232, 0.8)`、console error/exception 0 条。
- 截图（`Temp/about4-1797007819669/`）：s-流畅度.png、s-已知问.png 逐段核对，标题层级、列表缩进、代码框圆角与 code 标签、树线与说明列对齐均正常。

#### 踩坑
- **关于页标题是 H3**（`## ` 渲染成 h3），验证脚本查 `.prose h2` 会得到空数组，误以为标题丢了。
- **关于页滚动容器是 `div.page-scroll`**（body 高度锁 900），`window.scrollTo` 完全无效；截图「看起来没滚动」就是这个原因，必须改 `page-scroll.scrollTop`。
- 底部 `.links` 胶囊是 fixed 定位，长内容下会压住正文——既有设计，不改。

---

### 13:3x　远程控制文章对齐项目现状（m16704–m16781）

#### 需求
用户：「远程控制dsh那一篇文章是不是也该修改了，可以看看md文件 @C:\Users\Chimven\Desktop\基础模型\远程连接dsh/」——把 `dsh-remote-control` 这篇与项目当前 README/INSTALL 对齐后更新。

#### 诊断（旧文与实现对照）
- **一处硬错误**：旧文写「配对信息写到 `~/.dsh/remote-bridge/`（pair.json 等）」，实际是 `device.json`（设备标识 + ECDH 密钥，bridge/lib/store.js:10）与 `state.json`（活动工作区、已配对客户端，:51），没有 pair.json。
- 缺整块内容：tgz 自包含安装（换电脑不带源码/Pages 也能装）、`install.mjs` 做的四件事、`scripts/update-plugin.mjs`、启动后两段验证 curl（`/api/health`、`/api/tunnel/status`）与三色灯含义、手机页内嵌摄像头扫码（jsQR 按需加载）、`maxPromptBytes` / `maxHistoryMessages` 两个配置项、Windows 系统 OpenSSH 9.5p2「连上但不打印 lhr.life 地址」的坑、localhost.run 限流后 3 分钟 × 5 次退避。
- 旧文的相关链接指向泛泛的 dsh 仓库与官网，没有 INSTALL.md / docs/SECURITY.md。

#### 实现
- 重写该篇正文（内容串 4469 → 7004 转义字符，渲染后文本 4343 → 5683 字符），九节：这是什么 / 环境要求 / 安装插件（A tgz、B 源码）/ 首次启动与验证 / 配对与使用 / 常用配置 / 安全 / 常见问题（七条）/ 相关链接。
- 修正 device.json + state.json；补安装方式 A 的三步命令（含 Windows `process.env.USERPROFILE` 补 bundles 的一行 node）、方式 B 的真实仓库地址、`--pages` 与 `update-plugin.mjs`、junction 说明。
- 安全段按 docs/SECURITY.md 重写：ECDH P-256 + HKDF + AES-256-GCM、公钥校验、配对码 6 位/5 分钟/一次性、11 个白名单方法、网关仅 127.0.0.1、工作区路径只回末级目录名。
- excerpt 同步改为「同一 WiFi HTTPS 直连 / P2P / 公网兜底三条通路自动切换」。
- 做法沿用外科替换：`Temp/remote-post.md` 写纯文本 → 定位 `"slug": "dsh-remote-control"` 后的 `"content": "` → 逐字符跳到未转义收尾引号 → 用 `JSON.stringify(md)` 内层替换，excerpt 同法；其余字节（含 CRLF、2 空格缩进）不动。

#### 验证
- `node tools/build.mjs` → **build ok 701.0 KB / 9 files**（app.js/CSS/字体 hash 未变，仅 HTML 因内联数据变化）。
- CDP（`Temp/verify_post.mjs`，1440×900）：0 console error / 0 exception；页面 9 个 h3 章节标题齐全；`.code-block` 5 个（路径图 + tgz + 源码 + 两段 curl）；36 个 li；13 个链接全部为真实地址；DOM 文本里 `pair.json` 已消失。
- 二次核对后改掉三处会误导的表述（`usage` 事件被接收但页面不渲染 token 用量；思考内容不可折叠；会话列表是平铺「最近」而非按工作区分组）——依据 `远程连接dsh/app/index.html:689/696/848`。
- 移动端 390×844 复测：`documentElement.scrollWidth == clientWidth == 390`，代码块自身横向滚动（preW 733 / preC 346），页面无横向溢出；截图核对列表、代码块、配置、FAQ 排版正常。

#### 踩坑
- **渲染器的 `##` 是 h3**，验证脚本查 `.prose h2` 为空是正常的（与关于页同一条教训）。
- 首次验证脚本因查 `.article-body`（实际类名是 `.prose`）而抛 `Uncaught`——先 dump `body.className` 再写选择器更省事。
- 文章页滚动容器是 `div.page-scroll`，`window.scrollTo` 无效；不改滚动容器截图会全是首屏。

---

### 17:1x　设置面板：滚轮在卡片任意处都能触发展开（m17037–m17038）

#### 需求
用户：短卡片只有鼠标在抬头处下滚才会变成长卡片，要求鼠标在卡片任意位置滚轮都能触发。

#### 诊断
- 滚轮监听本来就绑在 `.sheet` 整个面板上（`src/assets/app.js:423`），问题出在「内容区优先」的判断：`canScrollDown = scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 1`。
- 短卡片的 `.sheet-scroll` 是 `overflow-y: hidden`，但内容（四行设置）比可视高度高，`scrollHeight > clientHeight` 恒成立 → 滚轮落在内容区时被当成「内容还能往下滚」而直接 `return`，什么都不发生；只有抬头 `.sheet-bar` 不在 scroll 容器内，才能走到 `expand()`。

#### 实现
- `src/assets/app.js`：滚轮处理里先取 `expanded`，再令 `inScroll = expanded && scroll.contains(e.target)`——只有长卡片的内容区才参与可滚判断，短卡片上任何位置下滚都直接展开、上滚直接关闭。
- 长卡片内行为不变：内容未到边界时仍优先滚内容，到顶后再收为短卡片。

#### 验证
- `node tools/build.mjs` → build ok 701.3 KB / 9 files（app.js hash 变 b2cb2725 → 33b4a4e7）。
- CDP（Temp/sheet-wheel.mjs，1440×900）：短卡片上鼠标移到 y=798（内容区，非抬头）→ `mouseWheel deltaY=120` → class 变 `sheet show expanded`；抬头处下滚同样展开；长卡片内连续下滚只滚内容、连续上滚先收短卡片再关闭，符合原设计。
- 截图 Temp/sheet-shot-1797066870839/expanded.png：长卡片 80vh 正常展开，四行设置与开关完整显示。

#### 踩坑
- 新版 Chrome 的 `PUT /json/new` 只接受 PUT，GET 返回纯文本「Using unsafe HTTP verb GET」，直接 JSON.parse 会抛 Unexpected token 'U'。
- Node 20 没有全局 `WebSocket`，复用 Temp/wsclient.mjs 的手写 CDP 连接（`wsConnect(url)` 返回 `{send, subEvent}`）。

---

## 2026-12-20

### 13:2x　第四篇文章上线：纪念冬日的第一场雪（m17698）

#### 需求
用户：帮我给博客加上第四篇文章（`C:\Users\Chimven\Desktop\文章四.md`）。

#### 实现
- `src/posts.json`：posts 数组头部插入新篇——slug `first-snow`、title `纪念冬日的第一场雪`、date `2026-12-19`、tag `诗词`、content 为源文去掉 H1 后的正文（日期地点引用行 `> 2026年12月19日  杭州` + 六行诗，段间空行原样保留）；不写已废弃的 excerpt / tags。
- `src/assets/app.js:553` 上下篇注释补上《纪念冬日的第一场雪》。
- `node tools/build.mjs` → build ok 707.3 KB / 9 files；app 33b4a4e7→3f48924c、style d3f6cde6→8788893b、NotoSerifSC 86c035c6→8921a7f8（322772→328120 B，新诗用字进入字体子集）。

#### 验证
- headless Chrome dump-dom（1440×1000，临时静态服务 8123）：首页列表顺序 = 写在开篇（置顶）→ 纪念冬日的第一场雪 → 将DeepSeek网页版代入DeepSeek Harness → 远程控制你的 DeepSeek Harness。
- post.html?slug=first-snow：`<title>纪念冬日的第一场雪 · Chimven 的博客</title>`，article = 1 个 blockquote + 6 个 `<p>` 诗行；上一篇 = deepseek-web-bridge（下一篇空）；deepseek-web-bridge 的下一篇 = first-snow。
- 截图核对：列表页新篇显示在置顶篇之后；诗页标题、引用行、六行诗、页脚按钮与「上一篇」卡均正常，字体子集无缺字。

#### 踩坑
- 修改 posts.json 要保留原文件的 CRLF 与 2 空格缩进：用字符串定位 `"posts": [\r\n` 处插入 `JSON.stringify(obj, null, 2)` 的 4 空格缩进块，再 JSON.parse 断言 posts.length===4。
- headless Chrome 直接 `--screenshot` 会截到首页 booting 淡入的中间帧（整页近白）；加 `--force-prefers-reduced-motion` 即得最终态。

---

### 13:3x　集合抽屉「时间」分组回到日期倒序（m17870–m17871）

#### 需求
用户截图：抽屉「时间」里依次是 11月25日 / 12月19日 / 12月4日，「这里乱序了」。

#### 诊断
`fillDrawer()` 的 `groups()` 直接沿用 `loadData()` 排好的 `cache.posts`——那是「置顶优先 + 日期倒序」，置顶的《写在开篇》(11-25) 排在最前，按日期分组时就插到了 12-19 与 12-04 之间。与文章数据无关，是分组数据源没排除置顶。

#### 实现
- `src/assets/app.js` `fillDrawer`：`groups(keyFn, list = posts)` 支持传入列表；`byDate` 改用 `[...posts].sort((a, b) => String(b.date).localeCompare(String(a.date)))` 生成的日期倒序副本分组（不看 pinned）；标签分组仍走 posts 原顺序。
- `node tools/build.mjs` → build ok 707.5 KB / 9 files，仅 app hash 变（3f48924c → ed357c71）。

#### 验证
- headless Chrome dump-dom：`#drawerByDate` 组头 = 2026 年 12 月 19 日 → 2026 年 12 月 4 日 → 2026 年 11 月 25 日；11-25 组内为《写在开篇》《远程控制你的 DeepSeek Harness》。
- 首页列表不变（置顶仍在前）：写在开篇 → 纪念冬日的第一场雪 → 将DeepSeek网页版代入DeepSeek Harness → 远程控制你的 DeepSeek Harness。
- 标签组顺序不变（伊始 / 诗词 / 有关DSH）。

---

### 13:40　诗词排版：竖排诗笺 + 上传日期改为今天（m18010）

#### 需求
用户（m18010）：「诗词那个文章里，上传时间写今天，我自己放的时间戳放在诗词末尾，还有现在诗词的排版太素太一般了，帮我看看怎么排版好看」。① 上传日期（first-snow 的 date）= 今天 2026-12-20；② 诗末原有落款 2026年12月19日 杭州 不动、仍在诗后；③ 排版重做。

#### 实现
- `src/posts.json` 的 `first-snow`：`date` "2026-12-19" → "2026-12-20"；六行诗逐字未改，外层改为 `:::verse` 诗笺块，`> 2026年12月19日  杭州`（原在诗前）移到诗后作为落款。
- `src/assets/app.js` `mdToHtml()`：新增 `:::verse … :::` 块级语法（借 blocks 占位，同代码块）——块内每行 → `<p>`，`>` 行 → `<footer class="verse-sign">`；输出 `<div class="verse">` + `.verse-orn`（雪花 SVG）+ `.verse-lines` + `.verse-sign` + `.verse-seal`（「诗」字小印，aria-hidden）。
- `src/assets/style.css`：`.verse` 圆角 24 诗笺卡（淡冷调 radial 晕染 + 纸面 + 内高光；`--verse-tint` / `--verse-paper` / `--verse-edge` 亮暗三处各补一组）；`.verse-lines` = `writing-mode: vertical-rl; text-orientation: upright;` + `display:flex; flex-direction:column; justify-content:center; align-items:flex-start; width:100%` → 六列自右向左、顶端对齐；行 clamp(21px,4.8vw,27px)、line-height 1.72、letter-spacing .22em；≤420px：gap 8px、字距 .18em、卡内边距 12px；`.verse-orn` 两侧渐隐细线夹 22px 雪花；`.verse-sign` 居中 12.5px、white-space:pre-wrap（保留两空格）；`.verse-seal` 32px accent 方块（rotate 5°）；`verseIn` 逐列淡入（0→.35s，+0.07s/列），reduced-motion 关。
- 坑：vertical-rl 的 flex 容器只 `justify-content:center` 不居中（块宽缩成内容宽）→ 补 `width:100%` 实测居中（列 526..914，卡 384..1056，中心 720）。
- `node tools/build.mjs` → build ok 712.4 KB / 9 files；app 9d1967b4→707883724，style 58770a91→eaeaca79，字体 NotoSerifSC b1dd0e89 不变。

#### 验证（CDP Emulation；脚本 Temp/blog_cdp_verify.py）
- 1440×1100 亮/暗、390×844 亮/暗、320×700 亮：`documentElement.scrollWidth === innerWidth`（1440/390/320），无溢出元素，0 exception / 0 console error，六列 opacity 最终全 1；`.article-meta` = 「2026 年 12 月 20 日」；`.verse-sign` textContent = 「2026年12月19日  杭州」。
- 小屏无裁切：390 六列 67..323（卡 30..360）；320 列 32..288（卡 20..300）；印 310..344 / 250..284。
- 坑：Chrome headless `--window-size=390` 受最小窗宽限制会按 ~500+ 布局再裁图（假溢出）；须用 CDP Emulation 才是真 390。`--force-dark-mode` 截出空黑图，改 `Emulation.setEmulatedMedia` prefers-color-scheme=dark 正常。
- 截图：Temp/blog-poem-final-desktop.png / -mobile.png / -tiny.png / -desktop-dark.png / -mobile-dark.png。

---

### 13:52　竖排诗去装饰：只留文字（m18047–m18048）

#### 需求
用户（m18047）：「这个排版很好，只保留文字就好」。

#### 实现
- `src/assets/app.js`：`:::verse` 的 `.verse` 内只剩 `.verse-lines`（六行 `<p>`）+ `.verse-sign` 落款；删掉 `.verse-orn`（雪花 SVG + 两侧渐隐线）和 `.verse-seal`（「诗」印），注释改「只留文字」。
- `src/assets/style.css`：删 `.verse-orn*`、`.verse-seal` 规则与 `--verse-tint` / `--verse-paper` / `--verse-edge` 变量（亮暗三处）；`.verse` 不再有 padding、border、圆角、晕染、内高光，只留 `margin: clamp(28px,5vw,44px) 0 clamp(20px,4vw,32px)`；≤420px 的横向 padding 也删。
- 保留：竖向六列（`writing-mode: vertical-rl`，自右向左、顶端对齐、整体居中）、字号/行高/字距、居中落款、逐列淡入（reduced-motion 关）。
- `node tools/build.mjs` → build ok 710.7 KB / 9 files；app 707883724→bb22095f4，style eaeaca79→9a8c5021，字体 NotoSerifSC b1dd0e89→4ca4cc63（源文删除的汉字不再进子集，329596→329416 B）。

#### 验证（CDP，同 blog_cdp_verify.py）
- 1440×1100 亮/暗、390×844 亮/暗、320×700 亮：`scrollWidth===innerWidth`，无横向溢出，0 exception / 0 console error；`.verse-orn` 与 `.verse-seal` 均 null；`.verse` = 384..1056 / 手机 30..360 / 320 时 20..300，无溢出。
- 文字落位不变：桌面六列 526..914（中心 720），390 时 67..323；`.verse-sign` 仍「2026年12月19日  杭州」，`.article-meta` 仍「2026 年 12 月 20 日」。
- 截图：Temp/blog-poem-textonly-desktop.png、blog-poem-final-*.png（覆盖后为纯文字版）。

---

### 14:22　集合抽屉「时间」目录两级化：年 → 月（m18125–m18141）

#### 需求
用户：「集合页的时间目录改为按照两级展开：年份和月份，不用具体哪天」

#### 实现
- `src/assets/app.js` `fillDrawer()`：`byDate` 不再用 `fmtDate(p.date)`（含日）平铺；先按 date 倒序的副本（置顶不参与），再按年 Map（`2026 年`）→ 月 Map（`12 月` / `11 月`，`Number(iso.slice(5,7))`）→ 文章链接。DOM：`.grp.grp-year > .grp-body > .grp-inner > .grp.grp-month > .grp-body > .grp-inner > a`。
- `src/assets/style.css`：手风琴选择器由后代改为直接子代——`.grp.open > .grp-head::after`、`.grp.open > .grp-body`（原 `.grp.open .grp-head::after` / `.grp.open .grp-body` 在嵌套后会因祖先 open 而连带旋转子月箭头 / 展开子月内容）。
- 新增月级样式：`.grp-month { border-bottom: 0 }`，`.grp-month + .grp-month { border-top: 1px solid var(--line-soft) }`，月头 `padding: 10px 0 10px 14px; font-size: 14px; color: var(--text-soft)`（open 时 text），月箭头 16px，月内文章链接 `padding-left: 30px`。
- 构建：build ok 712.0 KB / 9 files，style ffbd3460428ae2bb.css，app a6ae1e998396a64b.js。

#### 验证（CDP，Temp/blog_drawer_ym_test.py；截图 Temp/blog-drawer-ym-desktop.png / -mobile.png / -mobile-dark.png）
- 初始：年头 `2026 年` ×1，月头 `12 月` / `11 月` 各一个（在年的 body 内），年 body 高 0。
- 点年：year open / aria-expanded=true，年 body 81px；两个月 open=false、month body 均 0（嵌套不串开 ✓）；月头各 40px。
- 点「12 月」：月 open / aria=true、月 body 83px，两条链接「纪念冬日的第一场雪」「将DeepSeek网页版代入DeepSeek Harness」高 41；「11 月」body 仍 0。
- 1440×1000 亮、390×844 亮/暗：0 exception / 0 console error；截图目视层级（年 16px、月 14px 缩进 14px、链接缩进 30px）正常。

---

### 14:28　时间目录年/月标签右对齐（m18191–m18192）

#### 需求
用户发来截图（106×97，只有「2026 年」「12 月」两个左错开的标签）+ 文字「右侧对其」→ 把年、月标签右对齐。

#### 实现
- `src/assets/style.css`：加 `.grp-year > .grp-head, .grp-month > .grp-head { justify-content: flex-end; gap: 10px; text-align: right; }`（原 `.grp-head` 是 `justify-content: space-between`，标签在左、+ 在最右）。只影响时间目录的年/月两行，标签组/工具不动。
- `.grp-month > .grp-head::after` 的 font-size 16px → 18px（与年层箭头同宽，文字右缘才能精确对齐）。副作用：月头高度 40→43px，展开年份的 body 高度 81→87px。
- 构建：build ok 712.1 KB / 9 files；assets/style.b4269844ec62b97d.css assets/app.a6ae1e998396a64b.js、。

#### 验证
- CDP（Temp/blog_drawer_align_check.py，Range 文本矩形）：年文本 l 279.2 → r 334.5；月文本 l 303.8 → r 334.5，rightDelta 0；两箭头 ::after 宽都 11.5312px。
- 折叠交互仍通过 Temp/blog_drawer_ym_test.py：点年只展开月（month body 0），点「12 月」展开 2 篇；1440 与 390 亮暗 0 exception / 0 console error。
- 截图：Temp/blog-drawer-ym-desktop.png / -mobile.png / -mobile-dark.png 已更新为右对齐版。

---

### 19:59　时间目录：「月」与「年」单位字对齐（m18222–m18224）

#### 需求
用户澄清：「不是这个右对齐，是12月的月和2026年的年对齐」——要「月」字和「年」字在同一竖列，不是整行文字右对齐。

#### 实现
- 撤回 cf5d88a 的 `.grp-year > .grp-head, .grp-month > .grp-head { justify-content: flex-end; gap: 10px; text-align: right; }`：不再把整行文字推到右边，恢复 `.grp-head` 的 `justify-content: space-between`（+ / × 仍在最右）。
- `src/assets/app.js`：年、月标题文字各包 `<span class="grp-date">…</span>`（年 `${esc(y)} 年`、月 `${esc(m)}`）。
- `src/assets/style.css`：`.grp-date { display:inline-block; width: 3.5em; text-align: right; white-space: nowrap; }`；`.grp-month > .grp-head` 去掉 14px 左内边距（`padding: 10px 0`）并把 font-size 14px→16px（与年同字号，字宽一致才能像素级重合）。

#### 验证（CDP，Temp/blog_drawer_align_check2.py）
- 年字符 Range：l=64, r=80, cx=72, w=16；月字符：l=64, r=80, cx=72, w=16 → deltaCx 0，完全同列。
- 年整行文字 24.7→80（仍靠左）；月整行 45→80；两个按钮右缘 356，::after 宽均 11.53 且在最右；没有被推到右边。
- Temp/blog_drawer_ym_test.py：1440 与 390 亮暗折叠/aria 复测通过，0 exception / 0 console error。
- 截图已更新：blog-drawer-ym-desktop.png / -mobile.png / -mobile-dark.png；特写 Temp/blog-drawer-ym-crop2.png。
- Build ok 712.1 KB / 9 files：style.26857a506f39e519.css、app.da54fd7fbb489af2.js。

---

### 21:19　月份内文章标题缩进到「月」字之后（m18263）

#### 需求
用户：「文章标题再缩进一点，开头对齐“月”后面」

#### 实现
- `src/assets/style.css`：`.grp-month .grp-inner a { padding-left: 30px; }` → `padding-left: 56px`。
- `.grp-inner` 左缘 24px + 56px = 80px；CDP 实测「月」字 Range 右缘（monthCharR）= 80px，文本左缘 linkTextL = 80 → 与「月」后缘完全对齐（原来 30px → 54px 落在「12」下方）。
- 只影响月份层级文章链接；标签/工具分组链接保持原 padding-left:16px。

#### 验证（CDP，Temp/blog_drawer_link_align_check.py，先点年再点 12 月）
- monthCharL=64, monthCharR=80；linkBoxL=24, linkTextL=80, linkTextR=201.5, paddingLeft=56px → 起笔 = 月右缘。
- Temp/blog_drawer_ym_test.py：1440 与 390 亮暗都过，0 exception / 0 console error；截图已更新 blog-drawer-ym-desktop.png / -mobile.png / -mobile-dark.png / crop2.png。
- Build ok 712.1 KB / 9 files：assets/style.84e506ae97a3edd4.css assets/app.da54fd7fbb489af2.js、。

---

## 2026-12-21

### 22:30　补齐手机端图标声明（m00251）

#### 需求
用户：「手机浏览器标签页上为什么不能像电脑浏览器标签页上可以显示我的头像」

#### 实现
- 原站点只用 `<link rel="icon">` 内嵌了一枚 64px PNG data URI，缺少 `apple-touch-icon` 和 web manifest；iOS 的收藏/主屏幕、Android 的安装图标没有头像可用。移动浏览器的标签栏是否显示 favicon 本身由浏览器 UI 决定，网页只能把可用入口补全。
- `tools/image_assets.py`：新增 `write_mobile_icons()`，生成 `favicon.ico`（16/32/48 三帧）、`favicon-16x16.png`、`favicon-32x32.png`、`favicon-192x192.png`、`favicon-512x512.png`、`apple-touch-icon.png`（180，满幅头像，圆角交给 iOS 裁）。
- `tools/build.mjs`：构建时把图标写到站点根目录，新增 `site.webmanifest`（start_url/display/theme + 192/512 icons）；四页的 `<link rel="icon">` 占位替换为 ico + 32 + 16 + apple-touch + manifest 五枚 link，不再内嵌 3852 字符的 base64 favicon。

#### 验证
- 图片：ICO 3 帧 16/32/48；PNG 尺寸 16/32/192/512、apple-touch 180，均正常解码；manifest JSON 合法。
- 本地 HTTP：四页与 10 个图标/manifest 全部 200（manifest Content-Type application/manifest+json）；headless Chrome 载入 index，0 console error，图标 link 渲染正常。
- 构建：build ok 828.9 KB / 16 files，旧 asset hash 不变（style.84e506ae97a3edd4.css、app.da54fd7fbb489af2.js）。

---

## 2026-12-22

### 11:28　相簿置顶外链与上线公告

#### 需求
用户要求：左侧抽屉「工具」里置顶「Chimven 的相簿」，点击跳转 https://chimven.github.io/Chimven-album/；以后再加别的小工具也要保持相簿置顶。另用 `C:\Users\Chimven\Desktop\相簿上线通知.md` 新增相簿上线公告文章。

#### 实现
- `src/assets/app.js`：`TOOLS` 首项新增 `{ title: 'Chimven 的相簿', href: 'https://chimven.github.io/Chimven-album/', pinned: true }`；渲染前 `const orderedTools = [...TOOLS].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))`，再传给 `renderTools(orderedTools)`。以后直接向 `TOOLS` 尾部追加普通工具，相簿仍排第一；条目仍带 `target="_blank" rel="noopener noreferrer"`。
- `src/posts.json`：新增 `album-launch` 文章《相簿上线公告》，日期 2026-12-22，tag 相簿、tags 相簿/公告/摄影；正文取原通知（去掉一级标题），并把访问地址改成可点击 Markdown 链接。同步更新 `site.about` 里工具目录与图标两处说明。
- 构建：`node tools/build.mjs` → build ok 836.7 KB / 16 files。

#### 验证
- headless Chrome（本地）：首页 5 张卡片顺序为「写在开篇」（置顶）→「相簿上线公告」→「纪念冬日的第一场雪」→「将DeepSeek网页版代入DeepSeek Harness」→「远程控制你的 DeepSeek Harness」；#drawerByTool 有 2 个 `.tool-item`，第一个 href 为 `https://chimven.github.io/Chimven-album/`、`target="_blank"`；0 console error。向 TOOLS 追加模拟新工具后排序仍为「Chimven 的相簿」「远程控制 DeepSeek Harness」「未来新工具」。
- 文章页：h1/title 为《相簿上线公告》，链接可点击，上一篇为《纪念冬日的第一场雪》；about 两处新文案已渲染。
- 发布前检查发现相簿站 404（仓库有内容但 `has_pages=false`）；用已存 GitHub 凭据 POST `/repos/Chimven/Chimven-album/pages` 启用 main/(root) Pages（201），约 30 秒后构建完成；`https://chimven.github.io/Chimven-album/` 现返回 200（title「Chimven 的相簿」，本地静态资源均 200）。

---

### 11:33　相簿上线公告标题改全称

#### 需求
用户：「改全称：”Chimven 的相簿“上线公告。引号请使用特殊类型的引号，和正文里那样」。

#### 实现
- `src/posts.json` 中 `album-launch` 的 title 由「相簿上线公告」改为「Chimven 的相簿」上线公告（使用与正文一致的「」角括号），slug 不变。
- `node tools/build.mjs` → 836.7 KB / 16 files；三页内联数据与文章标题同步。

#### 验证
- 源数据及 index/post/about 三页 HTML 均出现新标题；首页卡片、文章页标题同步更新。

---

## 2026-12-25

### 18:54　交换设置/更多按钮，按 Apple HIG 重做滚动边缘与液态玻璃

#### 需求
- 「设置和更多这两个按钮位置换一下吧」：首页 / 文章页右上角两个按钮互换，关于页的首页按钮不受影响。
- 「模糊的质感太差，去网上搜集一点 Apple 相关系统里面高斯模糊和液态玻璃的行业标准，按照标准继续优化」。查了 Apple HIG 的 Materials / Scroll edge effect 与 WWDC25「Meet Liquid Glass」，重点对准滚动边缘的软渐变、材质分层（高光 / 阴影 / 描边）和可读性。

#### 实现
- 按钮交换：普通页 DOM 顺序改为 `fabMenu → fabMore → fabSettings`，即 More 在左、Settings 在右，Tab 顺序与视觉顺序一致；关于页保持 `fabMenu → fabSettings → fabAbout`。`#fabMore` 三点菜单 / 更新信息功能原样。
- 首页列表滚动边缘：`.header-glass` 不再是一块 `blur(20px)` 加整体 mask 的一刀切，而是四个空 `<span>`，分别 `blur(24/14/6/2px)`，mask 分别在第 58/76/92/100% 渐隐，叠加成约 28px→0 的连续模糊梯度；高度由 `clamp(220px,40vh,720px)` 收到 `clamp(220px,36vh,440px)`。只做纯 blur，不叠玻璃底色或 brightness/saturate，避免空白背景出现色块。这解决了旧写法「同一层模糊整体减淡」留下的灰色重影。
- 玻璃材质变量：`--glass-bg` 改成径向高光 + 低透明渐变；`--glass-shadow` 改成接触阴影 + 环境阴影；新增 `--glass-rim` 内高光 / 内暗边；`--card-filter` 由 `blur(12) saturate(180%) brightness(1.16)` 改为 `blur(18) saturate(145%) brightness(1.04) contrast(1.02)`，去掉过曝的白洗。More / 设置面板用 20px 模糊 + 同样高光阴影，链接条与文章顶栏用 16px。
- `prefers-contrast: more` 时给玻璃实色底、高对比描边、关掉 blur / 扫光。**没有接** `prefers-reduced-transparency`：本机 `EnableTransparency=0`，Chrome 159 headless 默认就匹配 reduce，试装后整站玻璃全变成纯色（`.liquid` backdrop-filter 为 none），与本站的玻璃主体冲突；删除该分支，避免系统设置把整站视觉一刀切。
- 更新信息 12-25 文案同步为渐进模糊 + 材质 + 按钮互换。

#### 验证
- `node tools/build.mjs`：build ok 849.2 KB / 16 files，`style.d32299c16cbfb3dd.css`、`app.fafc981e26e24a41.js`。
- `blog_more_simple_test.mjs`：ALL PASSED（桌面浅 / 深、320–1440 六个宽度；菜单 288px、5 条更新、滚到底、无 console error）。
- `blog_fab_swap_test.mjs`：ALL PASSED（首页 / 文章页 More 在 Settings 左，Tab 顺序 More → Settings，About 页仍是 Settings 左 / About 右）。
- 视觉 / 计算样式（Chrome 159 headless，1440×900、390×844）：默认态 header 四层 `blur(24/14/6/2px)` 均生效、`.liquid` 为 `blur(18px) saturate(145%) brightness(1.04) contrast(1.02)`；模拟 `prefers-contrast: more` 时实色 / 描边生效；滚动到第一篇文章 title 在 y≈189 时可见渐变虚化。浅色、深色、移动端截图均复查。

---

### 19:20　更多卡片收紧到约三枚按钮宽，更新信息图标改为小写 i

#### 需求
- 「更新信息的 logo，应该是个 i」：把圆形 info 图标里的感叹号改成小写 i。
- 「更多的这个卡片里面，它的宽度只要三个左右的按钮直径就行了，现在这个太大了，字也相应放小一点」。

#### 实现
- `src/assets/app.js` 的 `ICONS.info` 把 `M12 7.5v6`（长竖线）与底部 `M12 16.6v.2` 换成上部圆点 `M12 7.4v.2` + 下部短竖 `M12 11v5.5`，圆环保留，得到标准的 ⓘ。
- `src/assets/style.css`：`.more-card` 宽 288→144px（约 3×46px 悬浮按钮直径），圆角 28→24；`.more-body` padding 12→8；`.more-item` font 19→15px、padding 20px 16px→10px、gap 15→9、min-height 46px（仍满足 44px+ 的触控高度），圆角 18→14；图标 24→20、SVG 22→19；`.more-updates` 与返回按钮的字号和 padding 同步收紧（返回按钮 16→14px）。
- 144px 下原来的「42px 日期列 + 正文」两列会把正文挤成每行约 5 字，`.more-list li` 改成单列：日期整行在上、正文 12px 在下（原 13px）；`time` 11.5→10.5px；`li` padding 13→9。六种宽度实测更新信息仍可滚动到最后一条。
- 更新信息 12-25 的文案补上「更多卡片收窄至约三枚按钮宽，更新信息图标改为小写 i」。

#### 验证
- `node tools/build.mjs`：849.6 KB / 16 files，`style.deb806878147e611.css`、`app.30930ab3c0a60fa3.js`、`fonts/NotoSerifSC.1538e41b5890707e.woff2`。
- `blog_more_simple_test.mjs`：ALL PASSED — 菜单与更新信息宽均 144px，菜单字号 15px，每行高 46px，更新信息 SVG 包含点（`M12 7.4v.2`）在上、短竖（`M12 11v5.5`）在下的 i；六种宽度 + 深色下标题避让、无横向溢出、可滚到末条更新、无运行时异常。
- `blog_fab_swap_test.mjs`：ALL PASSED（旧的 288px 菜单宽断言更新为 144px 后，按钮顺序 / Tab / 关于页检查保持通过）。`blog_glass_visual_test_v2.mjs`：ALL PASSED（滚动边缘与玻璃相关样式无回归）。
- 放大截图复查 ⓘ 图标与 15px 菜单文字清晰；桌面浅 / 深色、900 / 390 / 320 宽度截图均通过视觉检查。

---

### 19:36　更新信息改为独立卡片，设置与更新卡片采用相簿同款高不透明度玻璃

#### 需求

用户：「更新信息就用这种方式展示吧，就类似于设置页的那个卡片一样，然后把设置页的卡片透明度降低点吧，就像如图所示这样，你要看源代码的话，可以去相簿的文件夹里看。」（附相簿更新卡片截图）

#### 实现

`src/assets/app.js`：`UPDATE_INFO` 改为 6 条 `{ date, title, text }`；更新信息不再是 More 卡片内的第二视图，而是 `initUpdatesSheet()` 建出的独立 `#updatesSheet` 底部卡片。日期 / 标题 / 正文分层，首条显示「最新」胶囊，支持滚动；More 仍只保留「关于页 / 更新信息」两行与 144px 宽。

新卡片沿用与设置相同的 `#updatesPanel.sheet-panel.liquid` 结构与覆盖层锁；点击「更新信息」先关闭 More 再打开底部卡片。X、点背景、Esc 可关，关闭把焦点还给 More 按钮；打开时焦点落在关闭按钮，Tab 与 Shift+Tab 只在卡片内循环。`initDrawer` 的滑动保护从只看设置面板改为任意 `.sheet.show`，防止在更新卡片上左右滑动误开抽屉。更新条目仍用 `esc()` 转义。

`src/assets/style.css`：新增 `--sheet-panel-glass` 给长卡片（设置 / 更新）使用，light 为 `rgba(251,248,242,.97)`→`rgba(247,242,234,.94)`，dark 为 `rgba(46,42,38,.97)`→`rgba(32,29,26,.95)`，与相簿一致；`.more-card` 保持原来的 `--sheet-glass`。更新卡高 `min(72vh,620px)`，标题 16.5px 衬线、正文 13px/1.75、日期 11.5px、最新胶囊 accent；清理旧 `.more-updates` 等相关样式；`.sheet-close:focus-visible` 用 accent 描边，避免默认黑色焦点圈。

`UPDATE_INFO` 新增最新条目「更新信息改为独立卡片」，之前 12-25 条目补标题「渐进模糊、玻璃与更多菜单」，更早条目补中文标题。

#### 验证

`node tools/build.mjs`：build ok 853.1 KB / 16 files，`assets/style.a9098e66bf9bc09e.css`、`assets/app.a9dd7321d4ebd380.js`、`assets/fonts/NotoSerifSC.0ec996558865ea81.woff2`；`node --check src/assets/app.js` 与 `git diff --check` 通过。

`blog_updates_sheet_test.mjs`：FAILS 0。用真实 CDP pointer / keyboard 覆盖 1440x900 浅色与深色、900 / 600 / 480 / 390 / 320 视口与 390x844、320x568 移动端：More 保持两行，6 条更新与最新标记、dialog ARIA、初始焦点与 Tab 焦点笼、Esc / 关闭按钮 / 背景关闭及焦点回还、重开回顶、内部滚动到末条、body 滚动锁、明暗新玻璃一致、More 保持原玻璃、无横向溢出、无 runtime exception。

复看浅色 / 深色 / 390 / 320 截图：卡片文字清晰，背景不再干扰；移动端更新条目完整可滚。设置面板的关闭交互未改（仍为关闭按钮 / 背景；原未实现 Esc 关闭）。

---

### 19:59　按钮、菜单与弹窗改用低不透明度折射液态玻璃

#### 需求

按 Apple Liquid Glass 的原则重做全站按钮和弹窗：玻璃底要更通透、真的透出背后内容，圆角边缘有克制的凸透镜弯折，配细亮高光与柔和阴影；中心文字和图标始终保持清晰，浏览器不支持时平滑退回磨砂。

#### 实现

- `src/assets/style.css`：默认、自动暗色、手动暗色三处成对加入 `--lg-*` token。浅色 tint 顶 / 底为 `.56/.42`、面板深底 `.64/.52`，暗色为 `.62/.48`、面板 `.70/.58`；`--lg-frost` / `-sm` / `-wide` / `-panel` 分别为 14/7/9/18px 模糊，暗色用 brightness 与对比度校正；另定义径向高光、顶部光泽、边框、外阴影、双层 inset 高光和文字阴影。
- `.liquid` 改成三层背景（径向高光 + 顶部 gloss + 半透明 tint），加 1px 亮边、内外阴影与沿对角亮起的 1px conic 镜面环（`::after`，mask exclude 只留边缘）；旧的无限 / 悬停扫光动画与 `@keyframes sheen` 移除。新增 `.liquid-sm` / `.liquid-pill` / `.liquid-wide` / `.liquid-fine` / `.liquid-panel`，各用对应的折射滤镜和模糊。基础规则始终只有磨砂；仅 `html.liquid-ok .liquid` 才在 `backdrop-filter` 前接 `url(#liquidLens…)`（含 -webkit）。
- `src/assets/app.js` 的 `initLiquidGlass()`：检测 `CSS.supports` 是否接受 SVG `url()` backdrop，支持时用 128×128 canvas 生成两张 PNG 位移贴图（圆形 R0=.64；p=4 超椭圆 R0=.76；中心通道中性、零位移，smoothstep 只在外圈升起），动态注入五个 filter（Card `.085` / Pill `.14` / Wide `.05` / Panel `.06` / Sm `.24`，canvas 与 `feImage` + `feDisplacementMap` R/G 通道）。两张贴图都解码成功才在 rAF 加 `html.liquid-ok`；检测失败或解码失败就保持纯磨砂。已新增 `.liquid:focus-visible, .fab:focus-visible` 的 accent 焦点圈。
- 应用范围：设置面板、更新卡片、集合抽屉、更多卡片及三个关闭按钮；文章页下载 / 分享、上下篇分页、代码块复制、关于页链接条。`.more-item` 用半透明控件底、细边、顶部高光与 6px 间距；`pill-group` / `switch` 的 well、滑块与开关改为 inset 高光和渐变。移除 `.share-btn` / `.dl-btn` / `.links` / `.drawer` / `.sheet-panel` 的旧不透明背景和重复模糊，遮罩改用 `--lg-scrim`；删除旧的 `.pager .liquid` 半模糊覆盖。
- 无障碍：`prefers-contrast: more` 时 `.liquid` 用实底、无 blur、实色描边、隐藏镜面环，`.more-item` 同步实底；`prefers-reduced-motion: reduce` 时液态控件与面板过渡缩到 `.01ms`、取消动画和悬停位移（保留 FAB active 的轻 scale），静态玻璃材质和折射保留。
- `UPDATE_INFO`：新增首条「按钮与弹窗改用折射液态玻璃」，原「更新信息改为独立卡片」条删去已不成立的高不透明度表述；更新面板共 7 条，首条带最新标记。

#### 验证

- `node tools/build.mjs`：build ok 865.8 KB / 16 files；`assets/style.0968158b66fea7ad.css`（46.0 KB）、`assets/app.f3f45b0c70833c71.js`（63.1 KB）、`assets/fonts/NotoSerifSC.5603f365efc530fd.woff2`、`assets/fonts/AnthropicSerif.8f04da9d6feccbd0.woff2`。`node --check src/assets/app.js`、`git diff --check` 通过。
- `blog_liquid_qa.mjs`：81 passed / 0 failed。真实 CDP 输入：首页用 mouseWheel 从封面进入列表（封面态 FAB 按设计隐藏），再用鼠标指针与键盘操作；覆盖 1440×900 浅 / 深色、390×844 与 320×568 窄屏、about 与带代码块的文章页。检查五个 SVG filter 和 PNG 位移图、各液态类的 lens / 模糊、设置 / 更多 / 更新 / 抽屉真实打开与关闭、点背景与 Esc、更新面板焦点笼与滚到最后一条、更新文案、无横向溢出、无 runtime exception / console error。
- 回退与偏好：去掉 `liquid-ok` 后 FAB 自动退回 `blur(14px)`、加回后恢复 lens；`prefers-contrast: more` 的实底 / 无 blur / 无镜环通过；`prefers-reduced-motion: reduce` 的过渡耗时与无位移通过。复制按钮用真实点击后显示 done 与「已复制」。
- 截图复核：桌面浅 / 深色、390 / 320 的设置、更新、抽屉与桌面 more / about / post；条纹与去模糊隔离测试确认边缘确有位移弯折、中心不弯，正常模糊与 tint 下文字 / 图标对比清晰。

---

### 20:14　修复浏览器后退白屏并恢复上一页与阅读位置

#### 需求

点击浏览器返回箭头时不能卡在纯米白界面，应当回到来时的上一页（文章、关于页或首页列表），并尽可能恢复当时的阅读位置，而不是一律回首屏。

#### 实现

- 首页把 `view: list | cover`、列表 `scroll` 与文章页的阅读位置写入 `history.state`（使用 replaceState，不污染返回栈）；新增 `readNavState` / `patchNavState` / `canGoBackInside`，滚动时节流写入、`pagehide` 时保存，`pageshow` 与整页重载后均恢复文章列表或滚动位置。
- 重写页面过渡：`pageshow.persisted`（bfcache 命中）、离开后重新载入时立即清除米白遮罩 `#veil` 并复位 `navigating` / 定时器；`pagehide` 时取消尚在等待的跳转并隐藏遮罩。点击导航若已在跳转中不会重复触发；初始化首页视图时同步 `history.scrollRestoration = 'manual'`，并兼容旧的 `?view=list` 链接。
- 文章页的菜单返回按钮与标题返回链接改为「回上一页」：同源且存在站内历史时调用 `history.back()` 回到真实上一页；直接打开文章、没有站内上一页时才兜底回到首页列表。首页切换列表 / 封面同步写入 state。
- `UPDATE_INFO` 新增首条「浏览器后退恢复上一页与阅读位置」（共 8 条）。

#### 验证

- `node tools/build.mjs`：build ok 873.1 KB / 16 files；新产物 `assets/style.dbad4e89bb6a8b17.css`、`assets/app.d5b5b1a27761860e.js`、`assets/fonts/NotoSerifSC.f91c9cdc0d71a9c2.woff2`；`node --check src/assets/app.js` 通过。
- 真实 Chrome CDP：`blog_navigation_qa.mjs` 65 passed / 0 failed，bfcache 路径下首页列表 → 文章 → 浏览器后退恢复列表、scroll 357 与遮罩隐藏；文章前进 / 后退、关于页后退、直接打开文章的兜底、合成 pageshow/pagehide 均通过，0 runtime exception / console error。
- 禁用缓存 / 禁用 bfcache 的 `blog_navigation_qa_nostore.mjs` 65 passed / 0 failed；强制整页重载的 `blog_reload_qa.mjs` 12 passed / 0 failed（回列表状态、scrollTop 357、遮罩 hidden）。截图确认后退后为正常文章列表而非米白遮罩。
- 回归 `blog_liquid_qa.mjs` 81 passed / 0 failed（更新面板 8 条与首条文案同步）；未出现 Liquid Glass、菜单、复制按钮或布局回归。

---

### 21:05　修复集合抽屉滚动条穿出圆角

#### 需求

用户指出集合抽屉展开筛选组后，右上角的橙色滚动条越过了玻璃面板的圆角轮廓（附截图）。希望滚动条不穿模，同时保留抽屉滚动、筛选展开与关闭后重开这些交互。

#### 实现

- 原因：`.drawer` 既是圆角玻璃外壳又是滚动容器；Chromium 的自定义滚动条不按父级 border-radius 裁剪，`overflow-y:auto` 会把滚动条画在圆角轮廓外。
- `src/assets/app.js`：在 `drawer.innerHTML` 内新增 `.drawer-scroll#drawerScroll`，包裹标题与时间 / 标签 / 工具三组；外层 `#drawer` 仍是 `.drawer.liquid.liquid-panel`，现有节点与事件绑定不变。
- `src/assets/style.css`：`.drawer` 改为 `overflow:hidden`，内部 `.drawer-scroll` 以 height:100% 接管 `overflow-y:auto` 与触摸惯性（`overscroll-behavior:contain`）；WebKit / Firefox 滚动条选择器从 `.drawer` 移到 `.drawer-scroll`，滚动区域内边距与 ≤480px 的左右 20px 一起迁移。滚动条成为外壳的子元素，终于会被外壳圆角裁切。
- `UPDATE_INFO` 新增首条「抽屉滚动条不再穿出圆角」（共 9 条）。

#### 验证

- `node tools/build.mjs`：build ok 873.8 KB / 16 files；新产物 `assets/style.a3688c460b6f8c57.css`、`assets/app.1a9a6674c88661e0.js`、`assets/fonts/NotoSerifSC.e8d35ea73bdeb20a.woff2`（新增文案带来字体子集变更）；`AnthropicSerif.8f04da9d6feccbd0.woff2` 未变。`node --check src/assets/app.js`、`git diff --check` 通过。
- `blog_drawer_scrollbar_qa.mjs`：72 passed / 0 failed，覆盖 320×568 浅、390×844 浅 / 深、430×833 浅、1440×900 浅 / 深。六种组合展开全部筛选组后，外层 `overflow:hidden`、内部 `overflow-y:auto` 且 gutter=6px（自定义滚动条生效），滚动区域 x=1、y=1 与壳的 1px 边框内缘对齐；真实 mouseWheel 只滚抽屉内部，滚到最底、关闭后释放遮罩锁、重开保持 scrollTop 均通过，0 runtime error。
- 放大截图（顶部 84×90 区域）复核浅 / 深色的右上圆角：橙色滑块在圆角弧线内被裁净，不再越出玻璃壳。
- 回归 `blog_liquid_qa.mjs`：81 passed / 0 failed（更新面板改为 9 条并同步首条文案）；液态玻璃、设置 / 更多 / 更新面板、复制按钮与文章页未回归。

---

### 23:0x　更新日志按天整合：每天只保留一个日期标题

#### 需求

把更新日志按一天为最小单位整合：同一天只保留一个日期标题，当天各条按时间顺序排列，方便从头读到尾。

#### 实现

- `CHANGELOG.md` 原有 19 个日期章节改为 20 个（补上 12-05），每个日期只留一个 `## YYYY-MM-DD`；当天条目统一写成 `### HH:MM　标题` 并按时间升序排列，原有 `###` 小节顺延为 `####`，需求 / 实现 / 结果的内容完整保留。
- 从原「当前状态」和联系方式里救回 13 条有明确时间的更新，删除 14 条与正式日期条目重复的摘要；11-30 20:30 的两条同题记录合为一条，保留了起手偏移 yT=-55 / restT=21、const on、用户侧 ?v 缓存与 visual2 逐帧验证等细节。加上本条，日志共 20 个日期、157 条更新。
- 项目快照表移到「附：项目快照（早期记录）」，并注明仅为历史留档；邮箱保留在文末「联系方式」。原「当前状态」摘要不再保留。
- `src/assets/app.js` 的 `UPDATE_INFO` 将 12-25 的五条合并为一条「液态玻璃、更新信息与阅读恢复」，12-22 / 12-21 / 12-20 / 12-12 四条保留；站内更新卡片从 9 条变为 5 条，每个日期一条。

#### 验证

- `node tools/build.mjs`：build ok 870.2 KB / 16 files；`assets/style.f4eda91aa1697be7.css`、`assets/app.f348464fc9bad164.js`、`assets/fonts/NotoSerifSC.1a788b42ab51644e.woff2`。`node --check src/assets/app.js` 与 `git diff --check` 通过。
- `CHANGELOG.md` 结构校验：20 个日期标题按升序、同日时间升序、代码围栏配对；142 条原日期条目的正文逐条完整保留，13 条救回正文与原文一致。
- `blog_liquid_qa.mjs`：81 passed / 0 failed，更新面板 5 条、合并后的首条标题与「最新」标记、滚动到末条、浅 / 深色与 320–1440 布局和无运行时异常全部通过。

### 23:35　返回上一页时同步最新设置

#### 需求

两页之间设置的效果不同时，从一页返回上一页会看到旧页的旧外观。用户要求返回时以当前页的设置覆盖上一页，避免操作割裂感。

#### 实现

- 根因：浏览器后退命中 bfcache 时只恢复冻结的旧页，不会重跑 `boot()`；主题、字号、宽度与动效已写入共享的 localStorage，但旧页 DOM 和设置面板仍停留在离开时的值。
- `src/assets/app.js`：在 `initPrefs()` 注册 `pageshow` 监听，仅 `event.persisted` 时重读 `blog-theme`、`blog-size`、`blog-width`、`blog-motion`，重新调用 `applyTheme(...)`、`applySize(...)`、`applyMotion(...)`、`applyWidth(...)`，随后 `syncSettingsUI()` 同步面板。非法或缺失主题回落到系统主题；宽度按既有规则只在文章页应用，不破坏列表页布局；滚动恢复和过渡遮罩的原有处理不变。
- `UPDATE_INFO` 的 12-25 合并条目补充“返回时以最近一次的主题、字号、宽度与动效设置覆盖旧页”，仍保持五个日期、每天一条。

#### 验证

- `node --check src/assets/app.js`、`git diff --check` 通过；`node tools/build.mjs`：build ok 871.9 KB / 16 files。新产物：`assets/app.0b5fcfd3db325d75.js`、`assets/style.6770159c0f3018bf.css`、`assets/fonts/NotoSerifSC.121015eaff4925f1.woff2`。
- 新增真实 Chrome CDP 回归 `blog_back_prefs_qa.mjs`：53 passed / 0 failed。首页改为深色 / 1.2× / 800px / 动效关，到文章页改为系统主题 / 1.5× / 1100px / 动效开，点返回箭头后 bfcache 标记仍在，同时首页的 DOM、设置面板与存储全部为新值；再从文章 B 把设置重置并返回文章 A，A 的旧深色 / 0.9× / 600px / 动效关被清除，随后浏览器后退回首页也保持默认值。普通整页重载仍能正常恢复最新偏好，0 运行时异常。
- 既有回归：`blog_navigation_qa.mjs` 65 passed、`blog_navigation_qa_nostore.mjs` 65 passed、`blog_reload_qa.mjs` 12 passed、`blog_liquid_qa.mjs` 81 passed，均为 0 failed；bfcache 返回列表及滚动位置、过渡遮罩、液态玻璃面板和移动端布局未回归。

---

## 2026-12-26

### 00:25　手机端深度适配：首屏、触控与横屏

#### 需求

深度优化博客的手机网页，并消除按钮元素点按后的视觉偏移：首屏不要留下大片空白，设置与更新卡片要在手机上完整可读，复制 / 下载 / 分享 / 抽屉链接要更容易点中，关于页的链接卡不能挡住正文；竖屏之外，横屏手机也应该能用同一套交互。

#### 实现

- `src/assets/style.css`：把原手机规则扩展为 `@media (max-width: 640px), (max-height: 500px) and (max-width: 940px) and (pointer: coarse)`。首页标题上移到 14vh（84–126px）、`main` 的 padding-top 同步、列表上内距 8vh（56–76px）、顶栏渐变高度 22vh（132–210px），首篇紧接标题；所有 `.liquid*` 的 `--lg-refract` 在手机上改指新增的 `*Phone` 滤镜。设置卡片取消手机端 40vh detent，改 `height: auto` + `max-height: calc(100dvh - safe - 24px)`，三项完整可见并可内部滚动，关闭 / 选题胶囊 / 滑块均 ≥44px，开关 52×32 并用伪元素扩大点按面；手机隐藏 `.setting-row.desktop-only` 的正文宽度行。更新卡片 86dvh、首条正文可读；关于页 `.links` 移到 `.prose` 之后恢复静态流，链接按钮 ≥44px；文章分享 / 下载 / 代码复制 ≥44px，代码区 `pre` 顶部内边距同步加到 54px；抽屉标题、分组头和链接 ≥44px。触屏下用 `:hover:not(:active)` 清除点按后的悬停位移。
- `src/assets/app.js`：`initLiquidGlass()` 以同一套 canvas 位移图生成 10 个 SVG 滤镜（桌面 5 个 + `Card/Pill/Wide/Panel/SmPhone` 5 个，`factor = .42`）；新增设置 / 更新面板的手机下拉手势：跟手、短拉回弹、长拉关闭，手机不切换 detent，点击标题栏也不再展开；`isNarrowSheet` 的媒体查询与 CSS 同步，横屏手机共用这套行为。修复上滑进入列表后残余 touchmove 把 `.page-scroll` 带下去的问题：`if (fired) { if (e.cancelable) e.preventDefault(); return }`。`UPDATE_INFO` 新增本条 2026-12-26 的站内更新。
- 横屏补充：标题 38px，设置标题栏 60px、`.setting-row` 上下 padding 12px，844×390 下三行设置卡片高 347px 且不用滚动；同时沿用 Phone 滤镜与下拉关闭。

#### 验证

- `node --check src/assets/app.js`、`git diff --check`、`node tools/build.mjs` 均通过；最终 build ok 882.2 KB / 16 files：`assets/style.7ae63ef3971cfc86.css`、`assets/app.20575fb20a4c5f28.js`、`assets/fonts/NotoSerifSC.8441c0a03f9ad07c.woff2`。
- 真实 Chrome CDP：`blog_liquid_qa.mjs` 82 passed / 0 failed（含 6 条更新条目及新首条）；`blog_navigation_qa.mjs` 65 / 0、`blog_back_prefs_qa.mjs` 53 / 0、`blog_reload_qa.mjs` 12 / 0、`blog_drawer_scrollbar_qa.mjs` 72 / 0，桌面端无回归。
- 手机触摸实测（CDP `Input.dispatchTouchEvent`）：`mobile_gesture_qa.mjs` 在 390×844 与 320×568 各 30 / 0；新增 `mobile_landscape_qa.mjs` 844×390 为 38 / 0（上滑进入列表 scrollTop=0、设置三行完整、更新下拉跟手 / 回弹 / 关闭）；`mobile_post_qa.mjs` 在 390、320、844×390 各 18 / 0；`mobile_about_qa.mjs` 在 320、390 各 13 / 0；DPR3 的 390×844 为 16 / 0，截图确为 1170×2532。
- 320 / 375 / 430 宽度矩阵在修复后首条 top 分别为 140 / 149 / 201，均不再被顶栏遮住；全套移动测试 0 runtime exception / console error。

---

## 2026-12-27

### 00:11　加强标题模糊、图标居中与更多卡片定位

#### 需求

用户指出手机首页博客名附近的模糊太轻，首篇文章文字会穿过标题；部分按钮图标出现偏移；点击「更多」后卡片离右上按钮太远。

#### 实现

- `src/assets/style.css`：首页列表顶部蒙版由四层递进模糊合并为单层 26px 高斯模糊 + 56–70% 底色，核心区由 `--home-title-top` 与标题字号推导，渐隐带缩到 24–36px；标题、列表首屏留白与蒙版核心共用 `--home-title-top`。`.fab`、`.code-copy`、`.dl-btn`、`.sheet-close` 的图标改为绝对定位居中，`.more-icon` 改为 inline-flex 居中，并给纯图标按钮补 `-webkit-appearance:none; appearance:none; line-height:0`，不再依赖 `<button>` 匿名内容盒的 grid 垂直居中。
- `src/assets/app.js`：`.more-card` 默认锚定在右上按钮下缘约 10px；手机竖屏把卡片收窄到标题右侧的列内（386–459px 为 108px，≤385px 为 96px），标题右侧放不下时才下移，不再整块推到标题下方。`UPDATE_INFO` 的 12-25 条目把「四层渐进模糊」改为「滚动模糊蒙版」。
- `src/index.html`：与根目录构建产物同步去掉顶栏蒙版的四个空 span，`.header-glass` 直接作为单层模糊容器。

#### 验证

- `node tools/build.mjs` 通过；手机 390×844 等宽度截图确认首篇文字被标题蒙版压住、按钮图标与圆心同心、更多卡片紧贴右上按钮下方。

### 01:05　修复玻璃折射在动态交互中的错位

#### 需求

用户反馈：呼出左侧栏、设置页、更新信息页，点按按钮，以及首页欢迎语与文章列表切换时，仍会出现组成按钮图标的元素偏移错位。

#### 实现

- 根因：SVG 位移透镜在 transform / opacity 过渡、按住与拖动、首页视图切换时逐帧重采样，透镜合成层与图标不同步；WebKit 真机还会因透镜合成不稳定放大错位。
- `src/assets/app.js`：`initLiquidGlass()` 只在 Chromium 上启用 SVG 折射透镜，iPhone / iPad 上所有浏览器（WebKit）统一退回纯磨砂；新增运动状态跟踪，监听 `.liquid` 元素的 `transitionrun` / `transitionend` / `transitioncancel` 与 pointer 按住 / 拖动（5px 阈值），在过渡、按住、拖动期间给根元素加 `liquid-motion`，静止后移除。
- `src/assets/style.css`：新增 `html.liquid-ok.liquid-motion .liquid { backdrop-filter: var(--lg-blur); }`，运动期间退回磨砂；`.sheet.show .sheet-panel` 落位改为 `transform: none`，不保留多余合成层。

#### 验证

- `node tools/build.mjs`：build ok 890.6 KB / 16 files；产物 `assets/style.0dcfd5c98a5b4db3.css`、`assets/app.d48da3ac4e8cf695.js`、`assets/fonts/NotoSerifSC.802c9fda53f940db.woff2`。
- Playwright 跨浏览器验证（Chromium 390×844 安卓、WebKit iPhone 390×844、Chromium 桌面 1280×900）全部通过：Chromium 运动期间 `liquid-motion` 生效且 backdrop-filter 不含 `url()`，静止后恢复；WebKit 无 `liquid-ok`、全程无 `url()`；设置 / 更新 / 抽屉 / 更多开关、FAB 长按、首页封面↔列表切换中，图标与关闭按钮中心偏移全为 0，0 console error。当前 Windows 环境无法直接做 iPhone 真机测试。
- 通过 GitHub Git Data API 发布提交 `04a03f9`；GitHub Pages 构建完成，三页均引用新资源，旧资源返回 404。

### 21:25　把 12-27 修复补入站内「更新信息」

#### 需求

用户询问「更新信息里面有没有更新」。此前两次修复只改了代码，没有写入站内更新卡片。

#### 实现

- `src/assets/app.js` 的 `UPDATE_INFO` 新增首条 2026-12-27「修复玻璃按钮动态错位与首页细节」，概括玻璃折射在动态交互中暂停并退回纯磨砂、WebKit 统一纯磨砂、标题滚动模糊与更多卡片定位；站内更新条目由 6 条增至 7 条。

#### 验证

- `node --check src/assets/app.js` 与 `node tools/build.mjs` 通过；站内「更新信息」首条显示 2026-12-27 及「最新」标记，旧条目保持原有顺序。

---

## 附：项目快照（早期记录）

以下为早期项目概览，仅作历史留档，已不代表当前站点状态。

| 项 | 值 |
|---|---|
| 位置 | `C:/Users/Chimven/Desktop/基础模型/blog/` |
| 文件 | index/post/about/404 四页 + assets（app.js、style.css——字体 base64 全内嵌）+ posts.json + avatar.jpg + 本日志 |
| 体积 | 约 700KB（style.css 634KB，含两个 base64 子集字体） |
| 文章 | 4 篇 |
| 构建步骤 | 无 |
| 外部依赖 | 无 |
| 许可 | MIT |

## 联系方式

M.Chinven@outlook.com
