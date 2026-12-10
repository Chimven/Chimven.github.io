# 部署到 GitHub Pages

本站是**纯静态、零 npm 依赖**的站点：所有资源都用相对路径引用（`assets/`、`post.html?slug=`……），所以放到任何子目录都能直接跑——GitHub Pages 的项目站点（`用户名.github.io/仓库名/`）也不例外。

> 仓库里有两套文件：`src/` + `tools/`（源码与构建）和**根目录的发布产物**（html / assets）。Pages 只服务根目录的产物；日常发文是「改 `src/posts.json` → 跑构建 → 提交产物」。

## 零、构建发布产物（本地操作）

根目录的 html/assets 全部由构建生成，**不要手改根目录文件**。环境：Node 18+、Python 3（装 `fontTools`、`Pillow`）。

```bash
cd C:/Users/Chimven/Desktop/基础模型/blog
node tools/build.mjs        # 约 20 秒：字体子集化 + 哈希命名 + 压缩 + 数据内联
```

产物（随仓库提交，Pages 直接用）：

| 文件 | 说明 |
|---|---|
| `index/post/about/404.html` | 文章数据已内联，favicon base64 内嵌 |
| `assets/style.<hash>.css` | 折叠空白后的样式，文件名内容哈希 |
| `assets/app.<hash>.js` | 原样拷贝的应用脚本 |
| `assets/avatar.<hash>.jpg` | 头像（1080→256，q84） |
| `assets/fonts/<fam>.<hash>.woff2` | 两枚衬线字体按实际用字子集化 |

本地预览：`node tools/build.mjs && python -m http.server 8000`。

## 一、先澄清：GitHub Pages 不需要「申请」

- GitHub Pages 是 GitHub 自带功能，**没有审核、没有额度申请、没有服务器要买**。
- 你只需要：①一个 GitHub 账号（github.com 免费注册，2 分钟）→ ②一个仓库 → ③推送代码 → ④仓库设置里打开 Pages 开关。
- 免费账号的 Pages 要求仓库**公开**（内容本来就是公开的，没有额外风险）。国内访问 github.com / github.io 一般可用，偶有波动属正常。

## 二、两种网址形态（二选一）

| 方案 | 仓库名 | 网址 | 适合 |
|---|---|---|---|
| **用户站点**（本方案已按此准备） | `Chimven.github.io` | `https://chimven.github.io/` | 想短网址、根路径 |
| 项目站点 | 任意，如 `blog` | `https://chimven.github.io/blog/` | 用户名想留给别的用途 |

> 本站全相对路径，两种形态都不需要改任何代码——区别只在网址长短。
> 你的 GitHub 用户名是 **Chimven**，本地已按用户站点（`Chimven.github.io`）准备好：git 身份、远程地址都已填好，只差推送。

## 三、操作步骤

### 1. 注册 / 登录 GitHub
打开 https://github.com ，注册账号，记住你的**用户名**（下面要用）。

### 2. 建仓库
网页右上角 **+ → New repository**：
- 用户站点：Repository name 填 `你的用户名.github.io`（填错就变项目站点，网址会多一级）
- 项目站点：填 `blog` 之类
- 选 **Public**，**不要**勾选 "Add a README"（本地已有）
- 点 **Create repository**

### 3. 推送代码（本地已全部就绪）

本地已完成：git 身份（`Chimven <2797151759@qq.com>`）、远程地址（`origin → https://github.com/Chimven/Chimven.github.io.git`）、一次干净的提交（`f5715bc`，含全部 16 个站点文件）。**你只需在注册好账号、建好仓库后执行一条命令**：

在文件资源管理器里打开本目录（`C:\\Users\\Chimven\\Desktop\\基础模型\\blog`），**地址栏输入 `powershell` 回车**开窗，执行：

```powershell
git push -u origin main
```

> 首次 push 会弹出「Git Credential Manager」授权窗（或自动打开浏览器跳转 github.com）——用你注册的 Chimven 账号登录授权即可，密码不会明文保存。若没弹窗反而在命令行要密码，重试一次 `git push` 即会弹窗。
> 常见报错：`repository not found` = 仓库还没建或仓库名不是 `Chimven.github.io`；卡住不动 = 授权流程没走完，重试 `git push`。

### 4. 打开 Pages 开关
仓库页面 → **Settings → Pages**（左侧菜单）：
- **Source** 选 `Deploy from a branch`
- **Branch** 选 `main`、目录选 `/ (root)` → **Save**

等 1–2 分钟，刷新后页面顶部会出现黄色横幅：
**"Your site is live at https://……"**——那就是网址。

### 5. 验收
打开网址，首页 / 文章页 / 关于页逐个点一遍，和本地 http://127.0.0.1:8001 的表现应完全一致。**记得 Ctrl+F5 强刷**（资源名带 `?v=20261202d` 查询串，刷新即取最新）。

## 四、以后更新文章 / 改样式

```bash
git add -A
git commit -m "改了什么，一句话"
git push
```

推送后 Pages 自动重建（约 1 分钟）。文章内容只改 `posts.json` 一个文件；发文章不需要碰 HTML。

## 五、可选

- **自定义域名**：仓库根目录放一个内容为域名的 `CNAME` 文件（如 `blog.chimven.com`），再到 DNS 加 CNAME 记录指向 `用户名.github.io`；之后在 Pages 设置里能看到域名校验状态。要中文网络下稳定访问，这是最值得做的一步。
- **404 页**：已带 `404.html`，Pages 自动启用，访客输错网址时会看到。
- **国内备选**：如果 GitHub 访问不稳，同样这套文件原样可推到 Gitee（码云）Pages，但 Gitee Pages 需要实名认证后在后台「服务 → Gitee Pages」手动开通，比 GitHub 多一道手续。

## 六、当前仓库状态

- git 身份已配置为 `Chimven <2797151759@qq.com>`；远程 `origin` 已指向 `https://github.com/Chimven/Chimven.github.io.git`；
- 历史已合并为一次干净提交 `f5715bc`（16 个站点文件，作者 Chimven）；
- `.gitignore` 排除了本地 Python 环境、Chrome 验证配置、探针、截图、备份等约 860MB 非站点文件，仓库实际体积约 2.5MB；
- **待办：注册 Chimven 账号 → 建仓库 `Chimven.github.io` → 执行 `git push -u origin main` → Settings → Pages 打开开关。**
