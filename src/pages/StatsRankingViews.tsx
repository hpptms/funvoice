import { Alert, Box, Chip, CircularProgress, Link, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link as RouterLink, Navigate } from 'react-router-dom'
import { api, type PopularRanking, type VoiceRanking } from '../api/client'
import { Cursor, Prompt, Window } from '../components/Retro'
import {
  POPULAR_MIN_WORKS,
  POPULAR_PATH,
  POPULAR_TITLE,
  VOICE_RANKING_MIN_PEOPLE,
  mediaLabel,
  personLinkable,
  personPath,
  popularDescription,
  rankingPath,
  seasonLabelFromSlug,
  voiceRankingDescription,
  voiceRankingPath,
  voiceRankingTitle,
} from '../../edge/seo'
import { takeInitialData, usePageMeta } from '../lib/pageMeta'
import { useRetro } from '../lib/styleMode'
import { PIXEL_FONT } from '../theme'
import NotFoundPage from './NotFoundPage'

export type RankingTabKey = 'sequel' | 'complete' | 'popular' | 'voice'

/**
 * ランキングの切り替え（ランキングの各ページの一番上に出す）。ヘッダーの「ランキング」から来た人が、
 * ほかのランキングもすぐ見つけられるようにする。続編希望⇔キレイに終わった は放送時期を引き継ぐ
 */
export function RankingTabs({ current, season }: { current: RankingTabKey; season?: string }) {
  const retro = useRetro()
  const tabs: { key: RankingTabKey; to: string; label: string }[] = [
    { key: 'sequel', to: rankingPath('sequel', season), label: '2期が見たい' },
    { key: 'complete', to: rankingPath('complete', season), label: 'キレイに終わった' },
    { key: 'popular', to: POPULAR_PATH, label: 'よく見られている' },
    { key: 'voice', to: voiceRankingPath(), label: '声優（年別）' },
  ]
  return (
    // スマホでも4つ全部が見えるように、2列×2段（PCは1行に4つ）
    <Box
      component="nav"
      aria-label="ランキングの種類"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, max-content)' },
        alignSelf: { sm: 'flex-start' },
        ...(retro
          ? { gap: 1.5, pb: 0.5 }
          : // シンプル: 角丸の枠の中で、選んでいるものだけ白く浮かせる（セグメント切り替え）
            { gap: 0.5, p: 0.5, borderRadius: 3, bgcolor: 'action.hover' }),
      }}
    >
      {tabs.map((t) => {
        const active = t.key === current
        return (
          <Box
            key={t.key}
            component={RouterLink}
            to={t.to}
            aria-current={active ? 'page' : undefined}
            sx={(theme) => ({
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 2,
              py: 1,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              fontSize: { xs: 13, sm: 14 },
              lineHeight: 1.4,
              transition: 'transform .08s, box-shadow .08s, background-color .15s, color .15s',
              '&:focus-visible': { outline: `2px solid ${theme.vars!.palette.primary.main}`, outlineOffset: 2 },
              ...(retro
                ? // レトロ: トップのランキングバナーと同じ太枠＋黒いハード影。点滅・走査線は付けず落ち着かせる。
                  // 選んでいるものは「押し込まれたボタン」（影が消えて沈む）
                  {
                    fontFamily: PIXEL_FONT,
                    border: '2px solid #141414',
                    ...(active
                      ? {
                          color: '#fff',
                          bgcolor: 'primary.main',
                          textShadow: '1px 1px 0 rgba(0,0,0,.35)',
                          transform: 'translate(3px, 3px)',
                          boxShadow: 'none',
                        }
                      : {
                          color: 'text.primary',
                          bgcolor: 'background.paper',
                          boxShadow: '3px 3px 0 #141414',
                          '&:hover': { transform: 'translate(1px, 1px)', boxShadow: '2px 2px 0 #141414', bgcolor: 'action.hover' },
                          '&:active': { transform: 'translate(3px, 3px)', boxShadow: 'none' },
                        }),
                  }
                : {
                    borderRadius: 2.5,
                    fontWeight: active ? 700 : 500,
                    color: active ? 'text.primary' : 'text.secondary',
                    bgcolor: active ? 'background.paper' : 'transparent',
                    boxShadow: active ? '0 1px 3px rgba(0,0,0,.12), 0 1px 2px rgba(0,0,0,.06)' : 'none',
                    '&:hover': active ? {} : { color: 'text.primary', bgcolor: 'action.hover' },
                  }),
            })}
          >
            {t.label}
          </Box>
        )
      })}
    </Box>
  )
}

function Heading({ prompt, title, description }: { prompt: string; title: string; description?: string }) {
  const retro = useRetro()
  return (
    <Box>
      <Prompt>{prompt}</Prompt>
      <Typography variant="h5" component="h1" sx={{ fontSize: { xs: 22, md: 28 }, lineHeight: 1.5 }}>
        {title}
        <Cursor />
      </Typography>
      {description && (
        <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 13 }}>
          {retro && '// '}
          {description}
        </Typography>
      )}
    </Box>
  )
}

function RankRow({ rank, first, children, right }: { rank: number; first: boolean; children: ReactNode; right?: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '48px minmax(0, 1fr) auto', sm: '64px minmax(0, 1fr) auto' },
        gap: { xs: 1, sm: 2 },
        alignItems: 'center',
        py: 1.5,
        borderTop: first ? 0 : 1,
        borderColor: 'divider',
      }}
    >
      <Typography sx={{ fontFamily: PIXEL_FONT, fontSize: rank <= 3 ? { xs: 22, sm: 26 } : 18, color: 'primary.main', textAlign: 'center' }}>
        {rank}
        <Box component="span" sx={{ fontSize: 13 }}>
          位
        </Box>
      </Typography>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      {right ?? <span />}
    </Box>
  )
}

function Loading({ isLoading, error }: { isLoading: boolean; error: unknown }) {
  if (isLoading)
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  if (error) return <Alert severity="error">{(error as Error).message}</Alert>
  return null
}

/** /ranking/voice-actors … ランキングのある最新の年へ */
export function VoiceRankingLatest() {
  const q = useQuery({ queryKey: ['voiceRanking', 'latest'], queryFn: () => api.getVoiceRankingLatest() })
  if (q.data) return <Navigate to={voiceRankingPath(q.data.year)} replace />
  return <Loading isLoading={q.isLoading} error={q.error} />
}

/** /ranking/voice-actors/:year 年別の出演作が多い声優ランキング */
export function VoiceRankingView({ year }: { year: number }) {
  const retro = useRetro()
  const [initial] = useState(() => takeInitialData<VoiceRanking>('fv-initial-voice-ranking', (d) => d.year === year))
  const q = useQuery({ queryKey: ['voiceRanking', year], queryFn: () => api.getVoiceRanking(year), initialData: initial, retry: false })
  const data = q.data
  const title = voiceRankingTitle(year)
  const description = voiceRankingDescription(year, data?.works, data?.people[0]?.name)
  usePageMeta({ title, description, noindex: !data || data.people.length < VOICE_RANKING_MIN_PEOPLE })

  if ((q.error as { status?: number } | null)?.status === 404) return <NotFoundPage />

  return (
    <Stack spacing={3}>
      <RankingTabs current="voice" />
      <Heading prompt={`./ranking --voice-actors --year=${year}`} title={title} description={description} />
      {data && (
        // 30年以上あるので、スマホでは横にスクロールする1行にする
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: { xs: 'nowrap', sm: 'wrap' }, overflowX: { xs: 'auto', sm: 'visible' }, pb: { xs: 0.5, sm: 0 }, '& > *': { flexShrink: 0 } }}
          component="nav"
          aria-label="年"
        >
          {data.years.map((y) => (
            <Chip
              key={y.year}
              component={RouterLink}
              to={voiceRankingPath(y.year)}
              clickable
              label={`${y.year}年`}
              variant="outlined"
              aria-current={y.year === year ? 'page' : undefined}
              sx={
                y.year === year
                  ? { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main', '&&:hover': { bgcolor: 'primary.dark' } }
                  : undefined
              }
            />
          ))}
        </Stack>
      )}
      <Loading isLoading={q.isLoading} error={q.error} />
      {data && (
        <Window file={`voice_actors_${year}.log`} title={`${year}年`}>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {data.people.map((p, i) => (
              <RankRow
                key={p.name}
                rank={p.rank}
                first={i === 0}
                right={
                  <Typography sx={{ fontFamily: PIXEL_FONT, color: 'primary.main', fontSize: { xs: 16, sm: 18 }, whiteSpace: 'nowrap' }}>
                    {p.works}作品
                  </Typography>
                }
              >
                {personLinkable(p.name) ? (
                  <Link
                    component={RouterLink}
                    to={personPath('voice', p.name)}
                    color="inherit"
                    sx={{ fontWeight: retro ? 400 : 700, fontSize: { xs: 15, sm: 16 }, wordBreak: 'break-word' }}
                  >
                    {p.name}
                  </Link>
                ) : (
                  <Typography sx={{ fontWeight: retro ? 400 : 700 }}>{p.name}</Typography>
                )}
                <Typography color="text.secondary" sx={{ fontSize: 13, mt: 0.25, wordBreak: 'break-word' }}>
                  {p.roles.map((r, j) => (
                    <span key={r.id}>
                      {j > 0 && '、'}
                      <Link component={RouterLink} to={`/works/${r.id}`} color="inherit">
                        {r.title}
                      </Link>
                      {r.character && `（${r.character}）`}
                    </span>
                  ))}
                </Typography>
              </RankRow>
            ))}
          </Box>
        </Window>
      )}
      <Typography color="text.secondary" sx={{ fontSize: 12 }}>
        {retro && '// '}
        FunVoiceに登録されている作品のうち、主なキャストの情報がある作品から集計しています（同じ作品で複数の役を演じた場合も1作品）。
        放送・公開の年は作品の放送時期（シーズン）で数えています。
      </Typography>
    </Stack>
  )
}

/** /ranking/popular 今よく見られているアニメ（作品ページの閲覧数） */
export function PopularRankingView() {
  const retro = useRetro()
  const [initial] = useState(() => takeInitialData<PopularRanking>('fv-initial-popular', () => true))
  const q = useQuery({ queryKey: ['popularRanking'], queryFn: () => api.getPopularRanking(), initialData: initial })
  const data = q.data
  const description = popularDescription(data?.days ?? 7)
  usePageMeta({ title: POPULAR_TITLE, description, noindex: !data || data.works.length < POPULAR_MIN_WORKS })

  return (
    <Stack spacing={3}>
      <RankingTabs current="popular" />
      <Heading prompt="./ranking --popular" title={POPULAR_TITLE} description={description} />
      <Loading isLoading={q.isLoading} error={q.error} />
      {data && (
        <Window file="popular.log" title={`直近${data.days}日間`}>
          {data.works.length === 0 ? (
            <Typography color="text.secondary">{retro && '> '}集計中です。しばらくすると表示されます。</Typography>
          ) : (
            <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {data.works.map((w, i) => {
                const season = seasonLabelFromSlug(w.seasonName)
                return (
                  <RankRow key={w.id} rank={i + 1} first={i === 0}>
                    <Link
                      component={RouterLink}
                      to={`/works/${w.id}`}
                      color="inherit"
                      sx={{ fontWeight: retro ? 400 : 700, fontSize: { xs: 15, sm: 16 }, wordBreak: 'break-word' }}
                    >
                      {w.title}
                    </Link>
                    <Typography color="text.secondary" sx={{ fontSize: 13, mt: 0.25 }}>
                      {mediaLabel(w.media)}
                      {season && `・${season}`}
                    </Typography>
                  </RankRow>
                )
              })}
            </Box>
          )}
        </Window>
      )}
    </Stack>
  )
}

