// /voice-actors/悠木碧  声優の出演アニメ一覧（キャストに名前のある作品）
import type { Env } from '../../edge/lib'
import { renderPersonPage } from '../../edge/personPage'
import { headOf } from '../../edge/lib'

export const onRequestGet: PagesFunction<Env> = (ctx) => renderPersonPage(ctx, 'voice')

export const onRequestHead = headOf(onRequestGet)
