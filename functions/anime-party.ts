// /anime-party  同時視聴「anime-party」（まだどこからもリンクしない。検索エンジンにも載せない）
import { renderPage, siteOrigin, type Env, headOf } from '../edge/lib'

export const onRequestGet: PagesFunction<Env> = ({ request, env }) =>
  renderPage(env, request, { title: 'anime-party（アニメの同時視聴）', canonical: `${siteOrigin(env, request)}/anime-party`, noindex: true })

export const onRequestHead = headOf(onRequestGet)
