import OutlinedFlagIcon from '@mui/icons-material/OutlinedFlag'
import { Box, Button, IconButton, Link, Stack, TextField, Typography, type SxProps, type Theme } from '@mui/material'
import { memo, useEffect, useRef, useState } from 'react'
import { useRetro } from '../../lib/styleMode'
import { BUBBLE_COLORS, hasUrl } from '../../lib/watchParty'
import SupporterBadge from '../account/SupporterBadge'
import { Window } from '../Retro'

export interface ChatMessage {
  id: number
  /** 空ならお知らせ（入室など） */
  name: string
  body: string
  mine?: boolean
  /** 同じ名前の別の人と見分ける */
  memberId: number
  /** 吹き出しの色の番号（部屋の30人で重ならない） */
  color: number
  /** 本人ごとの番号（非表示に使う） */
  who: number
  /** サポーター（サブスクリプション中）ならバッジを付ける */
  premium?: boolean
  /** 発言したときの再生位置 */
  at?: string
}

const MAX_LENGTH = 100
/** サーバーの制限（1.5秒）より少し長くして、送ったのに断られることを減らす */
const COOLDOWN_MS = 1700
const INK = '#141414'

/**
 * 吹き出しの形。先の発言に続くもの（continued）には、しっぽを付けない。
 * シンプル: 角の丸い吹き出し／レトロ: 角の欠けた、ゲームのメッセージ風のドット絵の枠
 */
function bubbleSx(retro: boolean, color: string, mine: boolean, continued: boolean): SxProps<Theme> {
  const side = mine ? 'right' : 'left'
  if (retro)
    return {
      position: 'relative',
      bgcolor: color,
      mx: '3px',
      my: '3px',
      // 上下左右にずらした影で枠を描くと、四隅が1ドット欠けたドット絵の枠になる
      boxShadow: `0 -3px 0 ${INK}, 0 3px 0 ${INK}, -3px 0 0 ${INK}, 3px 0 0 ${INK}, 3px 6px 0 rgba(20,20,20,.35)`,
      ...(!continued && {
        // 階段状のしっぽ（黒い枠の上に、吹き出しと同じ色を重ねる）
        '&::before': { content: '""', position: 'absolute', top: 9, [side]: -9, width: 9, height: 12, bgcolor: INK },
        '&::after': { content: '""', position: 'absolute', top: 12, [side]: -6, width: 9, height: 6, bgcolor: color },
      }),
    }
  return {
    position: 'relative',
    bgcolor: color,
    borderRadius: '20px',
    boxShadow: '0 1px 2px rgba(0,0,0,.14)',
    ...(!continued && {
      [mine ? 'borderTopRightRadius' : 'borderTopLeftRadius']: '6px',
      '&::before': {
        content: '""',
        position: 'absolute',
        top: 0,
        [side]: -7,
        width: 16,
        height: 14,
        bgcolor: color,
        clipPath: mine ? 'path("M0 0 H16 Q12 9 0 14 Z")' : 'path("M16 0 H0 Q4 9 16 14 Z")',
      },
    }),
  }
}

/** 時計が動くたびに画面全体が描き直されるので、変わっていない発言は描き直さない */
const Message = memo(function Message({
  m,
  continued,
  retro,
  onReport,
  onMute,
}: {
  m: ChatMessage
  continued: boolean
  retro: boolean
  onReport: (m: ChatMessage) => void
  onMute: (m: ChatMessage) => void
}) {
  const color = BUBBLE_COLORS[m.color % BUBBLE_COLORS.length]
  return (
    <Box
      sx={{
        display: 'flex',
        gap: retro ? 1.75 : 1.25,
        mt: continued ? 0.75 : 2,
        flexDirection: m.mine ? 'row-reverse' : 'row',
        '@keyframes fv-pop': { from: { transform: 'scale(.6)', opacity: 0 }, to: { transform: 'scale(1)', opacity: 1 } },
        transformOrigin: m.mine ? 'right top' : 'left top',
        // レトロはなめらかに動かさず、コマ送りにする
        animation: retro ? 'fv-pop .16s steps(3)' : 'fv-pop .22s cubic-bezier(.3,1.5,.6,1)',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        '&:hover .fv-report, .fv-report:focus-visible': { opacity: 1 },
      }}
    >
      {!m.mine && (
        <Box
          aria-hidden
          sx={{
            width: 38,
            height: continued ? 0 : 38,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
            bgcolor: color,
            color: INK,
            fontSize: 17,
            fontWeight: 700,
            ...(retro ? { border: continued ? 0 : `3px solid ${INK}` } : { borderRadius: '50%' }),
          }}
        >
          {[...m.name][0]}
        </Box>
      )}
      <Box sx={{ minWidth: 0, maxWidth: '80%' }}>
        {!continued && (
          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', mb: 0.5, justifyContent: m.mine ? 'flex-end' : 'flex-start' }}>
            {m.mine ? (
              <Box component="span" sx={{ fontWeight: 700, fontSize: 13, overflowWrap: 'anywhere' }}>
                {m.name}
              </Box>
            ) : (
              <Link
                component="button"
                type="button"
                color="inherit"
                underline="hover"
                title="押すと、この人を非表示にできます"
                onClick={() => onMute(m)}
                sx={{ fontWeight: 700, fontSize: 13, overflowWrap: 'anywhere', textAlign: 'left' }}
              >
                {m.name}
              </Link>
            )}
            {m.premium && <SupporterBadge />}
          </Box>
        )}
        <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.75, flexDirection: m.mine ? 'row-reverse' : 'row' }}>
          <Box sx={{ minWidth: 0, px: 1.75, py: 0.875, fontSize: 16, lineHeight: 1.55, color: INK, overflowWrap: 'anywhere', ...(bubbleSx(retro, color, !!m.mine, continued) as object) }}>
            {m.body}
          </Box>
          {/* 時刻は吹き出しの外の下に小さく添える */}
          {m.at && (
            <Box component="span" sx={{ fontSize: 11, color: 'text.secondary', flexShrink: 0 }}>
              {m.at}
            </Box>
          )}
          {!m.mine && (
            <IconButton
              className="fv-report"
              size="small"
              aria-label={`${m.name}の発言を通報`}
              title="通報"
              onClick={() => onReport(m)}
              sx={{ p: 0.25, opacity: 0, transition: 'opacity .15s', flexShrink: 0 }}
            >
              <OutlinedFlagIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </Box>
      </Box>
    </Box>
  )
})

export default function WatchChat({
  messages,
  onSend,
  onReport,
  onMute,
  disabled,
  topSpace,
}: {
  messages: ChatMessage[]
  /** 送れたら true */
  onSend: (body: string) => boolean
  onReport: (m: ChatMessage) => void
  onMute: (m: ChatMessage) => void
  disabled: boolean
  /** 広い画面で、発言の一覧以外（ヘッダー・時計の帯・入力欄など）が使う高さ（px） */
  topSpace: number
}) {
  const retro = useRetro()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const lastIdRef = useRef(0)
  /** さかのぼって読んでいる間に届いた発言があるか */
  const [unseen, setUnseen] = useState(false)
  const lastSentRef = useRef(0)

  // 一番下を見ているときだけ、新しい発言に合わせて送る（さかのぼって読んでいる間は動かさない）
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    // 非表示の人の発言が届いただけ・非表示を切り替えただけのときは「新しい発言」にしない
    const last = messages.at(-1)?.id ?? 0
    const isNew = last > lastIdRef.current
    lastIdRef.current = Math.max(last, lastIdRef.current)
    if (stickRef.current) el.scrollTop = el.scrollHeight
    else if (isNew) setUnseen(true)
  }, [messages])

  // ウィンドウの大きさが変わっても、最新の発言を見ていたならそのまま最新を見せる
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      if (stickRef.current) el.scrollTop = el.scrollHeight
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const toLatest = () => {
    stickRef.current = true
    setUnseen(false)
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }

  const send = () => {
    const body = text.trim()
    if (!body) return
    if (hasUrl(body)) return setError('チャットにURLは書き込めません')
    if (Date.now() - lastSentRef.current < COOLDOWN_MS) return setError('少し待ってから送ってください')
    if (!onSend(body)) return setError('接続が切れています。つながってから送ってください')
    lastSentRef.current = Date.now()
    stickRef.current = true
    setError('')
    setText('')
  }

  return (
    <Window title="チャット" file="chat.log">
      <Box sx={{ position: 'relative', mb: 1.5 }}>
        <Box
          ref={listRef}
          role="log"
          aria-label="チャットの発言"
          tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget
            stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
            if (stickRef.current) setUnseen(false)
          }}
          // 広い画面では、入力欄までが1画面に収まる高さにする
          sx={{
            height: { xs: 380, md: `clamp(340px, calc(100vh - ${topSpace}px), 760px)` },
            overflowY: 'auto',
            overflowX: 'hidden',
            px: 1.5,
            pb: 1.5,
            ...(retro
              ? { border: `2px solid ${INK}`, bgcolor: '#dfe6d8', backgroundImage: 'radial-gradient(rgba(20,20,20,.14) 1px, transparent 1px)', backgroundSize: '8px 8px' }
              : { borderRadius: '16px', background: 'linear-gradient(180deg, #dcebf7 0%, #e6f1f6 100%)' }),
          }}
        >
          {messages.map((m, i) =>
            m.name ? (
              <Message key={m.id} m={m} retro={retro} onReport={onReport} onMute={onMute} continued={!!messages[i - 1]?.name && messages[i - 1].memberId === m.memberId} />
            ) : (
              <Box key={m.id} sx={{ textAlign: 'center', my: 1.5 }}>
                <Typography
                  component="span"
                  sx={{
                    display: 'inline-block',
                    fontSize: 12,
                    px: 1.5,
                    py: 0.25,
                    overflowWrap: 'anywhere',
                    ...(retro ? { bgcolor: INK, color: '#fbfaf4' } : { borderRadius: 999, bgcolor: 'rgba(60,90,110,.14)' }),
                  }}
                >
                  {retro ? `* ${m.body} *` : m.body}
                </Typography>
              </Box>
            ),
          )}
        </Box>
        {unseen && (
          <Button
            size="small"
            variant="contained"
            onClick={toLatest}
            sx={{ position: 'absolute', bottom: 8, left: '50%', translate: '-50% 0', whiteSpace: 'nowrap', borderRadius: retro ? 0 : 999 }}
          >
            新しい発言 ↓
          </Button>
        )}
      </Box>
      <Stack
        component="form"
        direction="row"
        spacing={1}
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        sx={{ alignItems: 'flex-start' }}
      >
        <TextField
          fullWidth
          size="small"
          placeholder={retro ? '> コメントを入力' : 'コメントを入力'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
          error={!!error}
          helperText={error || `${text.length} / ${MAX_LENGTH}`}
          slotProps={{ htmlInput: { maxLength: MAX_LENGTH, 'aria-label': 'チャットの本文' }, input: { sx: { borderRadius: retro ? 0 : 999, px: 0.75 } } }}
        />
        <Button type="submit" variant="contained" disabled={disabled || !text.trim()} sx={{ height: 40, flexShrink: 0, borderRadius: retro ? 0 : 999 }}>
          送信
        </Button>
      </Stack>
    </Window>
  )
}
