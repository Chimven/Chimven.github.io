/* ============================================================
   Chimven 的博客 · 纯前端
   posts.json → 渲染 / 悬浮按钮 / 集合抽屉 / 设置面板
   零依赖，无构建步骤
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]))

function fmtDate(iso) {
  const d = new Date(iso + 'T00:00:00')
  if (isNaN(d)) return iso
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

/* fence 语言 → 左上角标签：按书写原样（json / bash / python / js / node…），空 fence 记为 code */
function langTag(lang) {
  const l = String(lang || '').trim().toLowerCase()
  return l || 'code'
}

/* ---------- 轻量 Markdown ---------- */
function mdToHtml(src) {
  const blocks = []
  let text = String(src || '').replace(/\r\n/g, '\n')
  text = text.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const i = blocks.length
    const copyBtn = '<button class="code-copy liquid liquid-fine" type="button" aria-label="复制代码" title="复制代码"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>'
    blocks.push(`<div class="code-block"><span class="code-lang" aria-hidden="true">${esc(langTag(lang))}</span>${copyBtn}<pre><code data-lang="${esc(lang)}">${esc(code.replace(/\n$/, ''))}</code></pre></div>`)
    return `\u0000BLOCK${i}\u0000`
  })
  const inline = (s) => {
    let t = esc(s)
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${src}" alt="${alt}" loading="lazy">`)
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) =>
      `<a href="${href}" ${/^https?:/.test(href) ? 'target="_blank" rel="noopener"' : ''}>${label}</a>`)
    t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>')
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    return t
  }
  // 诗笺：:::verse … ::: 内每行一列竖排诗句；以 > 开头的行是落款（日期地点）
  text = text.replace(/^:::verse[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm, (_, body) => {
    const i = blocks.length
    const lines = [], sign = []
    for (const raw of body.split('\n')) {
      const l = raw.trim()
      if (!l) continue
      if (l[0] === '>') sign.push(l.replace(/^>\s?/, ''))
      else lines.push(l)
    }
    // 只留文字：竖排诗行 + 落款，不加任何装饰元素
    blocks.push(`<div class="verse"><div class="verse-lines">${lines.map((l) => `<p>${inline(l)}</p>`).join('')}</div>${sign.length ? `<footer class="verse-sign">${sign.map(inline).join('<br>')}</footer>` : ''}</div>`)
    return `\u0000BLOCK${i}\u0000`
  })
  const lines = text.split('\n')
  const out = []
  let para = [], list = null, quote = []
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = [] } }
  const flushList = () => { if (list) { out.push(`</${list}>`); list = null } }
  const flushQuote = () => {
    if (quote.length) {
      out.push(`<blockquote>${quote.map((q) => `<p>${inline(q)}</p>`).join('')}</blockquote>`)
      quote = []
    }
  }
  const flushAll = () => { flushPara(); flushList(); flushQuote() }
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (/^\u0000BLOCK\d+\u0000$/.test(line.trim())) { flushAll(); out.push(line.trim()); continue }
    if (!line.trim()) { flushAll(); continue }
    if (/^(---|\*\*\*|___)\s*$/.test(line)) { flushAll(); out.push('<hr>'); continue }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      flushAll()
      const lv = Math.min(4, h[1].length + 1)
      out.push(`<h${lv}>${inline(h[2])}</h${lv}>`)
      continue
    }
    const q = line.match(/^>\s?(.*)$/)
    if (q) { flushPara(); flushList(); quote.push(q[1]); continue }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/)
    if (ul) {
      flushPara(); flushQuote()
      if (list !== 'ul') { flushList(); out.push('<ul>'); list = 'ul' }
      out.push(`<li>${inline(ul[1])}</li>`)
      continue
    }
    const ol = line.match(/^\s*\d+\.\s+(.*)$/)
    if (ol) {
      flushPara(); flushQuote()
      if (list !== 'ol') { flushList(); out.push('<ol>'); list = 'ol' }
      out.push(`<li>${inline(ol[1])}</li>`)
      continue
    }
    flushList(); flushQuote()
    para.push(line)
  }
  flushAll()
  return out.join('\n').replace(/\u0000BLOCK(\d+)\u0000/g, (_, i) => blocks[+i])
}

/* ---------- 数据 ---------- */
let cache = null
async function loadData() {
  if (cache) return cache
  let raw = null
  // 构建产物把数据直接内联进 <script id="posts-data">，省掉一次 posts.json 请求
  const el = document.getElementById('posts-data')
  if (el) { try { raw = JSON.parse(el.textContent) } catch (e) { raw = null } }
  if (!raw) {
    let last = null
    for (let i = 0; i < 3; i++) {        // CDN 偶发 5xx/网络抖动：连试三次再认输
      try {
        const res = await fetch('posts.json', { cache: 'no-cache' })
        if (!res.ok) throw new Error('HTTP ' + res.status)
        raw = await res.json()
        break
      } catch (e) { last = e; await new Promise(r => setTimeout(r, 400 * (i + 1))) }
    }
    if (!raw) throw new Error('posts.json 加载失败（' + (last && last.message) + '）')
  }
  cache = raw
  // 置顶优先，其余按日期倒序
  cache.posts = (cache.posts || []).slice().sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1
    return String(b.date).localeCompare(String(a.date))
  })
  return cache
}

/* ---------- 偏好 ---------- */
const THEME_KEY = 'blog-theme', SIZE_KEY = 'blog-size', MOTION_KEY = 'blog-motion', WIDTH_KEY = 'blog-width'
// 字号/宽度滑块：连续取值，0.1 步进；上下限比原三档胶囊（0.93/1/1.1、600/720/880px）放宽
// 正文字号：--fs 倍率 0.8–1.5（0.8/0.9/…/1.5 共 8 个 0.1 采样节点）
const SIZE_MIN = 0.8, SIZE_MAX = 1.5
// 正文宽度（仅电脑端可调）：滑块值 = 像素/100，0.1 步进 = 10px 一档，4.8–12.0 → 480–1200px
const WIDTH_MIN = 4.8, WIDTH_MAX = 12
// 默认档位：720px 等效位置。未存偏好时不落内联，沿用 CSS 响应式值（--measure 720/760/820px）
const WIDTH_DEFAULT = 7.2
// 原三档胶囊的存量偏好迁移：s/m/l → 倍率，n/w → 宽度值（d → 默认档，直接清除）
const LEGACY_SIZE = { s: 0.93, m: 1, l: 1.1 }
const LEGACY_WIDTH = { n: 6.0, w: 8.8 }
const f1 = (n) => String(Math.round(n * 10) / 10)
const clampSize = (v) => Math.min(SIZE_MAX, Math.max(SIZE_MIN, v))
const clampWidth = (v) => Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, v))
// 读偏好时把旧字母档迁成 0.1 节点数值；无偏好/默认档返回 null
function normSize(raw) {
  if (raw == null || raw === '') return null
  if (raw in LEGACY_SIZE) return LEGACY_SIZE[raw]
  const n = parseFloat(raw)
  return isFinite(n) ? clampSize(n) : null
}
function normWidth(raw) {
  if (raw == null || raw === '' || raw === 'd') return null
  if (raw in LEGACY_WIDTH) return LEGACY_WIDTH[raw]
  const n = parseFloat(raw)
  return isFinite(n) ? clampWidth(n) : null
}
// resize 拖窗时 120Hz 每秒 120 次事件，每次都读 offset*/rect = 强制同步 layout；
// rAF 合帧后每帧最多跑一次，视觉无差（同一帧内多次 resize 取最后一次即可）
function rafThrottle(fn) { let raf = 0; return (...args) => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; fn(...args) }) } }

function applyTheme(v) {
  if (v === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = v
  try { localStorage.setItem(THEME_KEY, v) } catch (e) {}
}
function applySize(v) {
  const n = normSize(v)
  document.documentElement.style.setProperty('--fs', f1(n == null ? 1 : n))
  try {
    if (n == null) localStorage.removeItem(SIZE_KEY)
    else localStorage.setItem(SIZE_KEY, f1(n))
  } catch (e) {}
}
function applyMotion(on) {
  document.body.classList.toggle('motion-off', !on)
  try { localStorage.setItem(MOTION_KEY, on ? '1' : '0') } catch (e) {}
}
function applyWidth(v) {
  const n = normWidth(v)
  // 只作用于文章页：改 :root 的 --measure 会连带首页封面/关于页布局，故非文章页不落样式
  if (document.body.dataset.page === 'post') {
    if (n == null) document.documentElement.style.removeProperty('--measure')
    else document.documentElement.style.setProperty('--measure', Math.round(n * 100) + 'px')
  }
  try {
    if (n == null) localStorage.removeItem(WIDTH_KEY)
    else localStorage.setItem(WIDTH_KEY, f1(n))
  } catch (e) {}
}
function initPrefs() {
  let s = null, on = true, w = null
  try { s = normSize(localStorage.getItem(SIZE_KEY)); on = localStorage.getItem(MOTION_KEY) !== '0'; w = normWidth(localStorage.getItem(WIDTH_KEY)) } catch (e) {}
  applySize(s); applyMotion(on); applyWidth(w)
  // bfcache 会原样恢复旧页的 DOM：旧页的外观仍停在此前离开时的设置，但 localStorage
  // 已经由后来浏览的页面更新。恢复时按当前共享设置重新落一遍主题、字号、宽度与动效，
  // 再同步设置面板，让返回后的页面与刚才那一页保持一致。普通重载仍走上面的初始读取。
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    let t = 'auto'
    try {
      s = normSize(localStorage.getItem(SIZE_KEY)); on = localStorage.getItem(MOTION_KEY) !== '0'; w = normWidth(localStorage.getItem(WIDTH_KEY))
      t = localStorage.getItem(THEME_KEY) || 'auto'
    } catch (err) {}
    applyTheme(t === 'light' || t === 'dark' ? t : 'auto')
    applySize(s); applyMotion(on); applyWidth(w)
    syncSettingsUI()
  })
}

/* ---------- 悬浮按钮 + 抽屉 + 设置面板骨架 ---------- */
const ICONS = {
  menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.09A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.4v.2"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-7h5v7"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.6"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C9.6 4.8 6.8 4.4 4 5.5v13c2.8-1.1 5.6-.7 8 1 2.4-1.7 5.2-2.1 8-1v-13c-2.8-1.1-5.6-.7-8-1Z"/><path d="M12 6.5v13"/></svg>',
  pin: '<svg class="pin" viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z"/></svg>',
}

function buildChrome() {
  // 悬浮按钮：左上集合 / 右上更多在左、设置在右（关于页保留设置 + 回首页的小房子）
  // 文章页：左上角换成「返回集合页」的 < 形箭头（与关于页返回首页同构）；其它页仍是集合三横
  const onPost = document.body.dataset.page === 'post'
  const menu = document.createElement(onPost ? 'a' : 'button')
  menu.className = 'fab fab-menu liquid'; menu.id = 'fabMenu'
  if (onPost) { menu.href = 'index.html?view=list'; menu.setAttribute('data-back', ''); menu.setAttribute('aria-label', '返回上一页'); menu.innerHTML = ICONS.back }
  else { menu.setAttribute('aria-label', '集合'); menu.innerHTML = ICONS.menu }
  const settings = document.createElement('button')
  settings.className = 'fab fab-settings liquid'; settings.id = 'fabSettings'
  settings.setAttribute('aria-label', '设置'); settings.innerHTML = ICONS.gear
  const onAbout = document.body.dataset.page === 'about'
  const corner = document.createElement(onAbout ? 'a' : 'button')
  if (onAbout) {
    corner.className = 'fab fab-about liquid'; corner.id = 'fabAbout'
    corner.href = 'index.html'
    corner.setAttribute('aria-label', '返回首页')
    corner.innerHTML = ICONS.home
  } else {
    // 原来的「关于」按钮改成「更多」：三点图标
    corner.className = 'fab fab-more liquid'; corner.id = 'fabMore'; corner.type = 'button'
    corner.setAttribute('aria-label', '更多')
    corner.setAttribute('aria-haspopup', 'dialog')
    corner.setAttribute('aria-controls', 'moreCard')
    corner.setAttribute('aria-expanded', 'false')
    corner.innerHTML = ICONS.more
  }
  // 视觉顺序与 Tab 顺序一致：普通页 更多 → 设置；关于页仍是 设置 → 首页
  if (onAbout) document.body.append(menu, settings, corner)
  else document.body.append(menu, corner, settings)
  if (!onAbout) buildMoreMenu(corner)

  // 集合抽屉
  const bd = document.createElement('div')
  bd.className = 'drawer-bd'; bd.id = 'drawerBd'
  const drawer = document.createElement('aside')
  drawer.className = 'drawer liquid liquid-panel'; drawer.id = 'drawer'
  drawer.innerHTML = `
    <div class="drawer-scroll" id="drawerScroll">
    <a class="drawer-title" id="drawerTitle" href="index.html">Chimven的博客</a>
    <section class="drawer-sec">
      <h4>时间</h4>
      <div id="drawerByDate"></div>
    </section>
    <section class="drawer-sec">
      <h4>标签</h4>
      <div id="drawerByTag"></div>
    </section>
    <section class="drawer-sec">
      <div id="drawerByTool"></div>
    </section>
    </div>`
  document.body.append(bd, drawer)

  // 设置面板（短卡片 → 长卡片）
  const sheet = document.createElement('div')
  sheet.className = 'sheet settings-sheet'; sheet.id = 'settingsSheet'
  sheet.innerHTML = `
    <div class="sheet-bd" id="settingsBd"></div>
    <div class="sheet-panel liquid liquid-panel" id="sheetPanel">
      <div class="sheet-bar" id="sheetBar">
        <span class="drag-handle"></span>
        <h3>设置</h3>
        <button class="sheet-close liquid liquid-sm" id="btnCloseSettings" aria-label="关闭">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="sheet-scroll" id="sheetScroll">
        <div class="setting-row">
          <span>主题</span>
          <div class="pill-group" id="pillTheme">
            <span class="pill-thumb" aria-hidden="true"></span>
            <button class="pill" data-v="light">浅色</button>
            <button class="pill" data-v="dark">深色</button>
            <button class="pill" data-v="auto">系统</button>
          </div>
        </div>
        <div class="setting-row slider-row">
          <div class="slider-head">
            <button class="slider-label" type="button" id="sizeLabel" aria-label="重置正文字号" title="恢复默认">正文字号</button>
            <span class="slider-head-r">
              <button class="slider-val" type="button" id="sizeVal" aria-label="重置正文字号" title="恢复默认">默认</button>
            </span>
          </div>
          <div class="slider-body">
            <input type="range" class="sl" id="sizeSlider" min="0.8" max="1.5" step="0.1" value="1" aria-label="正文字号">
            <div class="slider-scale" aria-hidden="true"><span>0.8×</span><span>1.5×</span></div>
          </div>
        </div>
        <div class="setting-row slider-row desktop-only">
          <div class="slider-head">
            <button class="slider-label" type="button" id="widthLabel" aria-label="重置正文宽度" title="恢复默认">正文宽度<span class="row-note">仅电脑端</span></button>
            <span class="slider-head-r">
              <button class="slider-val" type="button" id="widthVal" aria-label="重置正文宽度" title="恢复默认">默认</button>
            </span>
          </div>
          <div class="slider-body">
            <input type="range" class="sl" id="widthSlider" min="4.8" max="12" step="0.1" value="7.2" aria-label="正文宽度">
            <div class="slider-scale" aria-hidden="true"><span>480px</span><span>1200px</span></div>
          </div>
        </div>
        <div class="setting-row">
          <span>界面动效</span>
          <div class="switch" id="switchMotion" role="switch" aria-label="界面动效"></div>
        </div>
      </div>
    </div>`
  document.body.append(sheet)
  syncSettingsUI()
}

/* ---------- 更多：右上角的玻璃卡片 ---------- */
const UPDATE_INFO = [
  { date: '2026-12-27', title: '修复玻璃按钮动态错位与首页细节', text: '按钮、左抽屉、设置、更新与更多卡片的玻璃折射在滑入滑出、按住点按和首页欢迎语与文章列表切换时暂停并退回纯磨砂，静止后恢复；iPhone、iPad 上的浏览器统一使用纯磨砂，避免真机合成错位。同时加强博客名附近的滚动模糊，并把「更多」卡片收回右上按钮下方。' },
  { date: '2026-12-26', title: '手机端阅读与触控体验优化', text: '重新排布手机上的首页、设置、更新、关于与文章页：上滑即见文章，设置三项完整可见，链接卡移至文末，复制、下载、分享与抽屉条目都扩大到至少 44px；同时修复回到列表后的残余滚动、点按按钮后的悬停偏移，并补上手机横屏适配。' },
  { date: '2026-12-25', title: '液态玻璃、更新信息与阅读恢复', text: '全站按钮、菜单、设置和更新卡片改用折射液态玻璃（增强对比度时自动降级为实色），首页列表顶部加入滚动模糊蒙版；「更新信息」改为独立卡片，更多与设置按钮交换并收紧菜单。支持浏览器后退恢复上一页和阅读位置，返回时以最近一次的主题、字号、宽度与动效设置覆盖旧页，并修复集合抽屉滚动条穿出圆角。' },
  { date: '2026-12-22', title: '相簿上线公告', text: '置顶相簿入口，发布《「Chimven 的相簿」上线公告》，并将标题改为全称。' },
  { date: '2026-12-21', title: '补齐站点图标与 Web App Manifest', text: '补齐手机端 favicon、apple-touch-icon 与 Web App Manifest。' },
  { date: '2026-12-20', title: '集合页时间目录与排版优化', text: '集合页时间目录改为年 / 月两级展开，修正日期排序；优化标签对齐、月份缩进与竖排诗笺。' },
  { date: '2026-12-12', title: '设置面板滚轮展开优化', text: '设置面板的滚轮展开更顺手：在卡片任意位置滚动都能触发展开。' },
]

let openUpdatesSheet = null

function buildMoreMenu(trigger) {
  const layer = document.createElement('div')
  layer.className = 'more-layer'; layer.id = 'moreLayer'
  layer.innerHTML = `
    <div class="more-bd" id="moreBd" aria-hidden="true"></div>
    <div class="more-card liquid liquid-panel" id="moreCard" role="dialog" aria-modal="true" aria-label="更多" tabindex="-1">
      <div class="more-body" id="moreMenu">
        <a class="more-item" id="moreAboutLink" href="about.html">
          <span class="more-icon" aria-hidden="true">${ICONS.book}</span><span class="more-label">关于页</span>
        </a>
        <button class="more-item" id="moreUpdatesBtn" type="button" aria-haspopup="dialog">
          <span class="more-icon" aria-hidden="true">${ICONS.info}</span><span class="more-label">更新信息</span>
        </button>
      </div>
    </div>`
  document.body.append(layer)

  const card = $('#moreCard', layer), backdrop = $('#moreBd', layer)
  const updatesBtn = $('#moreUpdatesBtn', layer)

  // 卡片默认锚定在右上按钮下方 10px。手机竖屏已由 CSS 收窄到标题右侧（390/375
  // 宽度下都不遮挡标题）；只有极窄屏（标题右侧连 96px 都放不下）才下移到标题下方，
  // 避免半透明玻璃卡盖住「客」字形成重影。下移量只留 10px，不再留出大段空白。
  const placeCard = () => {
    layer.style.removeProperty('--more-top')
    const heading = document.querySelector('.title-x')
    if (!heading) return
    const hr = heading.getBoundingClientRect()
    if (!hr.width || hr.bottom <= 0 || hr.top >= innerHeight) return
    if (hr.right + 2 > card.offsetLeft && hr.bottom + 10 > card.offsetTop) {
      const top = Math.min(hr.bottom + 10, innerHeight - card.offsetHeight - 16)
      if (top > card.offsetTop) layer.style.setProperty('--more-top', Math.round(top) + 'px')
    }
  }
  const open = () => {
    placeCard()
    layer.classList.add('show')
    trigger.setAttribute('aria-expanded', 'true')
    syncOverlayLock()
    card.focus({ preventScroll: true })
  }
  const close = (restoreFocus = true) => {
    if (!layer.classList.contains('show')) return
    layer.classList.remove('show')
    trigger.setAttribute('aria-expanded', 'false')
    syncOverlayLock()
    if (restoreFocus) trigger.focus({ preventScroll: true })
  }

  trigger.addEventListener('click', () => layer.classList.contains('show') ? close() : open())
  backdrop.addEventListener('click', () => close())
  updatesBtn.addEventListener('click', () => { close(false); openUpdatesSheet?.(trigger) })
  addEventListener('resize', () => { if (layer.classList.contains('show')) placeCard() })

  document.addEventListener('keydown', (e) => {
    if (!layer.classList.contains('show')) return
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key !== 'Tab') return
    const items = [...card.querySelectorAll('a[href], button:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length)
    if (!items.length) { e.preventDefault(); card.focus(); return }
    const first = items[0], last = items[items.length - 1], active = document.activeElement
    if (e.shiftKey && (active === first || !items.includes(active))) {
      e.preventDefault(); last.focus()
    } else if (!e.shiftKey && (active === last || !items.includes(active))) {
      e.preventDefault(); first.focus()
    }
  })
}

/* ---------- 更新信息：与设置面板同款的独立底部卡片 ---------- */
function initUpdatesSheet() {
  const sheet = document.createElement('div')
  sheet.className = 'sheet updates-sheet'
  sheet.id = 'updatesSheet'
  const items = Array.isArray(UPDATE_INFO) ? UPDATE_INFO : []
  const entries = items.length
    ? items.map((u, i) => `
      <article class="update-item">
        <div class="update-meta">
          <time class="update-date" datetime="${esc(u.date)}">${esc(String(u.date || '').replace(/-/g, '.'))}</time>
          ${i === 0 ? '<span class="update-badge">最新</span>' : ''}
        </div>
        <h4 class="update-title">${esc(u.title)}</h4>
        ${u.text ? `<p class="update-text">${esc(u.text)}</p>` : ''}
      </article>`).join('')
    : '<p class="updates-empty">暂无更新。</p>'
  sheet.innerHTML = `
    <div class="sheet-bd" id="updatesBd"></div>
    <div class="sheet-panel liquid liquid-panel" id="updatesPanel" role="dialog" aria-modal="true" aria-labelledby="updatesTitle" tabindex="-1">
      <div class="sheet-bar">
        <h3 id="updatesTitle">更新信息</h3>
        <button class="sheet-close liquid liquid-sm" id="btnCloseUpdates" type="button" aria-label="关闭更新信息">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="sheet-scroll updates-scroll" id="updatesScroll">
        <div class="updates-list">${entries}</div>
      </div>
    </div>`
  document.body.append(sheet)

  const panel = $('#updatesPanel', sheet)
  const scroller = $('#updatesScroll', sheet)
  const closeBtn = $('#btnCloseUpdates', sheet)
  let lastFocus = null

  const close = (restoreFocus = true) => {
    if (!sheet.classList.contains('show')) return
    sheet.classList.remove('show')
    syncOverlayLock()
    if (restoreFocus && lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true })
    lastFocus = null
  }
  const open = (returnTo) => {
    lastFocus = returnTo instanceof HTMLElement && returnTo.isConnected
      ? returnTo
      : document.activeElement instanceof HTMLElement ? document.activeElement : null
    sheet.classList.add('show')
    syncOverlayLock()
    panel.style.transition = ''; panel.style.transform = ''
    scroller.scrollTop = 0
    closeBtn.focus({ preventScroll: true })
  }

  // 手机端：在滚动区顶部继续往下拉，卡片跟手移动；松手后超过阈值就关闭。
  // 只接管 scrollTop=0 且向下拖的动作，正文向上滚动仍交给浏览器。
  let ty = null, tx = 0, tt = 0, dragging = false
  sheet.addEventListener('touchstart', (e) => {
    if (!isNarrowSheet() || e.touches.length !== 1 || e.target.closest('button, a, input')) { ty = null; return }
    ty = e.touches[0].clientY; tx = e.touches[0].clientX; tt = Date.now(); dragging = false
  }, { passive: true })
  sheet.addEventListener('touchmove', (e) => {
    if (ty === null || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - tx, dy = e.touches[0].clientY - ty
    if (Math.abs(dx) > Math.abs(dy) * 1.3) return
    if (dy > 0 && scroller.scrollTop <= 1) {
      dragging = true
      panel.style.transition = 'none'
      panel.style.transform = 'translateY(' + Math.min(dy, innerHeight * .7) + 'px)'
      e.preventDefault()
    } else if (dragging && scroller.scrollTop > 1) {
      dragging = false; panel.style.transition = ''; panel.style.transform = ''
    }
  }, { passive: false })
  sheet.addEventListener('touchend', (e) => {
    if (ty === null) return
    if (dragging) {
      const dy = e.changedTouches[0].clientY - ty
      panel.style.transition = ''
      if (dy > 84 || dy / Math.max(1, Date.now() - tt) > .5) close()
      panel.style.transform = ''
    }
    ty = null; dragging = false
  }, { passive: true })
  sheet.addEventListener('touchcancel', () => {
    ty = null; dragging = false; panel.style.transition = ''; panel.style.transform = ''
  }, { passive: true })

  closeBtn.addEventListener('click', () => close())
  $('#updatesBd', sheet).addEventListener('click', () => close())

  document.addEventListener('keydown', (e) => {
    if (!sheet.classList.contains('show')) return
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key !== 'Tab') return
    const controls = [...panel.querySelectorAll('a[href], button:not([disabled])')]
      .filter((el) => el.getClientRects().length)
    if (!controls.length) { e.preventDefault(); panel.focus(); return }
    const first = controls[0], last = controls[controls.length - 1], active = document.activeElement
    if (e.shiftKey && (active === first || !panel.contains(active))) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && (active === last || !panel.contains(active))) { e.preventDefault(); first.focus() }
  })

  openUpdatesSheet = open
}

/* ---------- 集合抽屉内容 ---------- */
/* 工具（外链）目录：整个「工具」本身是一个可展开组，点组头展开后直接列出站点名链接（target=_blank）。
   相簿用 pinned 标记置顶；渲染前按 pinned 排序，之后直接往 TOOLS 尾部追加工具也不会挤掉它。 */
const TOOLS = [
  { title: 'Chimven 的相簿', href: 'https://chimven.github.io/Chimven-album/', pinned: true },
  { title: '远程控制 DeepSeek Harness', href: 'https://chimven.github.io/chimven-dsh-remote/' },
]
const orderedTools = [...TOOLS].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
function fillDrawer(data) {
  // 工具目录：一个 grp（组头=工具），body 直接铺工具链接，无二级分组
  const renderTools = (tools) => tools.length ? `
    <div class="grp">
      <button class="grp-head" type="button" aria-expanded="false">工具</button>
      <div class="grp-body"><div class="grp-inner">
        ${tools.map((t) => `<a class="tool-item" href="${esc(t.href)}" target="_blank" rel="noopener noreferrer" title="${esc(t.title)}">${esc(t.title)}</a>`).join('')}
      </div></div>
    </div>` : ''
  const posts = data.posts || []
  const groups = (keyFn, list = posts) => {
    const m = new Map()
    list.forEach((p) => {
      const k = keyFn(p)
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(p)
    })
    return [...m.entries()]
  }
  const render = (entries) => entries.length ? entries.map(([k, items]) => `
    <div class="grp">
      <button class="grp-head" type="button" aria-expanded="false">${esc(k)}</button>
      <div class="grp-body"><div class="grp-inner">
        ${items.map((p) => `<a href="post.html?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a>`).join('')}
      </div></div>
    </div>`).join('') : '<div class="drawer-empty">暂时没有内容</div>'

  // 「时间」目录：按日期倒序两级展开（年 → 月 → 文章）。置顶只影响首页列表，不参与这里。
  const byDateOrder = [...posts].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const byYear = new Map()
  byDateOrder.forEach((p) => {
    const iso = String(p.date || '')
    const y = iso.slice(0, 4) || '未知'
    const mo = Number(iso.slice(5, 7))
    const m = mo ? `${mo} 月` : '未知'
    if (!byYear.has(y)) byYear.set(y, new Map())
    const months = byYear.get(y)
    if (!months.has(m)) months.set(m, [])
    months.get(m).push(p)
  })
  const byDate = byYear.size ? [...byYear.entries()].map(([y, months]) => `
    <div class="grp grp-year">
      <button class="grp-head" type="button" aria-expanded="false"><span class="grp-date">${esc(y)} 年</span></button>
      <div class="grp-body"><div class="grp-inner">
        ${[...months.entries()].map(([m, items]) => `
        <div class="grp grp-month">
          <button class="grp-head" type="button" aria-expanded="false"><span class="grp-date">${esc(m)}</span></button>
          <div class="grp-body"><div class="grp-inner">
            ${items.map((p) => `<a href="post.html?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a>`).join('')}
          </div></div>
        </div>`).join('')}
      </div></div>
    </div>`).join('') : '<div class="drawer-empty">暂时没有内容</div>'
  const byTag = render(groups((p) => p.tag || (p.tags || [])[0] || '未分类'))
  const boxDate = $('#drawerByDate'), boxTag = $('#drawerByTag')
  if (boxDate) boxDate.innerHTML = byDate
  if (boxTag) boxTag.innerHTML = byTag
  const boxTool = $('#drawerByTool')
  if (boxTool) boxTool.innerHTML = renderTools(orderedTools)
  // 手风琴：点击展开/收起，交给 CSS grid 过渡
  $$('.grp-head').forEach((head) => {
    head.addEventListener('click', () => {
      const open = head.parentElement.classList.toggle('open')
      head.setAttribute('aria-expanded', open ? 'true' : 'false')
    })
  })
  const title = $('#drawerTitle')
  if (title && data.site?.title) title.textContent = data.site.title
}

/* 面板/抽屉弹出时锁定底层滚动 */
function syncOverlayLock() {
  const anyOpen = !!document.querySelector('.sheet.show, .drawer.show, .more-layer.show')
  document.documentElement.classList.toggle('overlay-open', anyOpen)
  document.body.classList.toggle('overlay-open', anyOpen)
}

/* ---------- 抽屉开关 + 滑动手势 ---------- */
function initDrawer() {
  const drawer = $('#drawer'), bd = $('#drawerBd')
  if (!drawer || !bd) return
  const open = () => { drawer.classList.add('show'); bd.classList.add('show'); syncOverlayLock() }
  const close = () => { drawer.classList.remove('show'); bd.classList.remove('show'); syncOverlayLock() }
  // 文章页的 #fabMenu 是返回链接（a），不再兼作抽屉开关；右滑开抽屉手势在所有页保留
  const menuBtn = $('#fabMenu')
  if (menuBtn && menuBtn.tagName === 'BUTTON') menuBtn.addEventListener('click', open)
  bd.addEventListener('click', close)

  let sx = null, sy = null
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return
    sx = e.touches[0].clientX; sy = e.touches[0].clientY
  }, { passive: true })
  document.addEventListener('touchend', (e) => {
    if (sx === null) return
    const dx = e.changedTouches[0].clientX - sx
    const dy = e.changedTouches[0].clientY - sy
    const sheetOpen = !!$('.sheet.show')
    if (!sheetOpen && Math.abs(dx) > 62 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx > 0 && sx < innerWidth * 0.4 && !drawer.classList.contains('show')) open()
      else if (dx < 0 && drawer.classList.contains('show')) close()
    }
    sx = null; sy = null
  }, { passive: true })
}

/* ---------- 设置面板：detent 交互 ---------- */
const isNarrowSheet = () => matchMedia('(max-width: 640px), (max-height: 500px) and (max-width: 940px) and (pointer: coarse)').matches

function initSettings() {
  const sheet = $('#settingsSheet'), bar = $('#sheetBar')
  const scroll = $('#sheetScroll'), bd = $('#settingsBd'), panel = $('#sheetPanel')
  if (!sheet || !bar) return

  const expand = () => sheet.classList.add('expanded')
  const collapse = () => sheet.classList.remove('expanded')
  const open = () => { panel.style.transition = ''; panel.style.transform = ''; sheet.classList.add('show'); collapse(); syncSettingsUI(); syncOverlayLock() }
  const close = () => { sheet.classList.remove('show'); collapse(); syncOverlayLock() }

  $('#fabSettings')?.addEventListener('click', open)
  $('#btnCloseSettings')?.addEventListener('click', close)
  bd?.addEventListener('click', close)

  // 点击标题栏切换短/长卡片（避开 × 按钮）；手机上三行设置始终完整展开，不需要 detent
  bar.addEventListener('click', (e) => {
    if (e.target.closest('#btnCloseSettings') || isNarrowSheet()) return
    sheet.classList.toggle('expanded')
  })

  // 手势：≤640px 整张卡片可跟手下拉关闭（原生的触感，不再只是松手后跳变）；
  // 桌面端保留上滑展开、顶部下滑收为短卡片的两段 detent。
  let ty = null, tx = 0, tt = 0, dragging = false
  sheet.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('button, a, input, .pill, .switch')) { ty = null; return }
    ty = e.touches[0].clientY; tx = e.touches[0].clientX; tt = Date.now(); dragging = false
  }, { passive: true })
  sheet.addEventListener('touchmove', (e) => {
    if (ty === null || !isNarrowSheet() || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - tx, dy = e.touches[0].clientY - ty
    if (Math.abs(dx) > Math.abs(dy) * 1.3) { ty = null; return }
    if (dy > 0 && scroll.scrollTop <= 1) {
      dragging = true
      panel.style.transition = 'none'
      panel.style.transform = 'translateY(' + Math.min(dy, innerHeight * .7) + 'px)'
      e.preventDefault()
    }
  }, { passive: false })
  sheet.addEventListener('touchend', (e) => {
    if (ty === null) return
    const dy = e.changedTouches[0].clientY - ty
    if (isNarrowSheet()) {
      if (dragging) {
        panel.style.transition = ''
        if (dy > 86 || dy / Math.max(1, Date.now() - tt) > .5) close()
        panel.style.transform = ''
      }
    } else if (dy < -42) expand()
    else if (dy > 42) {
      if (sheet.classList.contains('expanded') && scroll.scrollTop <= 2) collapse()
      else if (!sheet.classList.contains('expanded')) close()
    }
    ty = null; dragging = false
  }, { passive: true })
  sheet.addEventListener('touchcancel', () => {
    ty = null; dragging = false; panel.style.transition = ''; panel.style.transform = ''
  }, { passive: true })

  // 鼠标滚轮遵循网页惯例：下滚=看更多（展开），上滚=收起（长→短、短→关闭）
  // 手势则相反（下拉面板=关闭），两者各自符合平台直觉
  // 内容区自身可滚动时优先滚内容，到边界才切换卡片状态
  let wheelLock = 0
  sheet.addEventListener('wheel', (e) => {
    const now = Date.now()
    const expanded = sheet.classList.contains('expanded')
    // 只有长卡片的内容区可滚动（短卡片是 overflow:hidden）。若短卡片也按 scrollHeight 判断，
    // 内容比可视区高时会被误判成「还能往下滚」，滚轮在卡片上就什么都不做，只有抬头处能展开。
    const inScroll = expanded && scroll.contains(e.target)
    const canScrollDown = inScroll && scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 1
    const canScrollUp = inScroll && scroll.scrollTop > 1

    if (e.deltaY > 0) {
      // 下滚：内容还能向下滚就交给内容，到底后展开长卡片
      if (canScrollDown) return
      if (!expanded && now - wheelLock > 350) { expand(); wheelLock = now }
    } else if (e.deltaY < 0) {
      // 上滚：内容还能向上滚就交给内容，到顶后收起
      if (canScrollUp) return
      if (expanded) {
        // 长卡片 → 短卡片：加冷却，避免一次连滚直接跨两级
        if (now - wheelLock > 350) { collapse(); wheelLock = now }
      } else {
        // 短卡片 → 关闭：不加冷却，连续上滚立即关闭
        close()
      }
    }
    // 底层已锁，这里阻止默认滚动避免部分浏览器穿透
    e.preventDefault()
  }, { passive: false })

  $$('#pillTheme .pill').forEach((b) => b.addEventListener('click', () => {
    applyTheme(b.dataset.v); syncSettingsUI()
  }))
  // 字号/宽度滑块：原生 range（键盘方向键/触摸都能用），连续 0.1 步进真值驱动
  const bindSlider = (id, apply) => {
    const el = document.getElementById(id)
    if (!el) return
    // 连续取值：value 即真值，直接交给 apply（apply 内部再做规整/落库）
    el.addEventListener('input', () => { apply(el.value); syncSettingsUI() })
  }
  bindSlider('sizeSlider', applySize)
  bindSlider('widthSlider', applyWidth)
  // 行首标题文字与行尾数值文字同为重置入口：点击后清掉该项偏好，回到默认（--fs=1 / --measure 交给 CSS 响应式值）
  const bindReset = (apply, ids) => ids.forEach((id) => $(id)?.addEventListener('click', () => { apply(null); syncSettingsUI() }))
  bindReset(applySize, ['#sizeLabel', '#sizeVal'])
  bindReset(applyWidth, ['#widthLabel', '#widthVal'])
  const sw = $('#switchMotion')
  sw?.addEventListener('click', () => {
    let on = true
    try { on = localStorage.getItem(MOTION_KEY) !== '0' } catch (e) {}
    applyMotion(!on); syncSettingsUI()
  })

  // 视口变化时重新定位主题滑块（按钮宽度可能改变；字号/宽度滑块的填充由 CSS 变量驱动，无需重算）
  // 字体换入、移动端地址栏伸缩也会改变按钮宽度——字体 ready 与 visualViewport 都补一次，
  // 避免滑块停留在旧宽度上造成「选中的橙色块和文字错位」。
  const rethumb = () => moveThumb('pillTheme', document.documentElement.dataset.theme || 'auto')
  addEventListener('resize', rafThrottle(rethumb))
  addEventListener('orientationchange', () => requestAnimationFrame(rethumb))
  window.visualViewport?.addEventListener('resize', rafThrottle(rethumb))
  if (document.fonts?.ready) document.fonts.ready.then(() => requestAnimationFrame(rethumb))
}

// 滑块平移到选中项：用选中按钮相对 group 的偏移定位
function moveThumb(groupId, value) {
  const group = document.getElementById(groupId)
  if (!group) return
  const active = group.querySelector('.pill[data-v="' + value + '"]')
  const thumb = group.querySelector('.pill-thumb')
  if (!active || !thumb) return
  thumb.style.width = active.offsetWidth + 'px'
  thumb.style.transform = 'translateX(' + active.offsetLeft + 'px)'
  thumb.style.opacity = '1'
}

// 滑块回填：进度变量 --p 同时驱动滑块位置与轨道填充终点（填充到滑块前缘，两端无残段）
// 连续滑块：v 为真实值，--p 按 [min,max] 归一化；范围外收敛到端点
function syncSlider(id, min, max, valId, v, fmt) {
  const el = document.getElementById(id)
  if (!el) return
  const n = Math.min(max, Math.max(min, v))
  el.value = String(n)
  el.style.setProperty('--p', String((n - min) / (max - min)))
  const text = fmt(n)
  el.setAttribute('aria-valuetext', text)
  const lab = document.getElementById(valId)
  if (lab) lab.textContent = text
}
const fmtSize = (n) => n.toFixed(1) + '×'
const fmtWidth = (n) => Math.round(n * 100) + 'px'
function syncSettingsUI() {
  const st = document.documentElement.dataset.theme || 'auto'
  $$('#pillTheme .pill').forEach((b) => b.classList.toggle('on', b.dataset.v === st))
  let sz = null, on = true, wd = null
  try { sz = normSize(localStorage.getItem(SIZE_KEY)); on = localStorage.getItem(MOTION_KEY) !== '0'; wd = normWidth(localStorage.getItem(WIDTH_KEY)) } catch (e) {}
  syncSlider('sizeSlider', SIZE_MIN, SIZE_MAX, 'sizeVal', sz == null ? 1 : sz, fmtSize)
  // 未存宽度偏好时停默认档位（720px 等效位置）并标「默认」；拖动后即落具体像素值
  syncSlider('widthSlider', WIDTH_MIN, WIDTH_MAX, 'widthVal', wd == null ? WIDTH_DEFAULT : wd, wd == null ? () => '默认' : fmtWidth)
  // 行首/行尾文字只在存了自定义偏好时可点（默认态无可重置，纯文字无可点样式）
  for (const s of ['#sizeLabel', '#sizeVal']) { const el = $(s); if (el) el.classList.toggle('show', sz != null) }
  for (const s of ['#widthLabel', '#widthVal']) { const el = $(s); if (el) el.classList.toggle('show', wd != null) }
  $('#switchMotion')?.classList.toggle('on', on)
  // 主题滑块位移需在布局完成后读 offsetWidth，用 rAF 保证可读
  requestAnimationFrame(() => moveThumb('pillTheme', st))
}

/* ---------- 渲染：首页列表 ---------- */
function renderList(data) {
  const site = data.site || {}, posts = data.posts || []
  // 共享标题取站点名（改文字后宽度可能变，重新测量封面位移）
  if (site.title && $('#siteTitle')) $('#siteTitle').textContent = site.title
  const box = $('#posts')
  if (!box) return
  if (!posts.length) { box.innerHTML = '<div class="empty">还没有文章。在 posts.json 里添加第一篇吧。</div>'; return }
  box.innerHTML = posts.map((p, i) => `
    <a class="post-card fade-in" href="post.html?slug=${encodeURIComponent(p.slug)}" style="animation-delay:${Math.min(i * 50, 250)}ms">
      <div class="row">${fmtDate(p.date)}</div>
      <h3>${esc(p.title)}${p.pinned ? ICONS.pin : ''}</h3>
    </a>`).join('')
}

/* ---------- 渲染：文章页 ---------- */
function renderPost(data) {
  const slug = new URLSearchParams(location.search).get('slug')
  const posts = data.posts || [], idx = posts.findIndex((p) => p.slug === slug)
  const post = posts[idx], root = $('#article')
  if (!root) return
  if (!post) {
    root.innerHTML = `<div class="empty" style="padding-top:80px">
      <p>没有找到这篇文章。</p>
      <p style="margin-top:14px"><a href="index.html" style="color:var(--accent)">返回首页</a></p>
    </div>`
    document.title = '文章未找到'
    return
  }
  document.title = `${post.title} · ${data.site?.title || '博客'}`
  // 上下篇按发布时间正序排列（置顶不参与）：写在开篇 → 远程控制 DSH → 反代 DeepSeek 网页版 → 纪念冬日的第一场雪 → 相簿上线公告。
  // loadData 的排序是「置顶优先 + 日期倒序」，直接取前后索引会把置顶文章当成中间篇，
  // 所以复制一份按 date 升序排（Array.sort 稳定，同日篇目保持 posts 内顺序）
  const chrono = [...posts].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const ci = chrono.findIndex((p) => p.slug === slug)
  const prev = chrono[ci - 1], next = chrono[ci + 1]
  root.innerHTML = `
    <header class="article-head fade-in">
      <a class="title-link" href="index.html?view=list" data-back aria-label="返回上一页"><h1>${esc(post.title)}</h1></a>
      <div class="article-meta"><span>${fmtDate(post.date)}</span></div>
    </header>
    <article class="prose fade-in" style="animation-delay:.05s">${mdToHtml(post.content)}</article>
    <footer class="article-foot">
      <button class="dl-btn liquid liquid-sm" id="dlBtn" aria-label="下载本文的 Markdown 文件" title="下载 Markdown">
        <svg viewBox="0 0 24 24"><path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M4 20h16"/></svg>
      </button>
      <button class="share-btn liquid liquid-pill" id="shareBtn">
        <svg viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V3M8 7l4-4 4 4"/></svg>
        分享这篇文章
      </button>
    </footer>
    ${(prev || next) ? `<nav class="pager">
      ${prev ? `<a class="liquid liquid-wide" href="post.html?slug=${encodeURIComponent(prev.slug)}"><div class="lbl">上一篇</div><div class="ttl">${esc(prev.title)}</div></a>` : '<span></span>'}
      ${next ? `<a class="liquid liquid-wide next" href="post.html?slug=${encodeURIComponent(next.slug)}"><div class="lbl">下一篇</div><div class="ttl">${esc(next.title)}</div></a>` : '<span></span>'}
    </nav>` : ''}`

  // 下载 Markdown：posts.json 的 content 即原始 md，前面补一级标题后落盘
  $('#dlBtn')?.addEventListener('click', () => {
    const md = '# ' + post.title + '\n\n' + (post.content || '') + '\n'
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = (post.slug || 'post') + '.md'
    document.body.appendChild(a)
    a.click()
    // 锚点与 objectURL 都要晚点回收：立即移除会打断部分浏览器的下载流程
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url) }, 5000)
  })
  const btn = $('#shareBtn')
  const lbl = btn && [...btn.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim())  // 只换文字，保住左侧图标
  const say = (txt, ok) => {
    if (!btn) return
    if (lbl) lbl.nodeValue = txt; else btn.textContent = txt
    btn.classList.toggle('copied', !!ok)
    clearTimeout(btn._t)
    btn._t = setTimeout(() => {
      if (lbl) lbl.nodeValue = '分享这篇文章'; else btn.textContent = '分享这篇文章'
      btn.classList.remove('copied')
    }, 1600)
  }
  btn?.addEventListener('click', async () => {
    const url = location.href
    // 复制优先：反馈即时、结果明确。桌面 navigator.share 弹系统面板常无回执，取消时
    // AbortError 又被吞，用户看着就是「按了没反应」——这正是分享按钮时好时坏的来源。
    try { await navigator.clipboard.writeText(url); say('链接已复制', true); return } catch (e) {}
    try {
      if (navigator.share) { await navigator.share({ title: post.title, url }); say('已调起分享', true); return }
    } catch (e) { if (e && e.name === 'AbortError') return say('', false) }
    // 非安全上下文（http / file://）clipboard 与 share 都不存在：execCommand 兜底
    try {
      const ta = document.createElement('textarea'); ta.value = url
      ta.style.cssText = 'position:fixed;top:-999px;opacity:0'
      document.body.appendChild(ta); ta.select()
      const ok = document.execCommand('copy'); ta.remove()
      if (ok) { say('链接已复制', true); return }
    } catch (e) {}
    say('复制失败，请手动复制', false)
  })
}

/* ---------- 渲染：关于页 ---------- */
function renderAbout(data) {
  const site = data.site || {}, el = $('#about')
  if (!el) return
  document.title = `关于 · ${site.title || '博客'}`
  el.innerHTML = `
    <div class="about-head fade-in">
      <a class="avatar" href="index.html" aria-label="返回首页">${site.avatar
        ? `<img src="${esc(site.avatar)}" alt="${esc(site.author || '')} 的头像">`
        : ''}</a>
      <a class="about-name" href="index.html"><h1>${esc(site.author || '关于我')}</h1></a>
    </div>
    <div class="about-body fade-in" style="animation-delay:.06s">
      <div class="prose">${mdToHtml(site.about || '这里还没有内容。')}</div>
    </div>
    ${(site.links || []).length ? `<div class="links liquid liquid-wide">${site.links.map((l) => `
      <a class="link-btn" href="${esc(l.url)}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/></svg>
        ${esc(l.label)}
      </a>`).join('')}</div>` : ''}`
}

/* ---------- 首页滚动动画 ----------
   标题缩小并飞向左上角，位移按视口坐标逐帧补偿滚动量，
   因此滚过临界点后它会稳定停在顶部，而不是被正文带走。
   --------------------------------------------------- */
/* ---------- 首页：多语言问候语启动加载式轮换 ---------- */
// 每种语言用贴合自身的衬线字体栈，与全站 Anthropic Serif 气质统一
const SERIF = '"Anthropic Serif", "Times New Roman", Georgia, serif'
const GREETINGS = [
  { text: '你好',       font: '"Noto Serif SC", "Songti SC", "SimSun", serif' },
  { text: 'Hello',      font: SERIF },
  { text: 'こんにちは', font: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif' },
  { text: '안녕하세요', font: '"Apple SD Gothic Neo", "Batang", "Noto Serif KR", serif' },
  { text: 'Bonjour',    font: SERIF },
  { text: 'Hola',       font: SERIF },
  { text: 'Привет',     font: SERIF },
  { text: 'Ciao',       font: SERIF },
  { text: 'Olá',        font: SERIF },
  { text: 'नमस्ते',      font: '"Noto Serif Devanagari", serif' },
  { text: 'مرحبا',      font: '"Geeza Pro", "Noto Naskh Arabic", serif' },
  { text: 'Γεια σου',   font: SERIF }
]
function initGreeting() {
  if (document.body.dataset.page !== 'home') return
  const box = $('#greeting'), a = $('#greetA'), b = $('#greetB')
  if (!box || !a || !b) return
  const inkA = a.querySelector('.greet-ink'), inkB = b.querySelector('.greet-ink')
  if (!inkA || !inkB) return
  let idx = 0, timer = null, showingA = true
  a.style.fontFamily = GREETINGS[0].font   // 首帧字体
  inkA.textContent = GREETINGS[0].text

  // 双字交叉淡入：写入隐藏层内核 → 切换显示类 → 两层同时淡入淡出
  const advance = () => {
    idx = (idx + 1) % GREETINGS.length
    const g = GREETINGS[idx]
    const incoming = showingA ? b : a
    const incomingInk = showingA ? inkB : inkA
    incoming.style.fontFamily = g.font
    incomingInk.textContent = g.text
    // 先移除两个类强制重排，再加新类确保动画重播
    box.classList.remove('toA', 'toB'); void box.offsetWidth
    box.classList.add(showingA ? 'toB' : 'toA')
    showingA = !showingA
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => { advance(); schedule() }, 3600)
  }
  schedule()
}

function initHeroAnimation() {
  if (document.body.dataset.page !== 'home') return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const title = $('#siteTitle'), titleX = $('#titleX'), greeting = $('#greeting')

  // 度量封面位移：标题字号恒定，把固定定位的标题从左上基准位平移到水平居中 + 45% 高度
  // 用 offsetLeft/offsetTop/offsetWidth（布局坐标，不含 transform），不受过渡中间态干扰
  const measure = () => {
    if (!title || !titleX) return
    // 基准位：titleX 是 fixed，offsetLeft/Top 即视口坐标；标题宽度用 offsetWidth
    const baseLeft = titleX.offsetLeft
    const baseTop = titleX.offsetTop
    const w = title.offsetWidth
    // 封面目标：水平居中、顶部约 45% 高度
    const targetX = (innerWidth - w) / 2 - baseLeft
    const targetY = innerHeight * 0.45 - baseTop
    titleX.style.setProperty('--cover-x', targetX + 'px')
    title.style.setProperty('--cover-y', targetY + 'px')
    if (greeting) greeting.style.setProperty('--greet-y', (innerHeight * 0.56) + 'px')
  }
  measure()
  // 首屏：位移已就位，去掉 booting 让标题淡入（此间禁用过渡，不会走路径）
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.body.classList.remove('booting')
    document.body.classList.add('booted')
  }))
  addEventListener('resize', rafThrottle(measure))
  let lock = false
  const inCover = () => document.body.classList.contains('view-cover')
  const overlayOpen = () => document.documentElement.classList.contains('overlay-open')
  const armed = () => !lock && !overlayOpen()
  // 滚动宿主（见 style.css .page-scroll 注释）：视口级滚动条去掉两端 ▲▼ 的唯一办法
  // 只查一次并缓存：wheel 每次 querySelector 都是白给的主线程开销
  const ps = (() => { let el = null; return () => (el ||= document.querySelector('.page-scroll')) })()
  const scrollTop = () => (ps()?.scrollTop || 0)

  // 封面 → 文章简录：切视图类，滚回顶部，解锁滚动
  const toList = () => {
    if (!armed() || !inCover()) return
    lock = true
    document.body.classList.remove('view-cover')
    document.body.classList.add('view-list')
    ps()?.scrollTo({ top: 0, behavior: 'auto' })
    patchNavState({ view: 'list', scroll: 0 })
    setTimeout(() => { lock = false }, 750)
  }
  // 文章简录 → 封面：仅在列表顶部时；切回视图类并锁滚动
  const toCover = () => {
    if (!armed() || inCover() || scrollTop() > 24) return
    lock = true
    // 先让文章简录瞬间消失（无淡出残影），再切回封面
    document.body.classList.add('snap-back')
    document.body.classList.remove('view-list')
    document.body.classList.add('view-cover')
    ps()?.scrollTo({ top: 0, behavior: 'auto' })
    patchNavState({ view: 'cover', scroll: 0 })
    // 下一帧移除 snap-back，恢复 main 的过渡以备下次淡入
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('snap-back')))
    setTimeout(() => { lock = false }, 750)
  }

  addEventListener('wheel', (e) => {
    if (!armed()) return
    if (inCover() && e.deltaY > 0) { e.preventDefault(); toList() }
    else if (!inCover() && e.deltaY < 0 && scrollTop() <= 24) {
      e.preventDefault(); toCover()
    }
  }, { passive: false })

  // 手势：纵向主导时，上划进列表 / 顶部下划回封面；横向交给抽屉
  let startX = 0, startY = 0, fired = false
  addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX; startY = e.touches[0].clientY; fired = false
  }, { passive: true })
  addEventListener('touchmove', (e) => {
    // 触发视图切换后，同一次触摸的余下位移只吞掉，不让列表被残余滑动带离顶部
    if (fired) { if (e.cancelable) e.preventDefault(); return }
    if (!armed()) return
    const dx = e.touches[0].clientX - startX
    const dy = startY - e.touches[0].clientY
    if (Math.abs(dx) > Math.abs(dy) * 1.4) return
    if (inCover() && dy > 12) { fired = true; e.preventDefault(); toList() }
    else if (!inCover() && dy < -12 && scrollTop() <= 24) {
      fired = true; e.preventDefault(); toCover()
    }
  }, { passive: false })

  // 减少动态效果：直接以列表态呈现
  if (reduce) {
    document.body.classList.remove('view-cover')
    document.body.classList.add('view-list')
  }
}

/* ---------- 浏览历史：重建首页视图与滚动位置 ----------
   .page-scroll 是独立滚动宿主，整页恢复时浏览器不会替它还原位置；首页的封面 /
   列表还共用同一个 URL。把视图与滚动位置写进当前历史条目的 state（replaceState
   不新增历史），后退与刷新时先读 state 再渲染，避免落回封面顶部。 */
const NAV_KEY = '__blogNav'

function readNavState() {
  try {
    const s = history.state
    const n = s && typeof s === 'object' ? s[NAV_KEY] : null
    return n && typeof n === 'object' ? n : null
  } catch (e) { return null }
}

function patchNavState(patch) {
  try {
    const cur = history.state
    const base = cur && typeof cur === 'object' && !Array.isArray(cur) ? { ...cur } : {}
    const prev = base[NAV_KEY] && typeof base[NAV_KEY] === 'object' ? base[NAV_KEY] : {}
    base[NAV_KEY] = { ...prev, ...patch }
    history.replaceState(base, '', location.href)
  } catch (e) {}
}

// 有站内上一页才用 history.back()；外站直接进来或新标签打开时，绝不把访客带出站。
function canGoBackInside() {
  if (history.length < 2 || !document.referrer) return false
  try { return new URL(document.referrer).origin === location.origin } catch (e) { return false }
}

function getPageScroller() {
  return document.querySelector('.page-scroll')
}

function initHistoryScroll() {
  const el = getPageScroller()
  if (!el) return
  const state = readNavState()
  // 只在数据渲染完成后恢复，否则骨架屏太矮会把位置截成 0
  if (state && Number.isFinite(state.scroll) && state.scroll > 0) el.scrollTop = state.scroll
  let raf = 0
  el.addEventListener('scroll', () => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      patchNavState({ scroll: Math.round(el.scrollTop) })
    })
  }, { passive: true })
  addEventListener('pagehide', () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0 }
    patchNavState({ scroll: Math.round(el.scrollTop) })
  })
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    const s = readNavState()
    if (s && Number.isFinite(s.scroll)) el.scrollTop = s.scroll
  })
}

/* ---------- 页面切换转场：遮罩淡入 → 跳转 → 新页淡出 ---------- */
function initPageTransitions() {
  const veil = document.createElement('div')
  veil.className = 'page-veil'
  veil.id = 'pageVeil'
  document.body.appendChild(veil)

  let navTimer = 0
  let navigating = false
  const revealVeil = () => veil.classList.remove('hidden')
  const hideVeil = () => veil.classList.add('hidden')

  // 入场：双 rAF 确保初始不透明先绘制，再淡出
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!navigating) hideVeil()
  }))

  // 浏览器后退可能是整页重载，也可能直接恢复冻结的旧页（bfcache）：后者不会再跑
  // 上面的入场 rAF，所以必须在恢复时显式加回 hidden。之前误写成 remove，正好把
  // 整页盖成纯 --bg，表现为卡死在米白界面。
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    navigating = false
    if (navTimer) { clearTimeout(navTimer); navTimer = 0 }
    hideVeil()
  })

  // 离开时取消未触发的跳转并藏好遮罩，避免 bfcache 冻结一个盖着遮罩、
  // 恢复后还会被旧计时器突然带走的页面。
  addEventListener('pagehide', () => {
    if (navTimer) { clearTimeout(navTimer); navTimer = 0 }
    navigating = false
    hideVeil()
  })

  // 拦截站内页面链接：淡入遮罩后再跳转
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = e.target.closest('a[href]')
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return
    let url
    try { url = new URL(a.href, location.href) } catch (err) { return }
    if (url.origin !== location.origin || !/\.html$/.test(url.pathname)) return
    // 同页锚点不拦截
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return
    if (navigating) { e.preventDefault(); return }

    // data-back：站内返回箭头优先回到真正的上一页（文章 → 上一篇文章、列表 → 原文章）；
    // 直接打开、没有站内上一页的，才正常走 href 里的文章列表兜底。
    const goBack = a.hasAttribute('data-back') && canGoBackInside()
    e.preventDefault()
    navigating = true
    revealVeil()   // 淡入盖住旧页
    navTimer = setTimeout(() => {
      navTimer = 0
      if (goBack) history.back()
      else location.href = url.href
    }, 320)
  })
}

/* ---------- 代码块复制（事件委托，兼容动态渲染） ---------- */
const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
const OK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>'
const FAIL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'

function initCodeCopy() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.code-copy')
    if (!btn) return
    const code = btn.parentElement?.querySelector('code')
    if (!code) return
    let ok = false
    try {
      await navigator.clipboard.writeText(code.textContent)
      ok = true
    } catch (err) {
      // 非安全上下文或权限拒绝时降级到旧方案
      try {
        const ta = document.createElement('textarea')
        ta.value = code.textContent
        ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'
        document.body.appendChild(ta)
        ta.select()
        ok = document.execCommand('copy')
        ta.remove()
      } catch (e2) { ok = false }
    }
    btn.innerHTML = ok ? OK_ICON : FAIL_ICON
    btn.classList.remove('done', 'fail')
    btn.classList.add(ok ? 'done' : 'fail')
    btn.setAttribute('aria-label', ok ? '已复制' : '复制失败')
    clearTimeout(btn._t)
    btn._t = setTimeout(() => {
      btn.innerHTML = COPY_ICON
      btn.classList.remove('done', 'fail')
      btn.setAttribute('aria-label', '复制代码')
    }, 1600)
  })
}

/* ---------- 启动 ---------- */
/* ---------- 文章页：下滑后标题/日期移入顶部磨砂条 ---------- */
function initArticleDock() {
  const bar = $('#articleBar')
  const head = $('#article .article-head')
  const h1 = head?.querySelector('h1'), meta = head?.querySelector('.article-meta')
  const x = $('#barX'), t = $('#barTitle'), d = $('#barDate')
  if (!bar || !head || !h1 || !meta || !x || !t || !d) return
  t.textContent = h1.textContent.trim()
  d.textContent = meta.textContent.trim()
  let docked = false, busy = false

  // 静止位用 offset* 量（不受 transform 影响）；起点用实时 rect
  function offsets(on) {
    const restX = bar.offsetLeft + x.offsetLeft
    const restT = bar.offsetTop + x.offsetTop + t.offsetTop
    const restD = bar.offsetTop + x.offsetTop + d.offsetTop
    const r1 = h1.getBoundingClientRect(), r2 = meta.getBoundingClientRect()
    // 去程的起飞点不取「事件到达时的标题位置」：滚轮一档 ~100px 的单帧跳变会把标题
    // 推过停靠位（起手偏移翻负 → 向下），触控板逐格滚又让起手忽高忽低。
    // 改成回溯到标题越过触发线的那一格位置（lift = 越过的距离），起手姿势恒定：
    // 标题贴着触发线、日期同步上抬，永远在栏位下方 → 副本必先向上飞。
    // 回程要落到标题此刻的真实位置，不做回溯。
    const lift = on ? Math.max(0, line() - r1.top) : 0
    return { dx: r1.left - restX, dyT: r1.top + lift - restT, dyD: r2.top + lift - restD }
  }
  function glide(on) {
    if (busy) return
    busy = true
    const o = offsets(on)
    document.body.classList.add('post-arm')          // 关过渡，写入起点
    x.style.setProperty('--bar-dx', o.dx + 'px')
    t.style.setProperty('--bar-dy', o.dyT + 'px')
    d.style.setProperty('--bar-dy', o.dyD + 'px')
    void x.offsetWidth                              // 强制刷新：起点无过渡落位
    requestAnimationFrame(() => {
      busy = false
      docked = on
      document.body.classList.remove('post-arm')
      document.body.classList.toggle('post-docked', on)
      document.body.classList.toggle('post-free', !on)
    })
  }
  // 触发线：磨砂条 80% 高度。锚「标题顶边」而非「标题整体没入」——
  // 旧规则 head.bottom <= 条下沿+8 要滚到 ~107px 才触发，而标题在 ~75px 处就越过栏位，
  // 起手偏移已翻负，向上运动变成向下，观感成了「先下后左」。
  // 抬高到 80% 让竖 leg 有 ~46px 行程，先上后左才看得见。
  const line = () => (bar.offsetTop + bar.offsetHeight) * 0.8
  // 滚动宿主迁移：页面滚动改在 .page-scroll 上（视口级滚动条去不掉两端 ▲▼），
  // window 的 scroll 事件不再触发，改监听宿主元素
  const scroller = document.querySelector('.page-scroll') || window
  const scrollYNow = () => (scroller === window ? window.scrollY : scroller.scrollTop)
  // 滚动帧里只做减法，不读布局：getBoundingClientRect / offsetTop 每帧读一次就是
  // 一次强制重排，高刷屏上 100+ 次/秒的强制重排是掉帧大户。标题与触发线在文档
  // 坐标系里是常量，只在首帧、字体就绪、resize 时重算，滚动时换算成视口坐标即可
  let titleTop = 0, armLine = 0
  function measureDock() {
    titleTop = h1.getBoundingClientRect().top + scrollYNow()
    armLine = line()
  }
  function tick() {
    const y = scrollYNow()
    const top = titleTop - y                        // 正文标题顶边此刻的视口坐标
    // 回顶兜底：scrollTop 触顶（<=16px）时无条件解锁。本地三视口复现「回顶不消失」
    // 全部失败（末态均 post-free），但实机惯性/回弹滚动可能把末态停在 docked——
    // 用滚动位置而非标题位置做硬兜底，回到顶部就必然消失
    const atTop = y <= 16
    // 回程留 14px 回差，避免停在触发线附近反复上锁/解锁
    const on = atTop ? false : (docked ? top <= armLine + 14 : top <= armLine)
    if (on !== docked) glide(on)
  }
  let raf = 0
  scroller.addEventListener('scroll', () => {
    if (raf) return
    raf = requestAnimationFrame(() => { raf = 0; tick() })
  }, { passive: true })
  const remeasure = rafThrottle(() => { measureDock(); tick() })
  addEventListener('resize', remeasure)
  addEventListener('load', remeasure)
  if (document.fonts?.ready) document.fonts.ready.then(remeasure)
  measureDock()
  tick()
}

/* ---------- 预热磨砂玻璃图层 ----------
   Chrome 第一次真正合成一块 backdrop-filter 玻璃时要现建图层和模糊缓冲：文章页顶栏
   首次停靠实测掉 67–75ms 单帧（紧跟 46ms）、首页封面首次进列表掉 58ms，240Hz 屏上
   都是一次看得见的停顿。加载后趁空闲让这两处玻璃以 0.4% 不透明度画两帧（样式见
   style.css 末尾「首次切换预热」），图层就绪后真实切换不再现建。
   只加 body.warm、两帧后移除；用户若已切换过视图（层已现建）直接跳过，绝不动
   view-cover / view-list / post-docked 这些真实状态类，交互随时打断都安全。 */
function warmGlassLayers() {
  const page = document.body.dataset.page
  if (page !== 'home' && page !== 'post') return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let done = false
  const run = () => {
    if (done) return
    done = true
    const b = document.body
    // 已进列表 / 已停靠 = 玻璃层已现建，再预热会把内容压到 0.4% 闪一下
    if (page === 'home' ? !b.classList.contains('view-cover') : b.classList.contains('post-docked')) return
    b.classList.add('warm')
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove('warm')))
  }
  // 首页等标题淡入（.8s、延迟 .1s）走完再预热，不和首屏动画抢帧
  setTimeout(run, page === 'home' ? 1050 : 700)
}

/* ---------- Liquid Glass：运行时注入边缘折射贴图 ----------
   CSS 的基础材质只是半透明磨砂。这里检测 backdrop-filter 是否接受 SVG url()，
   只在支持时生成位移贴图并挂上 <html class="liquid-ok">，让 .liquid 的元素在磨砂前
   加一层只在边缘弯折的透镜。贴图 128×128：中心严格中性灰（零位移），圆角内沿
   R0 外以 smoothstep 升起，法线方向决定弯折方向。圆形按钮用圆、胶囊和大卡片用
   超椭圆。五个滤镜共享两张贴图，scale 按部件大小分别给出，中心采样不动所以清晰。
   不支持或生成失败时什么都不挂，元素留在基础磨砂，不会出现无背景的透明玻璃。

   SVG 背景滤镜只对 Chromium 开启：WebKit（iPhone 上所有浏览器）虽然接受
   url() 语法，但真机合成时透镜层会与按钮内容脱节，滑动/缩放期间尤其明显。
   这与相簿项目的取舍一致；Safari / 微信内置浏览器等只保留纯磨砂玻璃。
   另外玻璃在过渡、按住与拖动期间临时退回纯磨砂（html.liquid-motion），
   落位静止后再恢复折射，避免逐帧重采样造成图标或零件错位。 */
function initLiquidGlass() {
  const root = document.documentElement
  if (root.classList.contains('liquid-ok')) return

  /* 运动期间暂停透镜：CSS 规则 html.liquid-ok.liquid-motion .liquid 会切回纯磨砂。
     过渡事件覆盖抽屉/面板滑入、卡片展开、FAB 按压与首页切换；按住/拖动没有过渡
     事件，用 pointer 跟踪兜底（按住玻璃控件立即暂停；在面板内拖动 5px 后暂停）。 */
  let motionHolds = 0
  const motionTransitions = new Map()
  const syncLiquidMotion = () => {
    root.classList.toggle('liquid-motion', motionHolds > 0 || motionTransitions.size > 0)
  }
  const holdMotion = () => { motionHolds++; syncLiquidMotion() }
  const releaseMotion = () => { motionHolds = Math.max(0, motionHolds - 1); syncLiquidMotion() }
  const movingProps = new Set(['transform', 'opacity', 'height'])
  const glassOf = (t) => t instanceof Element ? t.closest('.liquid') : null
  const settleTransition = (e) => {
    if (!movingProps.has(e.propertyName)) return
    const counts = motionTransitions.get(e.target)
    if (!counts) return
    const n = (counts.get(e.propertyName) || 0) - 1
    if (n > 0) counts.set(e.propertyName, n)
    else {
      counts.delete(e.propertyName)
      if (!counts.size) motionTransitions.delete(e.target)
    }
    syncLiquidMotion()
  }
  document.addEventListener('transitionrun', (e) => {
    if (!movingProps.has(e.propertyName)) return
    const t = e.target
    if (!(t instanceof Element) || !t.classList.contains('liquid')) return
    let counts = motionTransitions.get(t)
    if (!counts) motionTransitions.set(t, counts = new Map())
    counts.set(e.propertyName, (counts.get(e.propertyName) || 0) + 1)
    syncLiquidMotion()
  }, true)
  document.addEventListener('transitionend', settleTransition, true)
  document.addEventListener('transitioncancel', settleTransition, true)

  const drags = new Map()
  document.addEventListener('pointerdown', (e) => {
    const glass = glassOf(e.target)
    if (!glass) return
    // 直接按住玻璃控件时立刻切回磨砂；按在面板内容上则等真正拖动/滚动时再切
    const held = e.target === glass || (glass.matches('button, a') && glass.contains(e.target))
    drags.set(e.pointerId, { glass, x: e.clientX, y: e.clientY, held })
    if (held) holdMotion()
  }, true)
  document.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId)
    if (!d || d.held) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.held = true
    holdMotion()
  }, { capture: true, passive: true })
  const endPointer = (e) => {
    const d = drags.get(e.pointerId)
    if (!d) return
    drags.delete(e.pointerId)
    // 留一点缓冲，让松手后触发的滑入/回弹过渡先接管，避免折射闪回一帧
    if (d.held) setTimeout(releaseMotion, 90)
  }
  document.addEventListener('pointerup', endPointer, true)
  document.addEventListener('pointercancel', endPointer, true)

  // 仅 Chromium 开启 SVG 背景滤镜：iPhone / iPad 上所有浏览器都跑 WebKit
  // （接受 url() 但真机合成不稳定），必须排除；macOS Safari / Firefox 没有
  // Chromium 品牌或 Chrome UA，自然落在磨砂兜底里。
  const ua = navigator.userAgent || ''
  const brands = navigator.userAgentData && navigator.userAgentData.brands
  const appleTouch = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1)
  const chromium = !appleTouch && (Array.isArray(brands)
    ? brands.some((b) => /Chromium/i.test(b.brand || ''))
    : /(?:Chrome|Chromium|Edg|OPR)\//.test(ua) && !/(?:Firefox|FxiOS|CriOS|EdgiOS)\//.test(ua))
  if (!chromium) return
  if (!(CSS.supports('backdrop-filter', 'url(#liquidLensCard)') || CSS.supports('-webkit-backdrop-filter', 'url(#liquidLensCard)'))) return
  const NS = 'http://www.w3.org/2000/svg'
  const XLINK = 'http://www.w3.org/1999/xlink'
  const size = 128
  const makeMap = (circular) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    const image = ctx.createImageData(size, size)
    const data = image.data
    const R0 = circular ? .64 : .76
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x + .5) / size * 2 - 1
        const ny = (y + .5) / size * 2 - 1
        // 超椭圆（p=4）贴合圆角矩形；内圈以内 u=0，通道恰好 127.5 → 零位移
        const r = circular ? Math.hypot(nx, ny) : Math.pow(Math.abs(nx) ** 4 + Math.abs(ny) ** 4, .25)
        const u = Math.max(0, Math.min(1, (r - R0) / (1 - R0)))
        const e = u * u * (3 - 2 * u)
        const i = (y * size + x) * 4
        data[i] = Math.round((.5 + .5 * nx * e) * 255)
        data[i + 1] = Math.round((.5 + .5 * ny * e) * 255)
        data[i + 2] = 128
        data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
    return canvas.toDataURL('image/png')
  }
  let roundMap, softMap
  try { roundMap = makeMap(true); softMap = makeMap(false) } catch (e) { return }
  if (!roundMap || !softMap) return
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  // 不能 display:none（部分浏览器不加载其中的滤镜）；用 0 尺寸留在文档流外
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'
  const defs = document.createElementNS(NS, 'defs')
  svg.appendChild(defs)
  const filters = [
    ['liquidLensCard', softMap, .085],
    ['liquidLensPill', softMap, .14],
    ['liquidLensWide', softMap, .05],
    ['liquidLensPanel', softMap, .06],
    ['liquidLensSm', roundMap, .24],
  ]
  // 手机端另建一套同贴图、低强度的滤镜。位移以元素的 objectBoundingBox 为单位，
  // 同一 scale 在宽胶囊/分页卡上会被横向放大（例如 .14 × 130px ≈ 18px），
  // 触屏上看起来像整块内容错位。Phone 版把强度降到 42%，仍保留边缘的细微弯折，
  // 而中心清晰、高光与磨砂完全不变；后面的移动端媒体查询负责切换 --lg-refract。
  for (const [id, map, scale] of filters) for (const [suffix, factor] of [['', 1], ['Phone', .42]]) {
    const filter = document.createElementNS(NS, 'filter')
    for (const [k, v] of Object.entries({ id: id + suffix, x: '-15%', y: '-15%', width: '130%', height: '130%', filterUnits: 'objectBoundingBox', primitiveUnits: 'objectBoundingBox', 'color-interpolation-filters': 'sRGB' })) filter.setAttribute(k, v)
    const img = document.createElementNS(NS, 'feImage')
    for (const [k, v] of Object.entries({ x: '0', y: '0', width: '1', height: '1', preserveAspectRatio: 'none', result: 'map' })) img.setAttribute(k, v)
    img.setAttribute('href', map)
    img.setAttributeNS(XLINK, 'xlink:href', map)
    const disp = document.createElementNS(NS, 'feDisplacementMap')
    for (const [k, v] of Object.entries({ in: 'SourceGraphic', in2: 'map', scale: String(+(scale * factor).toFixed(4)), xChannelSelector: 'R', yChannelSelector: 'G' })) disp.setAttribute(k, v)
    filter.append(img, disp)
    defs.appendChild(filter)
  }
  document.documentElement.appendChild(svg)
  // 两张贴图都解码成功才启用折射；否则保持基础磨砂
  const loaded = [roundMap, softMap].map((src) => new Promise((resolve) => {
    const im = new Image()
    im.onload = () => resolve(true)
    im.onerror = () => resolve(false)
    im.src = src
  }))
  Promise.all(loaded).then((done) => {
    if (!done.every(Boolean)) return
    requestAnimationFrame(() => root.classList.add('liquid-ok'))
  })
}

async function boot() {
  const page = document.body.dataset.page
  // 后退 / 刷新回到列表条目时，要在首帧直接就位，不能先闪回封面
  const fromQuery = page === 'home' && new URLSearchParams(location.search).get('view') === 'list'
  const nav = readNavState()
  const homeList = page === 'home' && (nav?.view === 'list' || fromQuery)
  if (homeList) {
    document.body.classList.remove('view-cover')
    document.body.classList.add('view-list')
  }
  if (fromQuery) {
    // 兜底链接的 ?view=list 只负责把列表态带进来，随后还原成干净地址
    const q = new URLSearchParams(location.search)
    q.delete('view')
    const qs = q.toString()
    try { history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash) } catch (e) {}
  }
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual' } catch (e) {}
  patchNavState(page === 'home' ? { page, view: homeList ? 'list' : 'cover' } : { page })
  initPrefs()
  initLiquidGlass()
  initPageTransitions()
  buildChrome()
  initDrawer()
  initSettings()
  initUpdatesSheet()
  initCodeCopy()
  try {
    const data = await loadData()
    fillDrawer(data)
    if (page === 'home') renderList(data)
    else if (page === 'post') renderPost(data)
    else if (page === 'about') renderAbout(data)

    if (page === 'home' && data.site?.title) document.title = data.site.title
    const year = $('#year')
    if (year) year.textContent = new Date().getFullYear()

    if (page === 'home') { initGreeting(); initHeroAnimation() }
    else if (page === 'post') initArticleDock()
    if (page === 'home') patchNavState({ view: document.body.classList.contains('view-list') ? 'list' : 'cover' })
    initHistoryScroll()
    warmGlassLayers()
  } catch (e) {
    const box = $('#posts') || $('#article') || $('#about')
    if (box) box.innerHTML = `<div class="empty">内容加载失败：${esc(e.message)}<br><br>请确认 posts.json 存在且格式正确。</div>`
  }
}

boot()
