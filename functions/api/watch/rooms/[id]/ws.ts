// /api/watch/rooms/:id/ws  同時視聴の部屋の WebSocket をバックエンドへ中継する。
// 普通のAPI（functions/api/[[path]].ts）はキャッシュを通すので使わず、接続をそのまま渡す。
// 自サイトからの接続かどうか（Origin）はバックエンドが確認する。
import { backendHeaders, type Env } from '../../../../../edge/lib'

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Upgrade Required', { status: 426 })
  const url = new URL(request.url)
  try {
    return await fetch(new URL(url.pathname, env.API_ORIGIN), { headers: backendHeaders(env, request, request.headers) })
  } catch {
    return new Response('Service Unavailable', { status: 503 })
  }
}
