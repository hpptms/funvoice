// /sitemap.xml  検索エンジンに載せるページの一覧。
// 作品はバックエンドが「載せる作品」（票・コメントのある作品、今期・前期の作品、人気作品）だけを返す
import { escapeHtml, siteOrigin, workImageUrl, type ApiTag, type Env, headOf } from '../edge/lib'
import { apiGet } from '../edge/cache'
import { LOUNGE_MIN_THREADS, POPULAR_MIN_WORKS, POPULAR_PATH, RANKING_MIN_WORKS, SEQUELS_MIN_ITEMS, voiceRankingPath, TAG_MIN_WORKS, personLinkable, personPath, rankingPath, tagPath, type PersonKind, type RankingKind } from '../edge/seo'

interface SitemapData {
  /** 作品の紹介動画・画像（画像の情報として sitemap に載せ、画像検索に出やすくする） */
  works: { id: number; updatedAt: string; youtubeId?: string; image?: { fullUrl: string } }[]
  threads?: { id: number; updatedAt: string }[]
  /** ランキングの候補と、それぞれのランキングに入る作品の数（season "" = 全期間） */
  rankings?: { season: string; sequel: number; complete: number }[]
  /** 今週最終回の作品があるか・続編決定の記録の数（中身のあるときだけ載せる） */
  finales?: number
  sequels?: number
  /** 雑談掲示板の、返信のあるトピックの数（少ないうちは /lounge が noindex なので載せない） */
  lounge?: number
  /** 年別の声優ランキングのある年 */
  voiceRankingYears?: { year: number }[]
  /** 直近に閲覧のあった作品の数（少ないうちは /ranking/popular が noindex なので載せない） */
  popular?: number
  /** 声優・制作会社のページ（作品が一定数以上のものだけ） */
  people?: { kind: PersonKind; name: string; works: number }[]
}

export const onRequestGet: PagesFunction<Env> = async (ctx) => {
  const { request, env } = ctx
  const origin = siteOrigin(env, request)
  const [works, tags] = await Promise.all([apiGet<SitemapData>(ctx, '/api/sitemap'), apiGet<{ tags: ApiTag[] }>(ctx, '/api/tags')])
  if (!works.data) return new Response('Service Unavailable', { status: 503, headers: { 'Retry-After': '600' } })

  const url = (loc: string, lastmod?: string, image?: string) =>
    `<url><loc>${escapeHtml(loc)}</loc>${lastmod ? `<lastmod>${escapeHtml(lastmod)}</lastmod>` : ''}` +
    `${image ? `<image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>` : ''}</url>`
  const rankings = (works.data.rankings ?? []).flatMap((r) =>
    (['sequel', 'complete'] as RankingKind[])
      .filter((kind) => r[kind] >= RANKING_MIN_WORKS)
      .map((kind) => url(`${origin}${rankingPath(kind, r.season || undefined)}`)),
  )
  const urls = [
    url(`${origin}/`),
    url(`${origin}/tags`),
    url(`${origin}/voice-actors`),
    url(`${origin}/studios`),
    ...((works.data.lounge ?? 0) >= LOUNGE_MIN_THREADS ? [url(`${origin}/lounge`)] : []),
    ...['about', 'help', 'faq', 'terms', 'privacy', 'copyright', 'tokushoho', 'supporter', 'guidelines', 'news', 'contact'].map((p) => url(`${origin}/${p}`)),
    ...rankings,
    ...(works.data.voiceRankingYears ?? []).map((y) => url(`${origin}${voiceRankingPath(y.year)}`)),
    ...((works.data.popular ?? 0) >= POPULAR_MIN_WORKS ? [url(`${origin}${POPULAR_PATH}`)] : []),
    ...((works.data.finales ?? 0) > 0 ? [url(`${origin}/finales`)] : []),
    ...((works.data.sequels ?? 0) >= SEQUELS_MIN_ITEMS ? [url(`${origin}/sequels`)] : []),
    // 作品が少ないタグ・放送時期のページは noindex なので載せない（edge/tagPage.ts）
    ...(tags.data?.tags ?? []).filter((t) => (t.workCount ?? 0) >= TAG_MIN_WORKS).map((t) => url(`${origin}${tagPath(t)}`)),
    ...(works.data.people ?? [])
      .filter((p) => p.works >= TAG_MIN_WORKS && personLinkable(p.name))
      .map((p) => url(`${origin}${personPath(p.kind, p.name)}`)),
    ...works.data.works.map((w) => url(`${origin}/works/${w.id}`, w.updatedAt, workImageUrl(w))),
    ...(works.data.threads ?? []).map((t) => url(`${origin}/threads/${t.id}`, t.updatedAt)),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join('')}</urlset>\n`
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}

export const onRequestHead = headOf(onRequestGet)
