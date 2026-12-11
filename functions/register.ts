// /register  ユーザー登録（検索エンジンに載せない）
import { renderPage, siteOrigin, type Env, headOf } from '../edge/lib'

export const onRequestGet: PagesFunction<Env> = ({ request, env }) =>
  renderPage(env, request, { title: 'ユーザー登録', canonical: `${siteOrigin(env, request)}/register`, noindex: true })

export const onRequestHead = headOf(onRequestGet)
