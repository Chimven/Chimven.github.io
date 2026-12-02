# 拾光集 · 个人随笔博客

Claude 风格 + Apple 液态玻璃，纯静态、零构建、零依赖。直接丢到 GitHub Pages 就能用。

---

## 结构

```
blog/
├── index.html          首页（文章列表）
├── post.html           文章页（?slug=xxx）
├── about.html          关于页
├── posts.json          ← 所有内容都在这里
└── assets/
    ├── style.css       样式（液态玻璃）
    ├── app.js          渲染逻辑 + 轻量 Markdown
    └── fonts/
        ├── anthropic-sans.woff2      Claude 官方无衬线（拉丁）
        ├── anthropic-serif.woff2     Claude 官方衬线（拉丁）
        └── noto-serif-sc.woff2       思源宋体常用字（4449 字，中文标题用）
```

---

## 改内容

只改 `posts.json` 一个文件，不用碰 HTML。

### 站点信息

```json
"site": {
  "title": "拾光集",              // 站点名（导航和首页大标题）
  "subtitle": "把想清楚的事写下来…", // 首页副标题
  "author": "Chimven",            // 作者名（页脚、文章页）
  "tagline": "数学系在读 · …",      // 关于页的一句话
  "about": "Markdown 正文…",       // 关于页正文
  "links": [
    { "label": "GitHub", "url": "https://github.com/你的名字" }
  ]
}
```

### 加一篇文章

在 `posts` 数组里加一个对象：

```json
{
  "slug": "my-new-post",          // URL 标识，英文/数字/短横线，不能重复
  "title": "文章标题",
  "date": "2026-12-01",           // YYYY-MM-DD
  "pinned": false,                // 可选：true 则永久置顶，标题右侧显示图钉
  "tag": "随笔",                  // 一个关键词，用于集合页的标签目录
  "content": "正文，用 Markdown 写。\n\n换段用 \\n\\n"
}
```

列表只显示**日期 + 标题**（无摘要）；置顶文章优先，其余按日期倒序；自动生成上一篇/下一篇。

### Markdown 支持

标题（`#` `##` `###`）、**粗体**、*斜体*、`行内代码`、代码块、引用 `>`、有序/无序列表、分割线 `---`、链接、图片。

> 注意：`#` 会渲染成 h2（h1 留给文章标题），所以正文从 `##` 开始写视觉更协调。

---

## 本地预览

`posts.json` 是通过 `fetch` 加载的，**不能直接双击 HTML**（file:// 会被 CORS 拦），要起个本地服务：

```bash
# 任选一种（在 blog/ 目录下执行）
npx serve .
python -m http.server 8000
```

然后打开 `http://localhost:8000`。

---

## 部署到 GitHub Pages

> 本仓库已完成 git 初始化 + 首次提交，逐步操作指南见 `DEPLOY.md`（含澄清：GitHub Pages 不需要「申请」）。

### 本仓库的既定方案：用户站点 `Chimven.github.io`

1. 注册 / 登录 GitHub（用户名 **Chimven**）
2. 新建仓库，名字必须是 `Chimven.github.io`，选 **Public**，不勾 "Add a README"
3. 在 `blog/` 目录开命令行执行一条命令：

```powershell
git push -u origin main
```

（git 身份 `Chimven <2797151759@qq.com>` 与远程 `origin → https://github.com/Chimven/Chimven.github.io.git` 已在本地配好）

4. 仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/` → Save
5. 等 1-2 分钟，访问 `https://chimven.github.io/`

> 备选方案 B（子路径 `https://chimven.github.io/<仓库名>/`）同样零改代码——本站全部资源用相对路径，子路径实测通过。

之后每次更新：

```bash
git add -A && git commit -m "一句话说明" && git push
```

---

## 交互一览

- **首页**：大标题水平垂直居中，点击跳到关于页；向下滚动后标题缩小飞到左上角，正文从底部渐入，三个悬浮按钮胶囊淡入。
- **左上三横**：集合页，含时间目录与标签目录，点击分组展开文章；屏幕右滑呼出、左滑退出。
- **右上齿轮**：设置面板。上滑从短卡片展开成长卡片，在顶部下滑先收为短卡片、再下滑关闭。含主题三态、字号三档、界面动效开关。
- **右上叹号**：关于页。头像留白，GitHub 与邮箱为贴底磨砂悬浮卡片。

## 设计说明

- **字体**：全站衬线——Anthropic Serif → Times New Roman（新罗马）→ 思源宋体 → 系统宋体；中文宋体子集带 `unicode-range`，缺字自动回退。
- **背景**：不透明米白，仅两团极淡光晕给玻璃提供折射内容；只有叠加的卡片带半透明毛玻璃效果。
- **液态玻璃**：`backdrop-filter: blur(24px) saturate(185%)` + 半透明渐变 + 内高光 + 9 秒扫光。
- **主题与偏好**：浅色 / 深色 / 跟随系统三态，设置面板可切换；字号与动效偏好写进 `localStorage`，`head` 内联脚本提前应用主题避免闪烁。
- **无障碍**：尊重 `prefers-reduced-motion`，设置里也可手动关闭动效。

---

## 性能提示

字体是主要开销（中文宋体子集约 1.5MB）。已经做了这些优化：

- `font-display: swap`：字体没加载完先用系统字体显示，不阻塞
- 中文宋体子集带 `unicode-range`：只有中文字符才触发下载
- 字体与页面同域，可被浏览器长期缓存

如果还想更快，可以把 `noto-serif-sc.woff2` 换成更小的子集（只保留你真的用到的字），或者干脆去掉它、让中文标题走系统宋体。

---

MIT License
