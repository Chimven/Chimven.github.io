#!/usr/bin/env node
/* 博客构建：src/ 手写源 -> 根目录发布产物（GitHub Pages 直接用的就是根目录）。
 *
 * 产物（均在根目录，hash 命名即长期缓存）：
 *   index.html / post.html / about.html / 404.html  最小化 + 内联数据 + favicon
 *   assets/style.<hash>.css                          CSS（字体引用改为 hash 文件）
 *   assets/app.<hash>.js                             app.js 原样拷贝
 *   assets/avatar.<hash>.jpg                         1080 -> 256 重压缩
 *   assets/fonts/AnthropicSerif.<hash>.woff2         按站点实际字符子集化
 *   assets/fonts/NotoSerifSC.<hash>.woff2            同上
 *
 * 依赖：Node >= 18 + Python(fonttools/brotli/PIL)。零 npm 包。
 * 用法：node tools/build.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'src')
const TMP = path.join(ROOT, 'tools', '.build')
const OUT = ROOT

const sha8 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)

/* ---------------- CSS 压缩（保守：不动 calc()/字符串/相邻选择器空格） ---------------- */
function minifyCss (css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '')          // 去注释
  let out = '', i = 0, str = null, paren = 0, last = ''
  while (i < css.length) {
    const c = css[i]
    if (str) { out += c; if (c === '\\') out += css[++i]; else if (c === str) str = null; i++; last = c; continue }
    if (c === '"' || c === "'") { str = c; out += c; i++; last = c; continue }
    if (/\s/.test(c)) {
      let j = i; while (j < css.length && /\s/.test(css[j])) j++
      const next = css[j] || ''
      if (paren > 0 || (last && !'{};:,>'.includes(last)) && (next && !'{};:,>'.includes(next))) out += ' '
      i = j; continue
    }
    if (c === '(') paren++
    if (c === ')') paren--
    out += c; last = c; i++
  }
  return out.replace(/\s*([{};,:>])\s*/g, '$1').trim()
}

/* ---------------- HTML 压缩（保护 script/pre/textarea/style 内容原样） ---------------- */
function minifyHtml (html) {
  // 不能直接用 split(带捕获组)：捕获组会作为独立片段回到数组里，join 后每个
  // <script>/<style>/<pre>/<textarea> 块后面都会多出一段标签名文本（如 "script"），
  // 渲染到页面上就是左上角一行乱字。这里先把整块挖出来存下标，压缩其余部分再放回。
  const kept = []
  const masked = html.replace(/<(script|pre|textarea|style)([\s>][\s\S]*?<\/\1>)/gi,
    (m) => { kept.push(m); return '\u0000' + (kept.length - 1) + '\u0000' })
  const squeezed = masked.replace(/\s+/g, ' ').replace(/>\s+</g, '><')
  return squeezed.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[+i]).trim()
}

function jsonForHtml (obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

function rmrf (p) { fs.rmSync(p, { recursive: true, force: true }) }

function main () {
  rmrf(TMP); fs.mkdirSync(TMP, { recursive: true })

  // 1) 图片与字体（python 助手）
  execFileSync('python', [path.join(ROOT, 'tools/image_assets.py'), path.join(SRC, 'assets'), TMP], { stdio: 'inherit' })
  execFileSync('python', [path.join(ROOT, 'tools/subset_fonts.py'), SRC, TMP], { stdio: 'inherit' })

  // 2) 哈希资产：清掉旧的根目录产物再重建
  rmrf(path.join(OUT, 'assets'))
  for (const f of ['index.html', 'post.html', 'about.html', '404.html', 'posts.json', 'avatar.jpg']) {
    fs.rmSync(path.join(OUT, f), { force: true })
  }
  fs.mkdirSync(path.join(OUT, 'assets', 'fonts'), { recursive: true })

  const report = []
  const emit = (rel, bytes) => report.push([rel, bytes])

  // 3) 字体文件落地（+hash）
  const fontHash = {}
  for (const fam of ['AnthropicSerif', 'NotoSerifSC']) {
    const buf = fs.readFileSync(path.join(TMP, fam + '.woff2'))
    const h = sha8(buf)
    const name = fam + '.' + h + '.woff2'
    fs.writeFileSync(path.join(OUT, 'assets', 'fonts', name), buf)
    fontHash[fam] = h
    emit('assets/fonts/' + name, buf.length)
  }

  // 4) CSS
  let css = fs.readFileSync(path.join(SRC, 'assets', 'style.css'), 'utf8')
  css = css.replace(/url\("fonts\/(AnthropicSerif|NotoSerifSC)\.woff2"\)/g,
    (_, fam) => 'url("fonts/' + fam + '.' + fontHash[fam] + '.woff2")')
  const cssBuf = Buffer.from(minifyCss(css), 'utf8')
  const cssName = 'style.' + sha8(cssBuf) + '.css'
  fs.writeFileSync(path.join(OUT, 'assets', cssName), cssBuf)
  emit('assets/' + cssName, cssBuf.length)

  // 5) app.js 原样拷贝
  const appBuf = fs.readFileSync(path.join(SRC, 'assets', 'app.js'))
  const appName = 'app.' + sha8(appBuf) + '.js'
  fs.writeFileSync(path.join(OUT, 'assets', appName), appBuf)
  emit('assets/' + appName, appBuf.length)

  // 6) 头像（数据里的引用换成哈希名）
  const avBuf = fs.readFileSync(path.join(TMP, 'avatar.jpg'))
  const avName = 'avatar.' + sha8(avBuf) + '.jpg'
  fs.writeFileSync(path.join(OUT, 'assets', avName), avBuf)
  emit('assets/' + avName, avBuf.length)

  const data = JSON.parse(fs.readFileSync(path.join(SRC, 'posts.json'), 'utf8'))
  if (data.site && typeof data.site.avatar === 'string' && data.site.avatar && !/^(data:|https?:)/.test(data.site.avatar)) {
    data.site.avatar = 'assets/' + avName
  }

  // 7) favicon + 手机图标（实体文件，替代原来的 data URI）
  const iconFiles = ['favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'favicon-192x192.png', 'favicon-512x512.png', 'apple-touch-icon.png']
  for (const f of iconFiles) {
    const b = fs.readFileSync(path.join(TMP, f))
    fs.writeFileSync(path.join(OUT, f), b)
    emit(f, b.length)
  }
  const manifest = {
    name: 'Chimven 的博客', short_name: 'Chimven 的博客', start_url: './',
    display: 'standalone', background_color: '#FBFAF8', theme_color: '#FBFAF8',
    icons: [
      { src: 'favicon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'favicon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
  const manifestBuf = Buffer.from(JSON.stringify(manifest))
  fs.writeFileSync(path.join(OUT, 'site.webmanifest'), manifestBuf)
  emit('site.webmanifest', manifestBuf.length)
  const faviconLink = [
    '<link rel="icon" href="favicon.ico" sizes="any">',
    '<link rel="icon" type="image/png" sizes="32x32" href="favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">',
    '<link rel="manifest" href="site.webmanifest">',
  ].join('')

  // 8) 三个主页面 + 404
  const fontPreload = (fam) => '<link rel="preload" href="assets/fonts/' + fam + '.' + fontHash[fam] + '.woff2" as="font" type="font/woff2" crossorigin>'
  for (const page of ['index.html', 'post.html', 'about.html', '404.html']) {
    let html = fs.readFileSync(path.join(SRC, page), 'utf8')
    html = html.replace(/<link rel="icon"[^>]*>/, faviconLink)
    html = html.replace(/<!--\s*字体已 base64 内嵌[\s\S]*?-->\s*/, '')
    html = html.replace(/(<link rel="stylesheet" href="assets\/style\.css"[^>]*>)/,
      (m) => fontPreload('AnthropicSerif') + fontPreload('NotoSerifSC') + m.replace('assets/style.css', 'assets/' + cssName))
    html = html.replace(/<script src="assets\/app\.js"><\/script>/,
      '<script src="assets/' + appName + '"></script>')
    if (page !== '404.html') {
      html = html.replace('</head>', '<script type="application/json" id="posts-data">' + jsonForHtml(data) + '</script></head>')
    }
    const buf = Buffer.from(minifyHtml(html), 'utf8')
    fs.writeFileSync(path.join(OUT, page), buf)
    emit(page, buf.length)
  }

  const pad = Math.max(...report.map((r) => r[0].length))
  for (const [rel, bytes] of report) console.log('  ' + rel.padEnd(pad) + '  ' + (bytes / 1024).toFixed(1) + ' KB')
  const total = report.reduce((a, r) => a + r[1], 0)
  console.log('== build ok: ' + (total / 1024).toFixed(1) + ' KB, ' + report.length + ' files ==')
}

main()
