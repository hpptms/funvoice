// /studios/OLM  アニメーション制作会社が手がけたアニメ一覧
import type { Env } from '../../edge/lib'
import { renderPersonPage } from '../../edge/personPage'
import { headOf } from '../../edge/lib'

export const onRequestGet: PagesFunction<Env> = (ctx) => renderPersonPage(ctx, 'studio')

export const onRequestHead = headOf(onRequestGet)
