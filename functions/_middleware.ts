// 全リクエスト共通: 正規ドメイン（SITE_URL = https://funvoice.jp）以外からのアクセスを受け付けない。
// Pages は funvoice.pages.dev やデプロイごとのURL（<hash>.funvoice.pages.dev）でも同じサイトを公開してしまうため、
// - /api/* は 403（バックエンドと通信できるのは funvoice.jp だけにする）
// - ページの GET/HEAD は funvoice.jp へ 301（SEO上の重複ページも防ぐ）
// - それ以外のメソッドは 403
// ローカルの wrangler pages dev（localhost / 127.0.0.1）だけは例外として通す。
import { PAGE_MARKER, SECURITY_HEADERS, backendHeaders, type Env } from '../edge/lib'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const onRequest: PagesFunction<Env> = async ({ request, env, next }) => {
  if (!env.SITE_URL) return next()
  const site = new URL(env.SITE_URL)
  const url = new URL(request.url)
  if (url.hostname === site.hostname || LOCAL_HOSTS.has(url.hostname)) {
    const admin = await adminUI(request, env, url)
    if (admin) return admin
    return notFoundGuard(url, assetGuard(url, await next()))
  }

  const method = request.method.toUpperCase()
  if (url.pathname.startsWith('/api/') || (method !== 'GET' && method !== 'HEAD')) {
    return Response.json({ error: 'forbidden' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  }
  return Response.redirect(site.origin + url.pathname + url.search, 301)
}

// /assets/ に無いファイルを要求されると、Pages はSPAのフォールバックとして index.html を返す。
// /assets/* は _headers で1年キャッシュ（immutable）にしているため、デプロイ完了前に新しいファイル名へ
// アクセスされると、HTML が JS として Cloudflare に1年キャッシュされ、サイトが動かなくなる。
// これを防ぐため、/assets/ で HTML が返るときはキャッシュさせない 404 にする。
function assetGuard(url: URL, res: Response): Response {
  if (!url.pathname.startsWith('/assets/')) return res
  if (!isHtml(res)) return res
  return new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' } })
}

// ページはすべて Functions の renderPage で返している（目印 PAGE_MARKER が付く）。
// 目印の無い HTML は、どの Functions にも一致しなかったパス（/works/ や /foo など）への SPA フォールバックで、
// そのまま 200 で返すと canonical も noindex も無い「トップと同じ中身のページ」になり、Search Console で重複扱いになる。
// これを 404 + noindex にする（本文は index.html のままなので、画面では React の「ページが見つかりません」が出る）。
// 例外: 静的に置いた .html（Search Console の所有権確認ファイル）と、noindex 済みの埋め込みカード（/embed/）
// ※ Pages は /xxx.html を拡張子なしの /xxx へ 308 リダイレクトするので、確認ファイルは拡張子なしでも通す
function notFoundGuard(url: URL, res: Response): Response {
  if (res.headers.has(PAGE_MARKER)) {
    const r = new Response(res.body, res)
    r.headers.delete(PAGE_MARKER)
    return r
  }
  if (res.status !== 200 || !isHtml(res)) return res
  if (url.pathname.endsWith('.html') || url.pathname.startsWith('/embed/') || GOOGLE_VERIFY.test(url.pathname)) return res
  const headers = new Headers(SECURITY_HEADERS)
  headers.set('Content-Type', 'text/html; charset=utf-8')
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
  headers.set('X-Robots-Tag', 'noindex')
  return new Response(res.body, { status: 404, headers })
}

const GOOGLE_VERIFY = /^\/google[0-9a-f]{16}$/

function isHtml(res: Response): boolean {
  return (res.headers.get('Content-Type') ?? '').includes('text/html')
}

// 管理画面は公開サイト（dist/）に含めず、秘密のパス（ADMIN_PATH）へのアクセスだけをバックエンドの /admin-ui へ中継する。
// パスが一致しなければ null（通常のページとして扱われ、存在しないパスなら404になる）
async function adminUI(request: Request, env: Env, url: URL): Promise<Response | null> {
  const p = (env.ADMIN_PATH ?? '').replace(/^\/+|\/+$/g, '')
  if (!p) return null
  const base = '/' + p
  if (url.pathname !== base && !url.pathname.startsWith(base + '/')) return null

  const noStore = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
  const method = request.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: noStore })
  // ファイルは相対パス（./assets/...）で参照しているので、末尾に / を付けた URL で開く
  if (url.pathname === base) return new Response(null, { status: 302, headers: { ...noStore, Location: base + '/' } })

  let res: Response
  try {
    res = await fetch(new URL('/admin-ui' + url.pathname.slice(base.length), env.API_ORIGIN), {
      method,
      // 閲覧者のCookie等は転送しない（管理APIの認証はブラウザが /api に付けるトークンで行う）
      headers: backendHeaders(env, request),
      redirect: 'manual',
    })
  } catch {
    return new Response('サーバーに接続できません', { status: 503, headers: noStore })
  }
  const headers = new Headers(SECURITY_HEADERS)
  for (const h of ['Content-Type', 'Content-Length', 'Cache-Control', 'ETag', 'Last-Modified']) {
    const v = res.headers.get(h)
    if (v) headers.set(h, v)
  }
  headers.set('X-Robots-Tag', 'noindex, nofollow')
  // 管理画面のURLを外部サイトへ Referer で渡さない
  headers.set('Referrer-Policy', 'no-referrer')
  if (!res.ok) headers.set('Cache-Control', 'no-store')
  return new Response(method === 'HEAD' ? null : res.body, { status: res.status, headers })
}
