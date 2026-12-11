// /login  ログイン（検索エンジンに載せない）
import { renderPage, siteOrigin, type Env, headOf } from '../edge/lib'

export const onRequestGet: PagesFunction<Env> = ({ request, env }) =>
  renderPage(env, request, { title: 'ログイン', canonical: `${siteOrigin(env, request)}/login`, noindex: true })

export const onRequestHead = headOf(onRequestGet)
