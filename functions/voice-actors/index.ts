// /voice-actors  声優の一覧
import type { Env } from '../../edge/lib'
import { renderPeopleIndexPage } from '../../edge/peopleIndexPage'

export const onRequestGet: PagesFunction<Env> = (ctx) => renderPeopleIndexPage(ctx, 'voice')
