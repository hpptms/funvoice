// タグ別のアニメ一覧ページ（/season/2026-autumn・/tags/123）の共通処理
import { escapeHtml, firstCardImage, renderPage, shellHtml, siteOrigin, type ApiTag, type ApiWorkList, type Env } from './lib'
import { apiGet, type CacheContext } from './cache'
import { TAG_MIN_WORKS, isSeasonName, rankingPath, rankingTitle, tagPageDescription, tagPageHeading, tagPageTitle, tagPath, tagSummarySegments, type TagSummary } from './seo'

/** 放送時期のURL名（2026-autumn）から放送時期タグを探す。バックエンドに繋がらないときは null（404 と区別する） */
export async function findSeasonTag(ctx: CacheContext, label: string): Promise<ApiTag | undefined | null> {
  const { data } = await apiGet<{ tags: ApiTag[] }>(ctx, '/api/tags?kind=season')
  if (!data) return null
  return data.tags.find((t) => t.kind === 'season' && t.name === label)
}

/** バックエンド停止中など。SPAはそのまま返し、検索エンジンには一時的なエラーと伝える（404 や空の一覧で索引から外されないように） */
export async function unavailablePage(env: Env, request: Request, canonical: string): Promise<Response> {
  const res = await renderPage(env, request, { canonical, noindex: true, status: 503 })
  res.headers.set('Retry-After', '600')
  return res
}

export async function renderTagPage(ctx: CacheContext, tag: ApiTag): Promise<Response> {
  const { request, env } = ctx
  const url = new URL(request.url)
  const origin = siteOrigin(env, request)
  const path = tagPath(tag)
  // 並び替え・ページ送り・絞り込みの追加は無数に組み合わせがあるので索引させない（リンクはたどらせる）
  const extra = [...url.searchParams.keys()].length > 0

  const [list, summary] = await Promise.all([
    apiGet<ApiWorkList>(ctx, `/api/works?tag=${tag.id}`),
    apiGet<TagSummary>(ctx, `/api/tags/${tag.id}/summary`),
  ])
  // 紹介文（取れなければ省く）
  const about = summary.data ? tagSummarySegments(tag, summary.data) : []
  const aboutHtml = about.length
    ? `<h2>${escapeHtml(tagPageHeading(tag).replace(/一覧$/, ''))}について</h2>` +
      about
        .map((line) => `<p>${line.map((x) => (x.href ? `<a href="${escapeHtml(x.href)}">${escapeHtml(x.text)}</a>` : escapeHtml(x.text))).join('')}</p>`)
        .join('')
    : ''
  if (!list.data) return unavailablePage(env, request, `${origin}${path}`)
  const works = list.data?.works ?? []
  const title = tagPageTitle(tag, list.data?.total)
  const description = tagPageDescription(tag, list.data?.total)

  // 放送時期のページから、その時期のランキングへ
  const season = path.startsWith('/season/') ? path.slice('/season/'.length) : ''
  const rankingLinks = isSeasonName(season)
    ? `<p><a href="${rankingPath('sequel', season)}">${escapeHtml(rankingTitle('sequel', season))}</a> / ` +
      `<a href="${rankingPath('complete', season)}">${escapeHtml(rankingTitle('complete', season))}</a></p>`
    : ''
  const items = works
    .map((w) => `<li><a href="/works/${w.id}">${escapeHtml(w.title)}</a>（続編希望 ${w.tally.total.sequel} / キレイに終わった ${w.tally.total.complete}）</li>`)
    .join('')

  const pageUrl = `${origin}${path}`
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'FunVoice', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'タグ', item: `${origin}/tags` },
          { '@type': 'ListItem', position: 3, name: tag.name, item: pageUrl },
        ],
      },
      // このページに並ぶ作品（1ページ目）
      ...(works.length
        ? [
            {
              '@type': 'ItemList',
              name: tagPageHeading(tag),
              url: pageUrl,
              numberOfItems: list.data.total,
              itemListElement: works.map((w, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${origin}/works/${w.id}`,
                name: w.title,
              })),
            },
          ]
        : []),
    ],
  }
  // 作品が少ないページは中身が薄いので検索エンジンに載せない（sitemap にも入れない。sitemap.xml.ts）
  const thin = list.data.total < TAG_MIN_WORKS

  return renderPage(env, request, {
    title,
    description,
    canonical: pageUrl,
    noindex: extra || thin,
    jsonLd,
    bodyHtml: shellHtml(`<h1>${escapeHtml(tagPageHeading(tag))}</h1><p>${escapeHtml(description)}</p>${rankingLinks}<ul>${items}</ul>${aboutHtml}`),
    // 画面（WorksPage）が同じ一覧をもう一度取りに行かないよう、初期データとして埋め込む
    initialData: list.data && !extra ? { id: 'fv-initial-works', data: { tag: tag.id, list: list.data } } : undefined,
    preloadImage: list.data && !extra ? firstCardImage(list.data.works) : undefined,
  })
}

export function notFoundTag(env: Env, request: Request, canonical: string): Promise<Response> {
  return renderPage(env, request, { title: 'タグが見つかりません', canonical, noindex: true, status: 404 })
}
