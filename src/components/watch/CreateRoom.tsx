import { Alert, Box, Button, ButtonBase, CircularProgress, FormControlLabel, Link, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { api, type Work } from '../../api/client'
import { NO_MEDIA_THUMB } from '../../lib/media'
import { useRetro } from '../../lib/styleMode'
import { AUTO_CLOSE_NOTE, WATCH_SERVICES, getService, parseWatchUrl, type ServiceId } from '../../lib/watchParty'
import { Window } from '../Retro'
import { saveHostToken } from './useWatchRoom'

const thumbOf = (w: Work) => w.image?.thumbUrl ?? (w.youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(w.youtubeId)}/mqdefault.jpg` : NO_MEDIA_THUMB)

/** 部屋を作る画面。サービス → アニメ → 話数とリンク の順に選ぶ */
export default function CreateRoom({ onCreated, onBack }: { onCreated: (roomId: string) => void; onBack: () => void }) {
  const retro = useRetro()
  const [serviceId, setServiceId] = useState<ServiceId | null>(null)
  const [work, setWork] = useState<Work | null>(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [episode, setEpisode] = useState('1')
  const [link, setLink] = useState('')
  const [op, setOp] = useState<'play' | 'skip'>('play')

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const works = useQuery({
    queryKey: ['watch-works', q],
    queryFn: () => api.listWorks({ q: q || undefined, sort: 'popular', perPage: 8 }),
    placeholderData: keepPreviousData,
  })

  const service = serviceId && getService(serviceId)
  const url = service && parseWatchUrl(service, link)
  const ep = /^\d{1,4}$/.test(episode) ? Number(episode) : 0
  const canCreate = !!service && !!work && !!url && ep > 0
  const create = useMutation({
    mutationFn: api.watch.create,
    onSuccess: ({ id, hostToken }) => {
      saveHostToken(id, hostToken)
      onCreated(id)
    },
  })

  /** 選択肢の枠。選んでいるものは色と「選択中」の文字で示す */
  const optionSx = (selected: boolean) => ({
    border: retro ? 2 : 1,
    borderColor: selected ? 'primary.main' : 'divider',
    outline: selected ? '2px solid' : 'none',
    outlineColor: (t: import('@mui/material').Theme) => t.vars!.palette.primary.main,
    borderRadius: retro ? 0 : 2,
    bgcolor: selected ? 'action.selected' : 'background.paper',
    overflow: 'hidden',
    '&:hover': { borderColor: 'primary.main' },
    '&:focus-visible': { outline: '3px solid', outlineColor: 'secondary.main' },
  })

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 24, md: 30 }, flex: 1 }}>
          部屋を作る
        </Typography>
        <Button onClick={onBack}>部屋一覧へ戻る</Button>
      </Box>

      <Window title="1. 配信サービスを選ぶ" file="service.sel">
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}>
          {WATCH_SERVICES.filter((s) => !s.suspended).map((s) => (
            <ButtonBase key={s.id} aria-pressed={serviceId === s.id} onClick={() => setServiceId(s.id)} sx={{ ...optionSx(serviceId === s.id), display: 'block' }}>
              <Box sx={{ bgcolor: s.color, color: '#fff', py: 2.5, fontSize: 22, fontWeight: 700 }}>{s.name}</Box>
              <Box sx={{ py: 1, fontSize: 13 }}>{serviceId === s.id ? '✓ 選択中' : '参加者も契約が必要'}</Box>
            </ButtonBase>
          ))}
        </Box>
      </Window>

      <Window title="2. アニメを選ぶ" file="anime.sel">
        <TextField
          fullWidth
          size="small"
          label="作品名で探す"
          value={text}
          onChange={(e) => setText(e.target.value)}
          sx={{ mb: 2 }}
        />
        {work && (
          <Typography sx={{ mb: 1.5, fontWeight: 700 }}>
            選択中：{work.title}
          </Typography>
        )}
        {works.isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto' }} />}
        {works.isError && <Alert severity="error">{(works.error as Error).message}</Alert>}
        {works.data?.works.length === 0 && <Typography color="text.secondary">見つかりませんでした。</Typography>}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
          {works.data?.works.slice(0, 8).map((w) => (
            <ButtonBase
              key={w.id}
              aria-pressed={work?.id === w.id}
              onClick={() => setWork(w)}
              sx={{ ...optionSx(work?.id === w.id), display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left' }}
            >
              <Box component="img" src={thumbOf(w)} alt="" loading="lazy" sx={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }} />
              <Box sx={{ p: 1, fontSize: 13, lineHeight: 1.45, overflowWrap: 'anywhere' }}>{w.title}</Box>
            </ButtonBase>
          ))}
        </Box>
      </Window>

      <Window title="3. 話数とリンク" file="room.cfg">
        <Stack spacing={2}>
          <TextField
            label="話数"
            size="small"
            value={episode}
            onChange={(e) => setEpisode(e.target.value.normalize('NFKC'))}
            error={ep < 1}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            sx={{ width: 120 }}
          />
          <TextField
            label={service ? `${service.name} の再生ページのリンク` : '先に配信サービスを選んでください'}
            size="small"
            fullWidth
            disabled={!service}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={service?.hint}
            error={!!link && !url}
            helperText={
              link && !url
                ? `${service?.name} の公式ページのリンクだけ使えます（例：${service?.hint}）`
                : url
                  ? '✓ 公式ページのリンクです'
                  : '見る話の再生ページを開いて、アドレスバーのURLを貼り付けてください'
            }
          />
          <Box>
            <Typography id="op-label" sx={{ fontWeight: 700, fontSize: 14 }}>
              オープニング
            </Typography>
            <RadioGroup row aria-labelledby="op-label" value={op} onChange={(e) => setOp(e.target.value as 'play' | 'skip')}>
              <FormControlLabel value="play" control={<Radio />} label="流す（おすすめ）" />
              <FormControlLabel value="skip" control={<Radio />} label="全員で一緒に飛ばす" />
            </RadioGroup>
          </Box>
        </Stack>
      </Window>

      <Alert severity="info">
        {AUTO_CLOSE_NOTE}
        <br />
        部屋を作ると、
        <Link component={RouterLink} to="/terms" target="_blank">
          利用規約
        </Link>
        と
        <Link component={RouterLink} to="/guidelines" target="_blank">
          投稿ガイドライン
        </Link>
        に同意したものとみなします。
      </Alert>
      {create.isError && <Alert severity="error">{(create.error as Error).message}</Alert>}
      <Button
        variant="contained"
        size="large"
        disabled={!canCreate || create.isPending || create.isSuccess}
        sx={{ alignSelf: 'center', px: 6 }}
        onClick={() =>
          canCreate &&
          create.mutate({ service: service.id, workId: work.id, episode: ep, url, skipOp: op === 'skip' })
        }
      >
        この内容で部屋を作る
      </Button>
    </Stack>
  )
}
