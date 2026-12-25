import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Stack, Typography, useMediaQuery } from '@mui/material'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { api, type WatchRoomSummary } from '../api/client'
import { Prompt } from '../components/Retro'
import CreateRoom from '../components/watch/CreateRoom'
import NameDialog from '../components/watch/NameDialog'
import { clearMuted } from '../components/watch/useWatchRoom'
import { RoomThumb } from '../components/watch/RoomMedia'
import WatchRoom from '../components/watch/WatchRoom'
import { useMe } from '../lib/auth'
import { usePageMeta } from '../lib/pageMeta'
import { AUTO_CLOSE_NOTE, formatPosition, getService, loadGuestName, saveGuestName } from '../lib/watchParty'

const ROOMS_KEY = ['watch-rooms']

/**
 * /anime-party アニメの同時視聴「anime-party」。入り口はトップの PartyButton（β版のため sitemap には載せず、noindex）。
 * PC専用。画面の幅では判定しない（PCでは動画の横に細いウィンドウで並べて使うため）
 */
export default function WatchPartyPage() {
  const isPc = useMediaQuery('(hover: hover) and (pointer: fine)', { noSsr: true })
  return isPc ? <WatchParty /> : <PcOnly />
}

/** スマホ・タブレットで開いた人（招待リンクを受け取った人など）への案内 */
function PcOnly() {
  usePageMeta({ title: 'anime-party（アニメの同時視聴）', noindex: true })
  const [params] = useSearchParams()
  const [copied, setCopied] = useState(false)
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: 6 }}>
      <Typography component="h1" variant="h5">
        パソコンで開いてください
      </Typography>
      <Typography sx={{ maxWidth: 480 }}>
        アニメ同時視聴β（anime-party）は、動画とチャットのウィンドウを並べて使うため、パソコン専用です。
        {params.get('room') && 'この招待リンクをパソコンに送って開くと、部屋に参加できます。'}
      </Typography>
      <Button
        variant="contained"
        onClick={() => {
          void navigator.clipboard?.writeText(location.href).then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          })
        }}
      >
        {copied ? 'コピーしました' : 'このページのリンクをコピー'}
      </Button>
      <Button component={RouterLink} to="/">
        トップへ
      </Button>
    </Stack>
  )
}

/** ?room=<ID> で部屋、?view=create で作成画面、どちらも無ければ部屋一覧 */
function WatchParty() {
  usePageMeta({ title: 'anime-party（アニメの同時視聴）', noindex: true })
  const [params, setParams] = useSearchParams()
  const roomId = params.get('room')
  const creating = !roomId && params.get('view') === 'create'
  const me = useMe()
  const queryClient = useQueryClient()
  /** 未登録の人の名前。null はまだ決まっていない（「匿名さん」を選んだ人は、部屋を出ると null に戻る） */
  const [guestName, setGuestName] = useState(loadGuestName)
  const [renaming, setRenaming] = useState(false)
  const [refused, setRefused] = useState('')

  useEffect(() => {
    // 新しいChromeの scrollTo は Promise を返すので、effect の戻り値（後片付け）にしない
    window.scrollTo(0, 0)
  }, [roomId, creating])

  // 部屋を出たら（ブラウザの「戻る」も含む）、非表示にした人を元に戻す
  useEffect(() => {
    if (!roomId) clearMuted()
  }, [roomId])

  const toLobby = () => {
    setGuestName(loadGuestName())
    setRefused('')
    setParams({})
    void queryClient.invalidateQueries({ queryKey: ROOMS_KEY })
  }
  const onNameRefused = useCallback((reason: string) => {
    saveGuestName(null)
    setGuestName(null)
    setRefused(reason)
  }, [])

  // ログイン中は、ブラウザに覚えた名前があってもユーザー名を使う
  const name = me ? me.name : guestName
  const needsName = (!!roomId || creating) && me === null && guestName === null

  return (
    <Stack spacing={2}>
      <Alert severity="warning">
        β版です。動作が不安定なことや、予告なく内容が変わることがあります。
        <br />
        ※めちゃくちゃ原始的な方法で一緒に見れます！
      </Alert>
      {(roomId || creating) && me === undefined ? (
        <CircularProgress sx={{ alignSelf: 'center' }} />
      ) : roomId && name !== null ? (
        <WatchRoom key={roomId} roomId={roomId} name={name} guest={!me} onRename={() => setRenaming(true)} onLeave={toLobby} onNameRefused={onNameRefused} />
      ) : creating && name !== null ? (
        <CreateRoom onCreated={(id) => setParams({ room: id }, { replace: true })} onBack={toLobby} />
      ) : (
        <Lobby onCreate={() => setParams({ view: 'create' })} onEnter={(id) => setParams({ room: id })} />
      )}
      {(needsName || renaming) && (
        <NameDialog
          initialStep={renaming || refused ? 'name' : 'register'}
          initialName={renaming ? (loadGuestName() ?? '') : ''}
          notice={refused}
          onClose={() => (renaming ? setRenaming(false) : toLobby())}
          onDone={(n) => {
            setGuestName(n)
            setRefused('')
            setRenaming(false)
          }}
        />
      )}
    </Stack>
  )
}

const phaseLabel = (r: WatchRoomSummary) =>
  ({ waiting: '開始待ち', playing: `再生中 ${formatPosition(r.position)}`, paused: `一時停止中 ${formatPosition(r.position)}`, ended: '視聴終了' })[r.phase]

function Lobby({ onCreate, onEnter }: { onCreate: () => void; onEnter: (id: string) => void }) {
  // 見ている間だけ取り直す（裏のタブでは止まる）
  const q = useQuery({ queryKey: ROOMS_KEY, queryFn: api.watch.rooms, staleTime: 0, refetchInterval: 15_000 })
  const rooms = q.data?.rooms ?? []
  const maxRooms = q.data?.maxRooms ?? 10
  const maxMembers = q.data?.maxMembers ?? 30
  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-end' }}>
        <Box sx={{ flex: 1, minWidth: 280 }}>
          <Prompt>ls ./rooms</Prompt>
          <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 24, md: 30 } }}>
            anime-party
            <Box component="span" sx={{ fontSize: '0.6em', ml: 1.5 }}>
              みんなで同時視聴
            </Box>
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 14 }}>
            契約している配信サービスで同じアニメを同時に再生し、チャットで感想を話せます。
          </Typography>
        </Box>
        <Button variant="contained" size="large" disabled={!q.data || rooms.length >= maxRooms} onClick={onCreate}>
          {rooms.length >= maxRooms ? '部屋がいっぱいです' : '部屋を作る'}
        </Button>
      </Box>
      <Alert severity="info">{AUTO_CLOSE_NOTE}</Alert>
      {q.isLoading && <CircularProgress sx={{ alignSelf: 'center' }} />}
      {q.isError && <Alert severity="error">{(q.error as Error).message}</Alert>}
      {q.data && (
        <Typography component="h2" sx={{ fontWeight: 700 }}>
          開いている部屋 {rooms.length} / {maxRooms}
        </Typography>
      )}
      {q.data && rooms.length === 0 && <Typography color="text.secondary">いま開いている部屋はありません。最初の部屋を作ってみませんか？</Typography>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
        {rooms.map((r) => {
          const service = getService(r.service)
          const full = r.members >= maxMembers
          return (
            <Card key={r.id}>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: '100%' }}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Chip size="small" label={service.name} sx={{ bgcolor: service.color, color: '#fff', fontWeight: 700 }} />
                  <Chip size="small" label={phaseLabel(r)} />
                </Stack>
                <Box sx={{ display: 'flex', gap: 1.5, flex: 1 }}>
                  <RoomThumb workId={r.workId} />
                  <Typography component="h3" sx={{ fontWeight: 700, fontSize: 17, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {r.title} 第{r.episode}話
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="body2">
                    {r.members} / {maxMembers}人
                  </Typography>
                  <Button variant="outlined" disabled={full} onClick={() => onEnter(r.id)}>
                    {full ? '満員' : '参加する'}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          )
        })}
      </Box>
    </>
  )
}
