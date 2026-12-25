import { Alert, Box, Button, ButtonBase, Checkbox, Chip, CircularProgress, FormControlLabel, Link, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { api, type Work } from '../../api/client'
import { NO_MEDIA_THUMB } from '../../lib/media'
import { useRetro } from '../../lib/styleMode'
import { AUTO_CLOSE_NOTE, WATCH_SERVICES, foldTitle, getService, googleSearchUrl, parseWatchUrl, type ServiceId } from '../../lib/watchParty'
import { Window } from '../Retro'
import { saveHostToken } from './useWatchRoom'

const thumbOf = (w: Work) => w.image?.thumbUrl ?? (w.youtubeId ? `https://i.ytimg.com/vi/${encodeURIComponent(w.youtubeId)}/mqdefault.jpg` : NO_MEDIA_THUMB)

/** 作品ページの「放送・配信した局」のうち、そのサービスの名前 */
const CHANNEL: Record<ServiceId, RegExp> = { unext: /u-?next/i, hulu: /hulu/i, prime: /amazon|prime/i }

/**
 * 部屋を作る画面。サービス → リンク → アニメ → 話数 の順に選ぶ。
 * リンクから作品名を読み取れるサービス（Prime Video）では、アニメを自動で選ぶ。
 * 読み取れないときは、本人にリンクを開いて確かめてもらう（サーバーでも同じ確認をする: watchlink.go）
 */
export default function CreateRoom({ onCreated, onBack }: { onCreated: (roomId: string) => void; onBack: () => void }) {
  const retro = useRetro()
  const [serviceId, setServiceId] = useState<ServiceId | null>(null)
  /** 自分で選んだアニメ */
  const [picked, setPicked] = useState<Work | null>(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [episode, setEpisode] = useState('1')
  const [link, setLink] = useState('')
  /** 「リンクを開いて確認」で開いたリンク */
  const [opened, setOpened] = useState('')
  /** 確認のチェックを入れた、リンクとアニメの組 */
  const [checked, setChecked] = useState('')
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
  const url = service ? parseWatchUrl(service, link) : null
  const found = useQuery({
    queryKey: ['watch-link', serviceId, url],
    queryFn: () => api.watch.link({ service: serviceId!, url: url! }),
    // 入力の途中では問い合わせない（作品のIDは10文字以上）
    enabled: !!service?.readable && !!url && /\/[A-Za-z0-9.-]{10,}$/.test(url),
    staleTime: 10 * 60_000,
    retry: false,
  })
  const page = service?.readable && url ? found.data : undefined
  // リンクから読み取れた作品名を、アニメを探す欄に入れる（読み取れたリンクが変わったときに1回だけ）
  const [filledFor, setFilledFor] = useState('')
  if (page?.status === 'ok' && url && filledFor !== url) {
    setFilledFor(url)
    setPicked(null)
    setText(page.query)
    setQ(page.query)
  }
  // 登録したばかりで承認前の作品では、部屋を作れない
  const list = (works.data?.works ?? []).filter((w) => w.approved).slice(0, 8)
  const auto = page?.status === 'ok' && !works.isPlaceholderData ? list.find((w) => foldTitle(w.title) === foldTitle(page.title)) : undefined
  const work = picked ?? auto ?? null
  const detail = useQuery({ queryKey: ['watch-work', work?.id], queryFn: () => api.getWork(work!.id), enabled: !!work, staleTime: 10 * 60_000 })
  const recorded = !!serviceId && !!work && !!detail.data?.channels?.some((c) => CHANNEL[serviceId].test(c))
  const verified = page?.status === 'ok'
  const pair = `${url} ${work?.id}`
  const confirmed = checked === pair
  const ep = /^\d{1,4}$/.test(episode) ? Number(episode) : 0
  const canCreate = !!service && !!work && !!url && ep > 0 && page?.status !== 'missing' && !found.isFetching && (verified || confirmed)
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
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
          {WATCH_SERVICES.map((s) => (
            <ButtonBase key={s.id} aria-pressed={serviceId === s.id} onClick={() => {
                setServiceId(s.id)
                setLink('')
              }} sx={{ ...optionSx(serviceId === s.id), display: 'block' }}>
              <Box sx={{ bgcolor: s.color, color: '#fff', py: 2.5, fontSize: 22, fontWeight: 700 }}>{s.name}</Box>
              <Box sx={{ py: 1, fontSize: 13 }}>{serviceId === s.id ? '✓ 選択中' : '参加者も契約が必要'}</Box>
            </ButtonBase>
          ))}
        </Box>
      </Window>

      <Window title="2. 見る話のリンクを貼る" file="link.txt">
        <Stack spacing={1.5}>
          <TextField
            label={service ? `${service.name} の再生ページのリンク` : '先に配信サービスを選んでください'}
            size="small"
            fullWidth
            disabled={!service}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={service?.hint}
            error={!!link && (!url || page?.status === 'missing')}
            helperText={
              link && !url
                ? `${service?.name} の作品・再生ページのリンクだけ使えます（例：${service?.hint}）`
                : found.isFetching
                  ? 'リンク先の作品名を調べています…'
                  : page?.status === 'missing'
                    ? 'リンク先のページが見つかりません。リンクを確認してください'
                    : page?.status === 'ok'
                      ? `✓ リンク先の作品：${page.title}`
                      : url
                        ? '✓ 公式サイトのリンクです'
                        : '見る話のページを開いて、アドレスバーのURLを貼り付けてください'
            }
          />
          {service && !url && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <TextField size="small" label="リンクが分からないとき：作品名" value={text} onChange={(e) => setText(e.target.value)} sx={{ flex: 1, maxWidth: 420 }} />
              <Button
                variant="outlined"
                disabled={!text.trim()}
                onClick={() => window.open(googleSearchUrl(service, text.trim()), '_blank', 'noopener,noreferrer')}
                sx={{ height: 40 }}
              >
                Googleで {service.name} のページを探す
              </Button>
            </Stack>
          )}
        </Stack>
      </Window>

      <Window title="3. アニメを選ぶ" file="anime.sel">
        <TextField
          fullWidth
          size="small"
          label="作品名で探す"
          value={text}
          onChange={(e) => setText(e.target.value)}
          sx={{ mb: 2 }}
        />
        {work && (
          <Box sx={{ mb: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ fontWeight: 700 }}>
              選択中：{work.title}
              {!picked && '（リンクから自動で選びました）'}
            </Typography>
            {recorded && <Chip size="small" color="success" variant="outlined" label={`${service?.name} で配信の記録あり`} />}
          </Box>
        )}
        {works.isLoading && <CircularProgress sx={{ display: 'block', mx: 'auto' }} />}
        {works.isError && <Alert severity="error">{(works.error as Error).message}</Alert>}
        {works.data && list.length === 0 && (
          <Typography color="text.secondary">見つかりませんでした。このサイトに載っていないアニメでは、部屋を作れません。</Typography>
        )}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
          {list.map((w) => (
            <ButtonBase
              key={w.id}
              aria-pressed={work?.id === w.id}
              onClick={() => setPicked(w)}
              sx={{ ...optionSx(work?.id === w.id), display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left' }}
            >
              <Box component="img" src={thumbOf(w)} alt="" loading="lazy" sx={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }} />
              <Box sx={{ p: 1, fontSize: 13, lineHeight: 1.45, overflowWrap: 'anywhere' }}>{w.title}</Box>
            </ButtonBase>
          ))}
        </Box>
      </Window>

      <Window title="4. 話数と確認" file="room.cfg">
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
          {url && work && !verified && !found.isFetching && page?.status !== 'missing' && (
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 14 }}>リンクの確認</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                リンク先の作品名を自動で確かめられないため、開いて見比べてください。
              </Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  window.open(url, '_blank', 'noopener,noreferrer')
                  setOpened(url)
                }}
              >
                リンクを開いて確認
              </Button>
              <FormControlLabel
                sx={{ display: 'flex', mt: 0.5 }}
                control={<Checkbox checked={confirmed} disabled={opened !== url} onChange={(e) => setChecked(e.target.checked ? pair : '')} />}
                label={`「${work.title}」のページで合っています`}
              />
            </Box>
          )}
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
          create.mutate({ service: service.id, workId: work.id, episode: ep, url, skipOp: op === 'skip', confirmed })
        }
      >
        この内容で部屋を作る
      </Button>
    </Stack>
  )
}
