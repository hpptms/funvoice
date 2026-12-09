import { Alert, Box, CircularProgress, Link, Pagination, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError, type Person } from '../api/client'
import { Prompt } from '../components/Retro'
import WorkCard from '../components/WorkCard'
import { TAG_MIN_WORKS, peopleIndexPath, personLinkable, personPageDescription, personPageTitle, type PersonKind } from '../../edge/seo'
import { takeInitialData, usePageMeta } from '../lib/pageMeta'
import { useRetro } from '../lib/styleMode'
import NotFoundPage from './NotFoundPage'

/** /voice-actors/:name 声優の出演アニメ一覧・/studios/:name 制作会社のアニメ一覧（新しい順） */
export default function PersonPage({ kind }: { kind: PersonKind }) {
  const name = (useParams().name ?? '').trim()
  const [sp, setSp] = useSearchParams()
  const page = Math.max(1, Number(sp.get('page')) || 1)
  const retro = useRetro()
  // Pages Functions が埋め込んだ初期データ（同じ人・同じページのときだけ使う）
  const [initial] = useState(() =>
    takeInitialData<Person>('fv-initial-person', (d) => d.kind === kind && d.name === name && d.page === page),
  )
  const q = useQuery({
    queryKey: ['person', kind, name, page],
    queryFn: () => api.getPerson(kind, name, page),
    enabled: personLinkable(name),
    // 別の人・別のページへ移ったら初期データは使わない
    initialData: initial && initial.kind === kind && initial.name === name && initial.page === page ? initial : undefined,
    retry: false,
  })
  const d = q.data
  usePageMeta({
    title: personPageTitle(kind, name, d?.total),
    description: d ? personPageDescription(kind, name, d.total, d.works) : undefined,
    noindex: d ? page > 1 || d.total < TAG_MIN_WORKS : undefined,
  })

  if (!personLinkable(name) || (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 400))) return <NotFoundPage />
  const heading = personPageTitle(kind, name, d?.total).split('｜')[0]
  const pageCount = d ? Math.max(1, Math.ceil(d.total / d.perPage)) : 1

  return (
    <Stack spacing={3}>
      <Box>
        <Prompt>{kind === 'voice' ? `grep -r "${name}" ./cast` : `ls ./studios/${name}`}</Prompt>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 22, md: 30 }, lineHeight: 1.4, overflowWrap: 'anywhere' }}>
          {heading}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 14 }}>
          {retro && '// '}
          {kind === 'voice'
            ? '演じたキャラクターと、ファンの「続編希望」「キレイに終わった」の声。放送時期の新しい順に並んでいます。'
            : 'この制作会社が手がけた作品と、ファンの「続編希望」「キレイに終わった」の声。放送時期の新しい順に並んでいます。'}
        </Typography>
      </Box>

      {q.isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', my: 4 }} />}
      {q.isError && <Alert severity="error">{(q.error as Error).message}</Alert>}
      {d && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', alignItems: 'start' }}>
          {d.works.map((w, i) => (
            <Box key={w.id} sx={{ minWidth: 0 }}>
              {w.credit && (
                <Typography variant="caption" sx={{ display: 'block', mb: 0.5, fontWeight: 700, color: 'primary.main', overflowWrap: 'anywhere' }}>
                  {w.credit} 役
                </Typography>
              )}
              <WorkCard work={w} priority={i < 4} />
            </Box>
          ))}
        </Box>
      )}

      {pageCount > 1 && (
        <Pagination
          sx={{ alignSelf: 'center' }}
          count={pageCount}
          page={page}
          onChange={(_, p) => {
            setSp(p > 1 ? { page: String(p) } : {})
            window.scrollTo({ top: 0 })
          }}
        />
      )}

      <Typography variant="caption" color="text.secondary">
        {kind === 'voice' ? 'キャスト' : '制作会社'}の情報：
        <Link href="https://annict.com/" target="_blank" rel="noopener noreferrer" color="inherit">
          Annict
        </Link>
        （クレジットの名義ごとにまとめています）
        {' ／ '}
        <Link component={RouterLink} to={peopleIndexPath(kind)} color="inherit">
          {kind === 'voice' ? '声優一覧' : '制作会社一覧'}
        </Link>
      </Typography>
    </Stack>
  )
}
