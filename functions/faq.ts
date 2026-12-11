import { renderStaticPage, type Env, headOf } from '../edge/lib'

export const onRequestGet: PagesFunction<Env> = ({ request, env }) => renderStaticPage(env, request, 'faq')

export const onRequestHead = headOf(onRequestGet)
