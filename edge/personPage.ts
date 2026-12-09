// 声優・制作会社のページ（/voice-actors/名前・/studios/名前）の共通処理
import { escapeHtml, firstCardImage, renderPage, shellHtml, siteOrigin, type ApiPerson } from './lib'
import { apiGet, type CacheContext } from './cache'
import {
  TAG_MIN_WORKS,
  mediaLabel,
  personLinkable,
  personPageDescription,
  personPageTitle,
  personPath,
  seasonLabelFromSlug,
  type PersonKind,
  peopleIndexPath,
  peopleIndexTitle,
} from './seo'

/** URLの2つ目の区切り（/voice-actors/<ここ>）を名前として読む。Pages Functions の params は日本語をデコードしないため自分でデコードする */
function nameFromPath(request: Request): string {
  const seg = new URL(request.url).pathname.split('/')[2] ?? ''
  try {
    return decodeURIComponent(seg).trim()
  } catch {
    return ''
  }
}

export async function renderPersonPage(ctx: CacheContext, kind: PersonKind): Promise<Response> {
  const { request, env } = ctx
  const origin = siteOrigin(env, request)
  const name = nameFromPath(request)
  const notFound = () =>
    renderPage(env, request, { title: 'ページが見つかりません', canonical: `${origin}${kind === 'voice' ? '/voice-actors' : '/studios'}`, noindex: true, status: 404 })
  if (!personLinkable(name)) return notFound()

  const path = personPath(kind, name)
  const canonical = `${origin}${path}`
  const url = new URL(request.url)
  const page = Math.max(1, Math.min(1000, Number(url.searchParams.get('page')) || 1))
  // ?page=2 など。1ページ目以外は索引させない（リンクはたどらせる）
  const extra = [...url.searchParams.keys()].length > 0

  const res = await apiGet<ApiPerson>(
    ctx,
    `/api/people?kind=${kind}&name=${encodeURIComponent(name)}${page > 1 ? `&page=${page}` : ''}`,
  )
  if (res.status === 404 || res.status === 400) return notFound()
  if (!res.data) {
    const r = await renderPage(env, request, { canonical, noindex: true, status: 503 })
    r.headers.set('Retry-After', '600')
    return r
  }
  const data = res.data
  const title = personPageTitle(kind, name, data.total)
  const description = personPageDescription(kind, name, data.total, data.works)
  const heading = title.split('｜')[0]

  const items = data.works
    .map(
      (w) =>
        `<li><a href="/works/${w.id}">${escapeHtml(w.title)}</a>` +
        `（${escapeHtml([seasonLabelFromSlug(w.seasonName), mediaLabel(w.media)].filter(Boolean).join('・'))}）` +
        (w.credit ? ` ${escapeHtml(w.credit)} 役` : '') +
        ` 続編希望 ${w.tally.total.sequel} / キレイに終わった ${w.tally.total.complete}</li>`,
    )
    .join('')
  const pages = Math.ceil(data.total / data.perPage)
  const pager =
    pages > 1
      ? `<p>${page > 1 ? `<a href="${path}${page > 2 ? `?page=${page - 1}` : ''}">前のページ</a> ` : ''}` +
        `${page} / ${pages}ページ${page < pages ? ` <a href="${path}?page=${page + 1}">次のページ</a>` : ''}</p>`
      : ''

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'FunVoice', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: peopleIndexTitle(kind).split('｜')[0], item: `${origin}${peopleIndexPath(kind)}` },
          { '@type': 'ListItem', position: 3, name: heading, item: canonical },
        ],
      },
      kind === 'voice'
        ? { '@type': 'Person', '@id': `${canonical}#person`, name, jobTitle: '声優', url: canonical }
        : { '@type': 'Organization', '@id': `${canonical}#org`, name, url: canonical },
      {
        '@type': 'ItemList',
        name: heading,
        url: canonical,
        numberOfItems: data.total,
        itemListElement: data.works.map((w, i) => ({
          '@type': 'ListItem',
          position: (page - 1) * data.perPage + i + 1,
          url: `${origin}/works/${w.id}`,
          name: w.title,
        })),
      },
    ],
  }

  return renderPage(env, request, {
    title,
    description,
    canonical,
    // 作品が少ないページは中身が薄いので載せない（sitemap にも入れない。バックエンドの personMinWorks と同じ）
    noindex: extra || data.total < TAG_MIN_WORKS,
    jsonLd,
    bodyHtml: shellHtml(`<h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p><ul>${items}</ul>${pager}`),
    initialData: { id: 'fv-initial-person', data },
    preloadImage: firstCardImage(data.works),
  })
}
