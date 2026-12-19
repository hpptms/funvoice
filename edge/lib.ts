import { STATIC_PAGES, type StaticSlug } from './content'
import { DEFAULT_DESCRIPTION, SITE_NAME, pageTitle } from './seo'

export { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_NAME, summarize } from './seo'

// Cloudflare Pages Functions の共通処理。
// functions/ 以下のファイルはそのままURLになるため、共通コードはこのディレクトリに置く。

export interface Env {
  /** Pages の静的ファイル（dist/）を取得するためのバインディング */
  ASSETS: Fetcher
  /** Macのバックエンド（Cloudflare Tunnel のホスト名）例: https://api-origin.example.com */
  API_ORIGIN: string
  /** バックエンドと共有するシークレット。これが無いリクエストはバックエンドが拒否する */
  PROXY_SECRET: string
  /** 正規URL（canonical）に使うサイトのURL。未設定ならリクエストのオリジン。これ以外のホストからのアクセスは _middleware で拒否する */
  SITE_URL?: string
  /**
   * 管理画面の公開パス（先頭の / なし）。シークレットとして登録し、リポジトリには書かない。
   * このパスへのアクセスだけをバックエンドの管理画面（/admin-ui）へ中継する（functions/_middleware.ts）。未設定なら管理画面は開けない
   */
  ADMIN_PATH?: string
  /**
   * Cloudflare Access のサービストークン（任意）。API_ORIGIN を Access で保護すると、
   * このトークンを持たないリクエストは Cloudflare の入口で止まり、Macまで届かない
   */
  CF_ACCESS_CLIENT_ID?: string
  CF_ACCESS_CLIENT_SECRET?: string
}

// ---- API ----

export function clientIP(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? ''
}

/** バックエンドへのリクエスト用ヘッダ。閲覧者が送ってきた同名ヘッダは必ず上書きする（偽装対策） */
export function backendHeaders(env: Env, request: Request, base?: Headers): Headers {
  const headers = new Headers(base)
  for (const h of [
    'host',
    'x-fv-client-ip',
    'x-fv-proxy-secret',
    'x-forwarded-for',
    'x-real-ip',
    'cf-access-client-id',
    'cf-access-client-secret',
  ])
    headers.delete(h)
  headers.set('X-FV-Client-IP', clientIP(request))
  headers.set('X-FV-Proxy-Secret', env.PROXY_SECRET)
  if (env.CF_ACCESS_CLIENT_ID && env.CF_ACCESS_CLIENT_SECRET) {
    headers.set('CF-Access-Client-Id', env.CF_ACCESS_CLIENT_ID)
    headers.set('CF-Access-Client-Secret', env.CF_ACCESS_CLIENT_SECRET)
  }
  return headers
}

// ---- エスケープ ----

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** <script> 内に埋め込むJSON。</script> で抜け出されないよう < などをエスケープする */
export function safeJSON(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/** http(s) 以外のURL（javascript: など）は捨てる */
export function safeUrl(u: string | undefined | null): string | null {
  if (!u) return null
  try {
    const url = new URL(u)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

export function siteOrigin(env: Env, request: Request): string {
  return (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '')
}

// ---- HTML ----

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  // MUI(emotion) がインラインstyleを使うため style-src のみ 'unsafe-inline' を許可。スクリプトは自サイトのファイルのみ
  'Content-Security-Policy': [
    "default-src 'self'",
    // Google タグマネージャー / GA4（src/lib/analytics.ts）、ユーザー登録の人間チェック（Cloudflare Turnstile）、
    // Cloudflare Web Analytics（Pages が自動で読み込むビーコン。送信先は cloudflareinsights.com）
    "script-src 'self' https://www.googletagmanager.com https://challenges.cloudflare.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline'",
    // コメントに貼られた画像は元のサイトから直接表示するため、https の画像は許可する（画像はスクリプトを実行できない）
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    // GA4 の送信先。*.analytics.google.com はサブドメインのみで analytics.google.com 自体に一致しないため別に書く。
    // www.google.com・*.g.doubleclick.net は Google シグナル（ユーザー属性）用の送信先
    "connect-src 'self' https://api.cloudinary.com https://cloudflareinsights.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://*.googletagmanager.com https://www.google.com https://*.g.doubleclick.net",
    // 埋め込みプレーヤーは YouTube（Cookie を使わない youtube-nocookie.com）・Vimeo・ニコニコ動画だけを許可する
    // 人間チェック（Turnstile）も iframe で表示される
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://embed.nicovideo.jp https://challenges.cloudflare.com",
    // コメントに貼られた https の動画ファイル（押すまで読み込まない）
    "media-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
}

export interface PageMeta {
  title?: string
  description?: string
  /** 正規URL（絶対URL） */
  canonical: string
  noindex?: boolean
  ogType?: 'website' | 'article' | 'video.tv_show' | 'video.movie'
  /** SNSで共有したときに表示する画像（絶対URL）。省略時はサイト共通のカード画像 */
  ogImage?: string
  /** ogImage の代替テキスト */
  ogImageAlt?: string
  jsonLd?: unknown
  /** JSなしでも読める本文（#root に入れる。React起動時に置き換わる） */
  bodyHtml?: string
  /** SPAに渡す初期データ（APIの二重取得を避ける） */
  initialData?: { id: string; data: unknown }
  /** 画面の一番上に出る画像（LCP）。JSの実行を待たずに取りに行かせる */
  preloadImage?: string
  status?: number
}

/**
 * renderPage が返すページに付ける内部用の目印（_middleware が見て外す）。
 * 目印の無い HTML は、Functions に一致しなかったパスへの Pages の SPA フォールバック（= 存在しないページ）
 */
export const PAGE_MARKER = 'X-FV-Page'

/** SPAの index.html に、ページごとのmeta・構造化データ・本文を埋め込んで返す */
export async function renderPage(env: Env, request: Request, meta: PageMeta): Promise<Response> {
  const shell = await env.ASSETS.fetch(new URL('/', request.url))
  const title = pageTitle(meta.title)
  const description = meta.description ?? DEFAULT_DESCRIPTION
  // 画像の無いページは、サイト共通のカード画像（バックエンドが描く 1200x630 の PNG）
  const origin = siteOrigin(env, request)
  const ogImage = meta.ogImage ?? `${origin}/api/og/site.png`
  // 自サイトで描いたカード画像（/api/og/）は大きさが決まっているので、SNS が画像を取りに行く前に枠を確保できる
  const ownCard = ogImage.startsWith(`${origin}/api/og/`)

  // meta はすべて escapeHtml（& < > " ' を変換）を通して自前で出力する
  const head = [
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:type" content="${meta.ogType ?? 'website'}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
    ownCard ? `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : '',
    `<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt ?? title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    meta.noindex ? `<meta name="robots" content="noindex, follow">` : '',
    meta.jsonLd ? `<script type="application/ld+json">${safeJSON(meta.jsonLd)}</script>` : '',
    // 画面側の <img> と同じく Referer を送らない（違うと先読みが使い回されない）
    meta.preloadImage
      ? `<link rel="preload" as="image" href="${escapeHtml(meta.preloadImage)}" fetchpriority="high" referrerpolicy="no-referrer">`
      : '',
  ].join('')

  let rewriter = new HTMLRewriter()
    .on('title', { element: (e) => void e.setInnerContent(title) })
    .on('meta[name="description"]', { element: (e) => void e.remove() })
    // index.html のデフォルト値を消してから入れ直す（重複防止）
    .on('meta[property^="og:"]', { element: (e) => void e.remove() })
    .on('meta[name^="twitter:"]', { element: (e) => void e.remove() })
    .on('link[rel="canonical"]', { element: (e) => void e.remove() })
    .on('head', { element: (e) => void e.append(head, { html: true }) })

  if (meta.bodyHtml) {
    // index.html の #root にある仮のヘッダー（.fv-boot）は残し、その後ろに本文を足す
    rewriter = rewriter.on('#root', { element: (e) => void e.append(meta.bodyHtml!, { html: true }) })
  }
  if (meta.initialData) {
    const { id, data } = meta.initialData
    rewriter = rewriter.on('body', {
      element: (e) => void e.prepend(`<script id="${id}" type="application/json">${safeJSON(data)}</script>`, { html: true }),
    })
  }

  const res = rewriter.transform(shell)
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v)
  headers.set('Content-Type', 'text/html; charset=utf-8')
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
  if (meta.noindex) headers.set('X-Robots-Tag', 'noindex')
  headers.set(PAGE_MARKER, '1')
  return new Response(res.body, { status: meta.status ?? 200, headers })
}

/** 一覧の先頭の作品カードの画像（src/components/works/WorkCardMedia.tsx と同じ選び方）。無ければ undefined */
export function firstCardImage(works: ApiWork[]): string | undefined {
  const w = works[0]
  if (!w) return undefined
  if (w.image) return w.image.thumbUrl
  return w.youtubeId && /^[A-Za-z0-9_-]{11}$/.test(w.youtubeId) ? `https://i.ytimg.com/vi/${w.youtubeId}/mqdefault.jpg` : undefined
}

/**
 * JSなしで読めるページ本文の外枠。検索エンジン・JS無効の閲覧者向け。
 * fv-ssr クラスは index.html のCSSで、JSが動く環境では見えないようにしている（React起動までの素のHTMLのちらつき防止）
 */
export function shellHtml(inner: string): string {
  return `<main class="fv-ssr" style="max-width:960px;margin:0 auto;padding:24px 16px;font-family:monospace;line-height:1.7">` +
    `<nav><a href="/">${SITE_NAME}</a> / <a href="/tags">タグ</a> / <a href="/voice-actors">声優</a> / <a href="/studios">制作会社</a> / <a href="/ranking/sequel">ランキング</a></nav>${inner}</main>`
}

/** 作品へのリンクの一覧（続編希望／キレイに終わった の票数付き） */
export function workLinkList(works: { id: number; title: string; sequel: number; complete: number; summary?: string }[]): string {
  return `<ul>${works
    .map(
      (w) =>
        `<li><a href="/works/${w.id}">${escapeHtml(w.title)}</a>${w.summary ? `（${escapeHtml(w.summary)}）` : ''}` +
        ` 続編希望 ${w.sequel} / キレイに終わった ${w.complete}</li>`,
    )
    .join('')}</ul>`
}

// ---- 作品の画像 ----

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/

/** YouTube のサムネイル（480x360。画面の YouTubeEmbed と同じ画像） */
export function youtubeThumbnailUrl(id: string | undefined): string | undefined {
  return id && YOUTUBE_ID_RE.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined
}

/**
 * 構造化データ・sitemap に載せる作品の画像。Cloudinary に取り込んだ画像（JPEGで配信）か、YouTube のサムネイル。
 * 外部サイトの画像URL（引用元）は直接使わない
 */
export function workImageUrl(w: { youtubeId?: string; image?: { fullUrl: string } }): string | undefined {
  return w.image ? w.image.fullUrl.replace('f_webp,fl_awebp', 'f_jpg') : youtubeThumbnailUrl(w.youtubeId)
}

/** 秒 → ISO 8601 の長さ（281 → PT4M41S） */
export function isoDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`
}

// ---- API の型（frontend/src/api/client.ts と同じ形） ----

export interface ApiTag {
  id: number
  name: string
  kind: 'source' | 'genre' | 'season' | 'other'
  workCount?: number
}
export interface ApiPeopleIndex {
  kind: 'voice' | 'studio'
  people: { name: string; works: number }[]
}
export interface ApiWork {
  id: number
  title: string
  titleKana: string
  media: string
  seasonName: string
  episodesCount: number
  officialSiteUrl: string
  wikipediaUrl: string
  watchersCount: number
  source: 'annict' | 'user'
  approved: boolean
  locked: boolean
  youtubeId?: string
  imageUrl?: string
  image?: { id: string; url: string; fullUrl: string; thumbUrl?: string; width: number; height: number }
  tags: ApiTag[]
  tally: {
    registered: { sequel: number; complete: number }
    anonymous: { sequel: number; complete: number }
    supporter?: { sequel: number; complete: number }
    total: { sequel: number; complete: number }
  }
  // 以下は作品ページ（GET /api/works/:id）だけ。古いバックエンドでは無いことがある
  indexable?: boolean
  staff?: { role: string; name: string }[]
  cast?: { character: string; name: string }[]
  titleEn?: string
  broadcastStartedAt?: string
  channels?: string[]
  series?: { name: string; works: ApiRelatedWork[] }[]
  seasonWorks?: ApiRelatedWork[]
  studioWorks?: { name: string; works: ApiRelatedWork[] }
  seasonRank?: { rank: number; total: number }
  /** 紹介動画（YouTube）の情報。バックエンドが取得済みで、視聴できる動画の場合だけ */
  video?: { title: string; uploadDate: string; durationSec?: number }
  /** 続編（2期）はある？ */
  sequel?: { announced: boolean; works: ApiRelatedWork[]; notes: string[]; announcedAt?: string; checkedAt?: string }
  predictions?: { yes: number; no: number; open: boolean }
  /** 最終回の日時の目安 */
  lastBroadcastAt?: string
}
export interface ApiRelatedWork {
  id: number
  title: string
  media: string
  seasonName: string
  summary?: string
  sequel: number
  complete: number
}
export interface ApiRanking {
  kind: 'sequel' | 'complete'
  season: string
  works: ApiWork[]
  candidates: ApiWork[]
  final?: { createdAt: string; items: { id: number; title: string; sequel: number; complete: number }[] } | null
  finalAt?: string
}
/** 声優・制作会社のページ（GET /api/people） */
export interface ApiPerson {
  kind: 'voice' | 'studio'
  name: string
  /** credit: 演じたキャラクター（声優のときだけ。複数なら「、」区切り） */
  works: (ApiWork & { credit?: string })[]
  total: number
  page: number
  perPage: number
}

export interface ApiWorkList {
  works: ApiWork[]
  total: number
}
export interface ApiThread {
  id: number
  workId: number
  workTitle: string
  title: string
  postCount: number
  createdAt: string
  lastPostedAt: string
  excerpt: string
  closed: boolean
  maxPosts: number
}
export interface ApiPost {
  id: number
  no: number
  name: string
  anonId: string
  isOwner: boolean
  body: string
  deleted: boolean
  plus: number
  minus: number
  replyCount: number
  createdAt: string
}
export interface ApiPostPage {
  posts: ApiPost[]
  total: number
  page: number
  perPage: number
}

// ---- 固定ページ ----

/** 固定ページの本文を、JSなしでも読めるHTMLにして返す */
export function renderStaticPage(env: Env, request: Request, slug: StaticSlug): Promise<Response> {
  const page = STATIC_PAGES[slug]
  const origin = siteOrigin(env, request)
  const sections = page.sections
    .map(
      (s) =>
        `<h2>${escapeHtml(s.heading)}</h2>` +
        (s.paragraphs ?? []).map((p) => `<p>${escapeHtml(p)}</p>`).join('') +
        (s.list ? `<ul>${s.list.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>` : '') +
        (s.qa ?? []).map((x) => `<h3>${escapeHtml(x.q)}</h3><p>${escapeHtml(x.a)}</p>`).join('') +
        (s.links ? `<p>${s.links.map((l) => `<a href="${escapeHtml(l.to)}">${escapeHtml(l.label)}</a>`).join(' / ')}</p>` : ''),
    )
    .join('')
  const qa = page.sections.flatMap((s) => s.qa ?? [])
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: page.title, item: `${origin}/${slug}` },
    ],
  }
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumb,
      ...(qa.length
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
            },
          ]
        : []),
    ],
  }
  return renderPage(env, request, {
    title: page.title,
    description: page.description,
    canonical: `${origin}/${slug}`,
    ogType: 'article',
    jsonLd,
    bodyHtml: shellHtml(
      `<h1>${escapeHtml(page.title)}</h1>${page.updated ? `<p>最終更新：${escapeHtml(page.updated)}</p>` : ''}${sections}`,
    ),
  })
}

// Pages Functions は onRequestGet だけだと HEAD が SPA フォールバックに落ち、404 になる（リンクチェッカー等が404と判断する）。
// 各ページで `export const onRequestHead = headOf(onRequestGet)` として、GET と同じステータス・ヘッダで本文なしを返す
export function headOf(get: PagesFunction<Env>): PagesFunction<Env> {
  return async (ctx) => {
    const res = await get(ctx)
    return new Response(null, res)
  }
}
