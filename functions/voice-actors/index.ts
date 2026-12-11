// /voice-actors  声優の一覧
import type { Env } from '../../edge/lib'
import { renderPeopleIndexPage } from '../../edge/peopleIndexPage'
import { headOf } from '../../edge/lib'

export const onRequestGet: PagesFunction<Env> = (ctx) => renderPeopleIndexPage(ctx, 'voice')

export const onRequestHead = headOf(onRequestGet)
