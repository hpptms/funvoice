// 声優・制作会社の一覧ページ（/voice-actors・/studios）。各人のページへのリンクをまとめる
import { apiGet, type CacheContext } from './cache'
import { escapeHtml, renderPage, shellHtml, siteOrigin, type ApiPeopleIndex } from './lib'
import { unavailablePage } from './tagPage'
import { peopleIndexDescription, peopleIndexPath, peopleIndexTitle, personLinkable, personPath, voiceRankingPath, type PersonKind } from './seo'

export async function renderPeopleIndexPage(ctx: CacheContext, kind: PersonKind): Promise<Response> {
  const { request, env } = ctx
  const origin = siteOrigin(env, request)
  const canonical = `${origin}${peopleIndexPath(kind)}`
  const { data } = await apiGet<ApiPeopleIndex>(ctx, `/api/people/index?kind=${kind}`)
  if (!data) return unavailablePage(env, request, canonical)
  const people = data.people.filter((p) => personLinkable(p.name))
  const title = peopleIndexTitle(kind)
  const description = peopleIndexDescription(kind, people.length)
  const heading = title.split('｜')[0]
  const items = people
    .map((p) => `<li><a href="${escapeHtml(personPath(kind, p.name))}">${escapeHtml(p.name)}</a>（${p.works}作品）</li>`)
    .join('')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FunVoice', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: heading, item: canonical },
    ],
  }
  return renderPage(env, request, {
    title,
    description,
    canonical,
    noindex: [...new URL(request.url).searchParams.keys()].length > 0,
    jsonLd,
    bodyHtml: shellHtml(
      `<h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>` +
        (kind === 'voice' ? `<p><a href="${voiceRankingPath()}">年別の出演作が多い声優ランキング</a></p>` : '') +
        `<ul>${items}</ul>`,
    ),
    initialData: { id: 'fv-initial-people', data },
  })
}
