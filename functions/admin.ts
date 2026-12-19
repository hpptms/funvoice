// /admin  おとりの管理ログイン画面（本物はバックエンドから配信。functions/_middleware.ts の ADMIN_PATH）。検索エンジンには載せない
import { renderPage, siteOrigin, type Env, headOf } from '../edge/lib'

export const onRequestGet: PagesFunction<Env> = ({ request, env }) =>
  renderPage(env, request, { title: '管理', canonical: `${siteOrigin(env, request)}/admin`, noindex: true })

export const onRequestHead = headOf(onRequestGet)
