import { Alert, Box, Chip, CircularProgress, Stack, TextField, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { api, type PeopleIndex } from '../api/client'
import { Prompt } from '../components/Retro'
import { peopleIndexDescription, peopleIndexPath, peopleIndexTitle, personLinkable, personPath, voiceRankingPath, type PersonKind } from '../../edge/seo'
import { takeInitialData, usePageMeta } from '../lib/pageMeta'
import { useRetro } from '../lib/styleMode'

/** 一度に描く人数（声優は2千人以上いるので、絞り込まないときは先頭だけ出す） */
const SHOW_LIMIT = 300

/** /voice-actors・/studios 声優・制作会社の一覧（作品数の多い順）。名前で絞り込める */
export default function PeopleIndexPage({ kind }: { kind: PersonKind }) {
  const retro = useRetro()
  const [initial] = useState(() => takeInitialData<PeopleIndex>('fv-initial-people', (d) => d.kind === kind))
  const q = useQuery({ queryKey: ['peopleIndex', kind], queryFn: () => api.getPeopleIndex(kind), initialData: initial })
  const people = (q.data?.people ?? []).filter((p) => personLinkable(p.name))
  const [filter, setFilter] = useState('')
  const f = useDeferredValue(filter.trim().toLowerCase())
  const [showAll, setShowAll] = useState(false)
  const matched = f ? people.filter((p) => p.name.toLowerCase().includes(f)) : people
  const shown = f || showAll ? matched : matched.slice(0, SHOW_LIMIT)
  const title = peopleIndexTitle(kind)
  usePageMeta({ title, description: q.data ? peopleIndexDescription(kind, people.length) : undefined })

  return (
    <Stack spacing={3}>
      <Box>
        <Prompt>{`ls ${peopleIndexPath(kind).slice(1)} --sort=works`}</Prompt>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 22, md: 30 } }}>
          {title.split('｜')[0]}
        </Typography>
        {q.data && (
          <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 14 }}>
            {retro && '// '}
            {peopleIndexDescription(kind, people.length)}
          </Typography>
        )}
      </Box>
      {kind === 'voice' && (
        <Chip
          component={RouterLink}
          to={voiceRankingPath()}
          clickable
          color="secondary"
          variant="outlined"
          label="年別の出演作が多い声優ランキング"
          sx={{ alignSelf: 'flex-start' }}
        />
      )}
      <TextField
        size="small"
        label={kind === 'voice' ? '声優名で絞り込む' : '制作会社名で絞り込む'}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        sx={{ maxWidth: 360 }}
      />
      {q.isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto', my: 4 }} />}
      {q.isError && <Alert severity="error">{(q.error as Error).message}</Alert>}
      {q.data && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {shown.map((p) => (
            <Chip key={p.name} component={RouterLink} to={personPath(kind, p.name)} clickable label={`${p.name} (${p.works})`} />
          ))}
          {shown.length === 0 && <Typography color="text.secondary">見つかりませんでした</Typography>}
        </Stack>
      )}
      {!f && !showAll && matched.length > SHOW_LIMIT && (
        <Chip clickable color="secondary" onClick={() => setShowAll(true)} label={`すべて表示（${matched.length}${kind === 'voice' ? '人' : '社'}）`} sx={{ alignSelf: 'flex-start' }} />
      )}
    </Stack>
  )
}
