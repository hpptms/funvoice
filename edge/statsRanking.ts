// 書き込みがなくても成り立つランキングのページ（検索エンジン向けのHTML）
// - /ranking/voice-actors/2026  年別の出演作が多い声優ランキング
// - /ranking/popular            今よく見られているアニメ（作品ページの閲覧数）
import { apiGet, type CacheContext } from './cache'
import { escapeHtml, renderPage, shellHtml, siteOrigin, type ApiWork } from './lib'
import { unavailablePage } from './tagPage'
import {
  POPULAR_MIN_WORKS,
  POPULAR_PATH,
  POPULAR_TITLE,
  VOICE_RANKING_MIN_PEOPLE,
  mediaLabel,
  personLinkable,
  personPath,
  popularDescription,
  rankingPath,
  rankingTitle,
  seasonLabelFromSlug,
  voiceRankingDescription,
  voiceRankingPath,
  voiceRankingTitle,
} from './seo'

export interface ApiVoiceRanking {
  year: number
  works: number
  years: { year: number; works: number }[]
  people: { rank: number; name: string; works: number; roles: { id: number; title: string; character: string }[] }[]
}

export interface ApiPopularRanking {
  days: number
  works: ApiWork[]
}

/** ランキングの種類の一覧（画面の RankingTabs と同じ並び） */
export function rankingLinksHtml(): string {
  const links: [string, string][] = [
    [rankingPath('sequel'), rankingTitle('sequel')],
    [rankingPath('complete'), rankingTitle('complete')],
    [POPULAR_PATH, POPULAR_TITLE],
    [voiceRankingPath(), '出演作が多い声優ランキング（年別）'],
  ]
  return `<nav aria-label="ランキングの種類"><ul>${links.map(([to, label]) => `<li><a href="${to}">${escapeHtml(label)}</a></li>`).join('')}</ul></nav>`
}

function breadcrumb(origin: string, name: string, url: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FunVoice', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name, item: url },
    ],
  }
}

export async function renderVoiceRanking(ctx: CacheContext, year: number): Promise<Response> {
  const { request, env } = ctx
  const origin = siteOrigin(env, request)
  const canonical = `${origin}${voiceRankingPath(year)}`
  const { status, data } = await apiGet<ApiVoiceRanking>(ctx, `/api/rankings/voice-actors?year=${year}`)
  if (status === 404) {
    return renderPage(env, request, { title: 'ページが見つかりません', canonical: `${origin}${voiceRankingPath()}`, noindex: true, status: 404 })
  }
  if (!data) return unavailablePage(env, request, canonical)

  const title = voiceRankingTitle(year)
  const description = voiceRankingDescription(year, data.works, data.people[0]?.name)
  const name = (n: string) => (personLinkable(n) ? `<a href="${escapeHtml(personPath('voice', n))}">${escapeHtml(n)}</a>` : escapeHtml(n))
  const items = data.people
    .map(
      (p) =>
        `<li>${p.rank}位 ${name(p.name)} ${p.works}作品<ul>${p.roles
          .map((r) => `<li><a href="/works/${r.id}">${escapeHtml(r.title)}</a>${r.character ? `（${escapeHtml(r.character)}役）` : ''}</li>`)
          .join('')}</ul></li>`,
    )
    .join('')
  const years = data.years.map((y) => `<li><a href="${voiceRankingPath(y.year)}">${y.year}年</a></li>`).join('')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: title,
        description,
        url: canonical,
        numberOfItems: data.people.length,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: data.people.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.name,
          ...(personLinkable(p.name) ? { url: `${origin}${personPath('voice', p.name)}` } : {}),
        })),
      },
      breadcrumb(origin, title, canonical),
    ],
  }
  return renderPage(env, request, {
    title,
    description,
    canonical,
    noindex: data.people.length < VOICE_RANKING_MIN_PEOPLE || new URL(request.url).search.length > 1,
    jsonLd,
    bodyHtml: shellHtml(
      rankingLinksHtml() +
        `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p>` +
        `<ol style="list-style:none;padding:0">${items}</ol>` +
        `<h2>ほかの年の声優ランキング</h2><ul>${years}</ul>` +
        '<p><a href="/voice-actors">声優の一覧</a></p>',
    ),
    initialData: { id: 'fv-initial-voice-ranking', data },
  })
}

export async function renderPopularRanking(ctx: CacheContext): Promise<Response> {
  const { request, env } = ctx
  const origin = siteOrigin(env, request)
  const canonical = `${origin}${POPULAR_PATH}`
  const { data } = await apiGet<ApiPopularRanking>(ctx, '/api/rankings/popular')
  if (!data) return unavailablePage(env, request, canonical)

  const description = popularDescription(data.days)
  const items = data.works
    .map((w, i) => {
      const season = seasonLabelFromSlug(w.seasonName)
      return `<li>${i + 1}位 <a href="/works/${w.id}">${escapeHtml(w.title)}</a>（${escapeHtml(mediaLabel(w.media))}${season ? `・${escapeHtml(season)}` : ''}）</li>`
    })
    .join('')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: POPULAR_TITLE,
        description,
        url: canonical,
        numberOfItems: data.works.length,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: data.works.map((w, i) => ({ '@type': 'ListItem', position: i + 1, name: w.title, url: `${origin}/works/${w.id}` })),
      },
      breadcrumb(origin, POPULAR_TITLE, canonical),
    ],
  }
  return renderPage(env, request, {
    title: POPULAR_TITLE,
    description,
    canonical,
    // 閲覧の集計を始めたばかりで作品が少ないうちは載せない
    noindex: data.works.length < POPULAR_MIN_WORKS || new URL(request.url).search.length > 1,
    jsonLd,
    bodyHtml: shellHtml(
      rankingLinksHtml() +
        `<h1>${escapeHtml(POPULAR_TITLE)}</h1><p>${escapeHtml(description)}</p>` +
        (items ? `<ol style="list-style:none;padding:0">${items}</ol>` : '<p>集計中です。</p>'),
    ),
    initialData: { id: 'fv-initial-popular', data },
  })
}
