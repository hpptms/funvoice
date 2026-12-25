import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRetro } from '../../lib/styleMode'
import { AUTO_CLOSE_NOTE, BUBBLE_COLORS, formatPosition, getService, parsePosition, parseWatchUrl, type ServiceId } from '../../lib/watchParty'
import { PIXEL_FONT } from '../../theme'
import SupporterBadge from '../account/SupporterBadge'
import { Window } from '../Retro'
import OpenVideoDialog from './OpenVideoDialog'
import { RoomMedia } from './RoomMedia'
import { IdleDialog, MuteDialog, NextEpisodeDialog, ReportChatDialog } from './RoomDialogs'
import { loadMuted, positionAt, saveMuted, settle, useWatchRoom, type RoomBye, type RoomMember } from './useWatchRoom'
import WatchChat, { type ChatMessage } from './WatchChat'

const CONTRACT_KEY = 'fv-watch-subscribed'
const COUNTDOWN_LABEL = {
  start: '0で再生ボタンを押してください',
  skip: '0でスキップボタンを押してください',
}

function loadSubscribed(): ServiceId[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CONTRACT_KEY) ?? '[]')
    return Array.isArray(v) ? (v as ServiceId[]) : []
  } catch {
    return []
  }
}

function saveSubscribed(v: ServiceId[]) {
  try {
    localStorage.setItem(CONTRACT_KEY, JSON.stringify(v))
  } catch {
    // 保存できない設定のブラウザでは、毎回確認する
  }
}

/** 3・2・1・0 の音をまとめて予約する（動画のウィンドウを見ていても分かるように。タブが裏でも遅れにくい） */
function scheduleBeeps(ctx: AudioContext, seconds: number): () => void {
  const nodes = [3, 2, 1, 0]
    .filter((n) => n <= seconds)
    .map((n) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const at = ctx.currentTime + seconds - n
      const length = n === 0 ? 0.5 : 0.12
      osc.frequency.value = n === 0 ? 1046 : 660
      gain.gain.setValueAtTime(0.15, at)
      gain.gain.exponentialRampToValueAtTime(0.001, at + length)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + length)
      return osc
    })
  return () => nodes.forEach((o) => o.disconnect())
}

/** 部屋の画面。時計はサーバーから届いた「00:00 だった時刻」をもとに手元で計算する */
export default function WatchRoom({
  roomId,
  name,
  guest,
  onRename,
  onLeave,
  onNameRefused,
}: {
  roomId: string
  /** 未登録の人が名乗る名前（ログイン中はサーバーがユーザー名を使う） */
  name: string
  guest: boolean
  onRename: () => void
  onLeave: () => void
  /** 覚えていた名前が使えなくなっていた（同じ名前のユーザーが登録された など） */
  onNameRefused: (reason: string) => void
}) {
  const retro = useRetro()
  const { connected, bye, you, room, state: rawState, members, messages, notice, closesAt, send, serverNow } = useWatchRoom(roomId, name)
  const [now, setNow] = useState(serverNow)
  /** 自分だけの合わせ直し。部屋の時計は変えない */
  const [resync, setResync] = useState<{ endsAt: number; target: number } | null>(null)
  const [askContract, setAskContract] = useState(false)
  const [subscribed, setSubscribed] = useState(loadSubscribed)
  const [skipTo, setSkipTo] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ text: string; action: string; command: Record<string, unknown> } | null>(null)
  const [dismissed, setDismissed] = useState<object | null>(null)
  const [reporting, setReporting] = useState<ChatMessage | null>(null)
  /** 自分の画面でだけ非表示にした人（who） */
  const [muted, setMuted] = useState(() => loadMuted(roomId))
  const [muting, setMuting] = useState<{ name: string; who: number } | null>(null)
  const [choosingNext, setChoosingNext] = useState(false)
  /** 「閉じる」を押した案内（closesAt の値）。同じ案内は出し直さない */
  const [idleSeen, setIdleSeen] = useState(0)
  const [copied, setCopied] = useState(false)
  const audioRef = useRef<AudioContext | null>(null)

  // 時計。間引かれてもズレないよう、経過を足さずに毎回いまの時刻から計算する
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), 200)
    return () => clearInterval(t)
  }, [serverNow])

  const state = rawState && settle(rawState, now)
  const countdown = state?.countdown ?? null
  // 部屋のカウントダウンが始まったら、自分だけの合わせ直しより優先する
  const ownResync = !countdown && resync && now < resync.endsAt ? resync : null
  const endsAt = countdown?.endsAt ?? ownResync?.endsAt ?? null

  useEffect(() => {
    if (endsAt === null) return
    let stop = () => {}
    try {
      audioRef.current ??= new AudioContext()
      void audioRef.current.resume()
      stop = scheduleBeeps(audioRef.current, (endsAt - serverNow()) / 1000)
    } catch {
      // 音が出せない環境では数字だけで合わせる
    }
    // 終わった直後に「0」の音を切らないよう、途中でやめたときだけ止める
    return () => {
      if (serverNow() < endsAt - 100) stop()
    }
  }, [endsAt, serverNow])
  useEffect(
    () => () => {
      void audioRef.current?.close()
      audioRef.current = null
    },
    [],
  )

  // 動画のウィンドウを見ていても気づけるよう、案内が出たら音を2回鳴らす
  useEffect(() => {
    if (!closesAt) return
    try {
      audioRef.current ??= new AudioContext()
      void audioRef.current.resume()
      scheduleBeeps(audioRef.current, 1)
    } catch {
      // 音が出せない環境では画面だけで知らせる
    }
  }, [closesAt])

  const youId = you?.id
  const chat = useMemo(
    () =>
      messages.filter((m) => m.memberId === youId || !muted.includes(m.who)).map((m): ChatMessage => ({
        id: m.id,
        memberId: m.memberId,
        name: m.system ? '' : m.name,
        body: m.body,
        color: m.color,
        who: m.who,
        premium: m.premium,
        mine: m.memberId === youId,
        at: m.at === null ? undefined : formatPosition(m.at),
      })),
    [messages, youId, muted],
  )
  const sendChat = useCallback((body: string) => send({ type: 'chat', body }), [send])

  useEffect(() => {
    if (bye?.code === 'name') onNameRefused(bye.message)
  }, [bye, onNameRefused])

  if (bye) return bye.code === 'name' ? null : <Ended bye={bye} onLeave={onLeave} />
  if (!room || !state || !you)
    return (
      <Stack spacing={2} sx={{ alignItems: 'center', py: 6 }}>
        <CircularProgress />
        <Typography>部屋に接続しています…</Typography>
        <Button onClick={onLeave}>部屋一覧へ戻る</Button>
      </Stack>
    )

  const service = getService(room.service)
  const isHost = you.host
  const position = positionAt(state, now)
  const playing = state.phase === 'playing'
  const busy = !!countdown || !connected
  const myself = members.find((m) => m.id === you.id)
  const isSubscribed = subscribed.includes(service.id)

  const openVideo = () => {
    // サーバーでも確認済みだが、開く直前にも公式のリンクかを確かめる
    const url = parseWatchUrl(service, room.url) ?? service.home
    // 動画は別ウィンドウ。右側にこの部屋を並べられる幅を残す
    const width = Math.max(640, screen.availWidth - 440)
    window.open(url, '_blank', `popup,noopener,noreferrer,left=0,top=0,width=${width},height=${screen.availHeight}`)
  }

  const onSubscribed = () => {
    const next = [...new Set([...subscribed, service.id])]
    setSubscribed(next)
    saveSubscribed(next)
    setAskContract(false)
    openVideo()
  }

  /** ズレた人・途中参加の人: 10秒先の位置で待ってもらい、部屋の時計が着いたら再生 */
  const startResync = () => {
    const target = Math.floor(positionAt(state, serverNow())) + 10
    setResync({ endsAt: state.origin + target * 1000, target })
  }

  const changeMuted = (next: number[]) => {
    setMuted(next)
    saveMuted(roomId, next)
  }

  const skipSec = skipTo === null ? null : parsePosition(skipTo)
  const left = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000))
  const status = countdown
    ? countdown.kind === 'resume'
      ? `${formatPosition(countdown.landing)} から、0で再生`
      : COUNTDOWN_LABEL[countdown.kind]
    : ownResync
      ? `動画を ${formatPosition(ownResync.target)} に合わせて一時停止し、0で再生`
      : { waiting: '開始前：動画を 00:00 で止めて待機', playing: '再生中', paused: '一時停止中：動画も止めてください', ended: '視聴終了' }[state.phase]

  return (
    <Stack spacing={2}>
      {closesAt > 0 && closesAt === idleSeen && (
        <Alert severity="warning">コメントがない場合、あと {formatPosition((closesAt - now) / 1000)} で部屋は自動で終了します。</Alert>
      )}
      {!connected && <Alert severity="warning">接続が切れました。つなぎ直しています…（時計はそのまま進みます）</Alert>}
      {notice && notice !== dismissed && (
        <Alert severity={notice.error ? 'error' : 'success'} onClose={() => setDismissed(notice)}>
          {notice.message}
        </Alert>
      )}
      {room.linkWarning && (
        <Alert severity="warning">
          「リンクが違う」という知らせが複数届いています。開いたページがこの作品か確認してください。
          {isHost && '正しいリンクには、ホストの操作の「リンクを直す」（視聴中は「次の話へ」）から替えられます。'}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 0.5 }}>
            <Chip size="small" label={service.name} sx={{ bgcolor: service.color, color: '#fff', fontWeight: 700 }} />
            <Chip size="small" label={`OPは${room.skipOp ? '飛ばす' : '流す'}・EDは流す`} />
          </Stack>
          <Typography variant="h5" component="h1" sx={{ overflowWrap: 'anywhere' }}>
            {room.title} 第{room.episode}話
          </Typography>
        </Box>
        <Button
          onClick={() => {
            void navigator.clipboard?.writeText(location.href).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            })
          }}
        >
          {copied ? 'コピーしました' : '招待リンクをコピー'}
        </Button>
        <Button onClick={onLeave}>退室する</Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' } }}>
        {/* 細いウィンドウでは一番上、広い画面では右の列に出す */}
        <Box sx={{ gridColumn: { md: 2 }, gridRow: { md: 1 }, minWidth: 0, display: 'grid', gap: 2 }}>
          <Card
            component="section"
            aria-label="部屋の時計"
            sx={{ px: 2, py: 1.25, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 1 }}
          >
            <Box
              role="timer"
              sx={{
                fontFamily: retro ? PIXEL_FONT : undefined,
                fontWeight: retro ? 400 : 700,
                fontVariantNumeric: 'tabular-nums',
                fontSize: 26,
                whiteSpace: 'nowrap',
                lineHeight: 1.2,
                color: endsAt === null ? 'text.primary' : 'primary.main',
              }}
            >
              {endsAt === null ? `第${room.episode}話 ${formatPosition(position)}` : left}
            </Box>
            <Typography
              aria-live="polite"
              sx={{
                flex: '1 1 120px',
                fontSize: 14,
                lineHeight: 1.4,
                color: endsAt === null ? 'text.secondary' : 'text.primary',
                fontWeight: endsAt === null ? 400 : 700,
              }}
            >
              {status}
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<OpenInNewIcon />} onClick={() => (isSubscribed ? openVideo() : setAskContract(true))}>
                動画を開く
              </Button>
              {state.phase === 'waiting' && (
                <Button
                  variant={myself?.ready ? 'contained' : 'outlined'}
                  color="success"
                  startIcon={myself?.ready ? <CheckCircleIcon /> : undefined}
                  disabled={!connected}
                  onClick={() => send({ type: 'ready', ready: !myself?.ready })}
                >
                  準備OK
                </Button>
              )}
              {playing && !ownResync && (
                <Button variant="outlined" disabled={!!countdown} onClick={startResync}>
                  ズレを直す
                </Button>
              )}
              {ownResync && <Button onClick={() => setResync(null)}>やめる</Button>}
              {countdown && isHost && (
                <Button disabled={!connected} onClick={() => send({ type: 'cancel' })}>
                  やめる
                </Button>
              )}
            </Stack>
            {isHost && (
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                role="group"
                aria-label="ホストの操作"
                sx={{ flexBasis: '100%', flexWrap: 'wrap', alignItems: 'center', borderTop: 1, borderColor: 'divider', pt: 1 }}
              >
                <Typography sx={{ fontSize: 13, fontWeight: 700, mr: 0.5 }}>ホストの操作</Typography>
                {state.phase === 'waiting' && (
                  <Button variant="contained" color="secondary" disabled={busy} onClick={() => send({ type: 'start' })}>
                    みんなで開始（10秒前から）
                  </Button>
                )}
                {playing && room.skipOp && (
                  <Button variant="outlined" disabled={busy} onClick={() => setSkipTo(formatPosition(position + 90))}>
                    OPを飛ばす
                  </Button>
                )}
                {playing && (
                  <Button variant="outlined" color="warning" disabled={busy} onClick={() => send({ type: 'pause' })}>
                    一時停止（緊急時のみ）
                  </Button>
                )}
                {state.phase === 'paused' && (
                  <Button variant="contained" color="secondary" disabled={busy} onClick={() => send({ type: 'resume' })}>
                    再開（10秒前から）
                  </Button>
                )}
                {(playing || state.phase === 'paused') && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      setConfirm({ text: '視聴を終わりにしますか？ 時計が止まり、部屋は15分後に閉じます。', action: '視聴を終わる', command: { type: 'end' } })
                    }
                  >
                    視聴を終わる
                  </Button>
                )}
                <Button disabled={busy} onClick={() => setChoosingNext(true)}>
                  {state.phase === 'waiting' ? 'リンクを直す' : '次の話へ'}
                </Button>
                <Button
                  disabled={!connected}
                  onClick={() => setConfirm({ text: '部屋を閉じますか？ 全員が退室になり、チャットも消えます。', action: '部屋を閉じる', command: { type: 'close' } })}
                >
                  部屋を閉じる
                </Button>
              </Stack>
            )}
          </Card>
          <WatchChat
            topSpace={isHost ? 590 : 535}
            messages={chat}
            disabled={!connected}
            onSend={sendChat}
            onReport={setReporting}
            onMute={setMuting}
          />
        </Box>

        <Stack spacing={2} sx={{ gridColumn: { md: 1 } }}>
          <RoomMedia workId={room.workId} title={room.title} watching={playing || !!countdown} />
          <Members
            members={members}
            you={you.id}
            waiting={state.phase === 'waiting'}
            muted={muted}
            onToggleMute={(m) => (muted.includes(m.who) ? changeMuted(muted.filter((w) => w !== m.who)) : setMuting(m))}
            onUnmuteAll={() => changeMuted([])}
            onKick={
              isHost
                ? (m) => setConfirm({ text: `${m.name}を退室させますか？ この部屋には入れなくなります。`, action: '退室させる', command: { type: 'kick', memberId: m.id } })
                : undefined
            }
            onRename={guest ? onRename : undefined}
          />
          {isSubscribed && (
            <Typography variant="caption" component="div" sx={{ textAlign: 'center', mt: 1 }}>
              {service.name}：{service.partlyFree ? '見られる' : '契約済み'}と回答（
              <Link
                component="button"
                type="button"
                onClick={() => {
                  const next = subscribed.filter((s) => s !== service.id)
                  setSubscribed(next)
                  saveSubscribed(next)
                }}
              >
                変更
              </Link>
              ）
            </Typography>
          )}
        </Stack>
      </Box>

      {!isHost && (
        <Box sx={{ textAlign: 'center' }}>
          <Button size="small" disabled={!connected} onClick={() => send({ type: 'badlink' })}>
            開いたページが、この作品と違うことを知らせる
          </Button>
        </Box>
      )}

      <Alert severity="info">
        動画は当サイトでは配信していません。各自が {service.name} の公式ページで再生してください{service.partlyFree ? '（契約が必要な話もあります）' : '（契約が必要です）'}。画面共有やアカウントの貸し借りは禁止です。
        <br />
        {AUTO_CLOSE_NOTE}
      </Alert>

      {askContract && <OpenVideoDialog service={service} onClose={() => setAskContract(false)} onSubscribed={onSubscribed} />}

      {reporting && (
        <ReportChatDialog
          name={reporting.name}
          body={reporting.body}
          onClose={() => setReporting(null)}
          onReport={(reason) => {
            send({ type: 'report', chatId: reporting.id, body: reason })
            setReporting(null)
          }}
        />
      )}
      {muting && (
        <MuteDialog
          name={muting.name}
          onClose={() => setMuting(null)}
          onMute={() => {
            changeMuted([...new Set([...muted, muting.who])])
            setMuting(null)
          }}
        />
      )}
      {choosingNext && isHost && (
        <NextEpisodeDialog
          service={service}
          episode={state.phase === 'waiting' ? room.episode : room.episode + 1}
          fixing={state.phase === 'waiting'}
          url={room.url}
          disabled={busy}
          onClose={() => setChoosingNext(false)}
          onNext={(episode, url) => {
            send({ type: 'next', episode, url })
            setChoosingNext(false)
          }}
        />
      )}
      {closesAt > 0 && closesAt !== idleSeen && (
        <IdleDialog
          secondsLeft={(closesAt - now) / 1000}
          disabled={!connected}
          onClose={() => setIdleSeen(closesAt)}
          onStay={() => sendChat('まだ見てます！')}
        />
      )}

      <Dialog open={skipTo !== null} onClose={() => setSkipTo(null)} maxWidth="xs" fullWidth>
        <DialogTitle>OPを飛ばす</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>5秒のカウントダウンのあと、全員でスキップボタンを押します。OPが終わる位置を入力してください。</Typography>
          <TextField
            label="OP明けの位置"
            fullWidth
            value={skipTo ?? ''}
            onChange={(e) => setSkipTo(e.target.value)}
            error={skipSec === null}
            helperText={skipSec === null ? '例：02:30' : ' '}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSkipTo(null)}>やめる</Button>
          <Button
            variant="contained"
            disabled={skipSec === null || busy}
            onClick={() => {
              send({ type: 'skip', position: skipSec })
              setSkipTo(null)
            }}
          >
            全員で飛ばす
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogContent>
          <Typography>{confirm?.text}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>やめる</Button>
          <Button
            variant="contained"
            onClick={() => {
              if (confirm) send(confirm.command)
              setConfirm(null)
            }}
          >
            {confirm?.action}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

function Ended({ bye, onLeave }: { bye: RoomBye; onLeave: () => void }) {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', py: 6 }}>
      <Typography component="h1" variant="h5">
        {bye.message || 'この部屋は終了しました'}
      </Typography>
      <Button variant="contained" onClick={onLeave}>
        部屋一覧へ戻る
      </Button>
    </Stack>
  )
}

function Members({
  members,
  you,
  waiting,
  muted,
  onToggleMute,
  onUnmuteAll,
  onKick,
  onRename,
}: {
  members: RoomMember[]
  you: number
  waiting: boolean
  muted: number[]
  onToggleMute: (m: RoomMember) => void
  onUnmuteAll: () => void
  /** ホストだけ: 参加者を退室させる */
  onKick?: (m: RoomMember) => void
  onRename?: () => void
}) {
  return (
    <Window title={`参加者 ${members.length} / 30人`} file="members.txt">
      {waiting && (
        <Typography variant="body2" sx={{ mb: 1 }}>
          準備OK：{members.filter((m) => m.ready).length}人
        </Typography>
      )}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', maxHeight: 420, overflowY: 'auto' }}>
        {members.map((m) => {
          const ok = waiting && m.ready
          const hidden = m.id !== you && muted.includes(m.who)
          return (
            <Chip
              key={m.id}
              variant="outlined"
              color={ok ? 'success' : undefined}
              // チャットの吹き出しと同じ色を付けて、だれの発言か分かるようにする
              sx={{ borderLeft: `10px solid ${hidden ? '#999' : BUBBLE_COLORS[m.color % BUBBLE_COLORS.length]}` }}
              onClick={m.id === you ? undefined : () => onToggleMute(m)}
              icon={ok ? <CheckCircleIcon /> : undefined}
              onDelete={onKick && !m.host ? () => onKick(m) : undefined}
              title={m.id === you ? undefined : `名前を押すと${hidden ? '、また表示します' : '非表示にできます'}${onKick && !m.host ? '／×で退室させる' : ''}`}
              label={
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
                  <Box component="span" sx={hidden ? { textDecoration: 'line-through', color: 'text.secondary' } : undefined}>
                    {m.name}
                  </Box>
                  {hidden && '（非表示中）'}
                  {m.id === you && '（あなた）'}
                  {m.host && '［ホスト］'}
                  {m.premium && <SupporterBadge compact />}
                </Box>
              }
            />
          )
        })}
      </Stack>
      <Typography variant="caption" component="div" color="text.secondary" sx={{ mt: 1 }}>
        名前を押すと、その人の発言を自分の画面で非表示にできます。
      </Typography>
      {muted.length > 0 && (
        <Button size="small" onClick={onUnmuteAll} sx={{ mt: 1, mr: 1 }}>
          非表示をすべて解除
        </Button>
      )}
      {onRename && (
        <Button size="small" onClick={onRename} sx={{ mt: 1 }}>
          ネームを変更
        </Button>
      )}
    </Window>
  )
}
