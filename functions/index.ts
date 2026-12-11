// /  トップ（作品一覧）。
// タグ1つだけの一覧（以前の /?tag=N）は、タグ別ページ（/season/2026-autumn・/tags/N）へ 301 で転送する
import { NEWS, newsDateLabel } from '../edge/news'
import { escapeHtml, firstCardImage, renderPage, shellHtml, siteOrigin, type ApiTag, type ApiWorkList, type Env, headOf } from '../edge/lib'
import { apiGet } from '../edge/cache'
import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  TOP_HEADING,
  TOP_WORKS_PER_PAGE,
  TOP_LEAD,
  currentSeasonName,
  rankingPath,
  rankingTitle,
  seasonLabelFromSlug,
  tagPath,
} from '../edge/seo'

export const onRequestGet: PagesFunction<Env> = async (ctx) => {
  const { request, env } = ctx
  const url = new URL(request.url)
  const origin = siteOrigin(env, request)
  const tags = url.searchParams.getAll('tag')

  if (tags.length === 1 && /^[1-9]\d{0,17}$/.test(tags[0])) {
    const tag = (await apiGet<ApiTag>(ctx, `/api/tags/${tags[0]}`)).data
    if (tag) {
      const rest = new URLSearchParams(url.searchParams)
      rest.delete('tag')
      const qs = rest.toString()
      return Response.redirect(`${origin}${tagPath(tag)}${qs ? `?${qs}` : ''}`, 301)
    }
  }

  // 検索・並び替え・ページ送り・複数タグの組み合わせは無数にあるので索引させない（リンクはたどらせる）
  const noindex = url.search.length > 1
  // 画面の既定は「放送中」（今期の放送時期タグで絞ったおすすめ順）なので、同じ一覧を埋め込む。
  // 今期のタグがまだ無ければ、全期間のおすすめ順にする（画面側は埋め込みを使わずに取り直す）
  const seasonLabel = seasonLabelFromSlug(currentSeasonName())
  const seasonTag = noindex
    ? undefined
    : (await apiGet<{ tags: ApiTag[] }>(ctx, '/api/tags?kind=season')).data?.tags.find((t) => t.name === seasonLabel)
  const list = noindex
    ? undefined
    : await apiGet<ApiWorkList>(
        ctx,
        // 画面と同じく、雑談掲示板のカードの分だけ多い件数（TOP_WORKS_PER_PAGE）で取る
        seasonTag ? `/api/works?perPage=${TOP_WORKS_PER_PAGE}&tag=${seasonTag.id}` : `/api/works?perPage=${TOP_WORKS_PER_PAGE}`,
      )
  const works = list?.data?.works ?? []

  const items = works
    .map((w) => `<li><a href="/works/${w.id}">${escapeHtml(w.title)}</a>（続編希望 ${w.tally.total.sequel} / キレイに終わった ${w.tally.total.complete}）</li>`)
    .join('')
  // React の画面が出るまでの仮表示（見出しと説明文）。JSを待たずに説明文が描かれるので、スマホの LCP が早くなる。
  // 位置・文字の大きさは画面（WorksPage・レトロ表示）と同じにしてある（index.html の .fv-boot-hero）。
  // h1 は検索エンジン向けの本文（.fv-ssr）にあるので、ここは div にして見出しを重複させない
  const hero =
    `<div class="fv-boot-hero" aria-hidden="true"><div class="fv-bh-p"><span>funvoice@anime</span>:~$ ./vote --sequel-or-complete</div>` +
    `<div class="fv-bh-h">${TOP_HEADING.split(' ').map((p) => `<span>${escapeHtml(p)}</span>`).join(' ')}</div>` +
    `<div class="fv-bh-l">// ${escapeHtml(TOP_LEAD)}</div></div>`
  const body = hero + shellHtml(
    `<h1>${escapeHtml(TOP_HEADING)}</h1><p>${escapeHtml(TOP_LEAD)}</p>` +
      `<p><a href="${rankingPath('sequel')}">${rankingTitle('sequel')}</a> / <a href="${rankingPath('complete')}">${rankingTitle('complete')}</a></p>` +
      (seasonTag
        ? `<h2><a href="${tagPath(seasonTag)}">放送中のアニメ（${escapeHtml(seasonTag.name)}）</a></h2>`
        : `<h2>みんなの評価が集まっているアニメ</h2>`) +
      `<ul>${items}</ul>` +
      `<h2><a href="/news">お知らせ</a></h2><ul>${NEWS.slice(0, 3)
        .map((n) => `<li><time datetime="${escapeHtml(n.date)}">${escapeHtml(newsDateLabel(n.date))}</time> ${escapeHtml(n.title)}</li>`)
        .join('')}</ul>`,
  )

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'ファンボイス',
    description: DEFAULT_DESCRIPTION,
    inLanguage: 'ja',
    url: `${origin}/`,
    publisher: { '@type': 'Organization', name: SITE_NAME, url: `${origin}/`, sameAs: ['https://x.com/funvoice91'] },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${origin}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  // 画面（WorksPage）が同じ一覧をもう一度取りに行かないよう、初期データとして埋め込む。
  // 読み込み中の表示から一覧に切り替わるときにフッターが押し下げられる（Lighthouse の CLS）のも防げる。
  const initialData = list?.data ? { id: 'fv-initial-works', data: { tag: null, sort: seasonTag ? 'onair' : 'recommended', list: list.data } } : undefined

  return renderPage(env, request, { canonical: `${origin}/`, noindex, jsonLd, bodyHtml: body, initialData, preloadImage: initialData ? firstCardImage(works) : undefined })
}

export const onRequestHead = headOf(onRequestGet)
