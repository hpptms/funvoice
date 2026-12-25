import { useCallback, useEffect, useRef, useState } from 'react'
import type { ServiceId } from '../../lib/watchParty'

export interface RoomInfo {
  service: ServiceId
  workId: number
  title: string
  episode: number
  url: string
  skipOp: boolean
  /** 参加者2人以上が「リンクが違う」と知らせた */
  linkWarning: boolean
}

export interface RoomCountdown {
  kind: 'start' | 'resume' | 'skip'
  /** 0になる時刻（サーバーの時計・ミリ秒） */
  endsAt: number
  /** 0になったときの再生位置（秒） */
  landing: number
}

export interface RoomState {
  phase: 'waiting' | 'playing' | 'paused' | 'ended'
  /** 再生位置が 00:00 だった時刻（サーバーの時計・ミリ秒） */
  origin: number
  /** 止まっているときの再生位置（秒） */
  position: number
  countdown: RoomCountdown | null
}

export interface RoomMember {
  id: number
  name: string
  premium: boolean
  host: boolean
  ready: boolean
  color: number
  /** 本人ごとの番号。名前を変えたり入り直したりしても同じ（非表示の判定に使う） */
  who: number
}

export interface RoomChat {
  id: number
  memberId: number
  name: string
  premium: boolean
  body: string
  at: number | null
  system: boolean
  color: number
  /** 発言した人・入室した人の番号。それ以外のお知らせは 0 */
  who: number
}

/** つなぎ直してはいけない切断 */
export interface RoomBye {
  code: 'closed' | 'kicked' | 'replaced' | 'full' | 'name'
  message: string
}

type ServerMessage =
  | { type: 'welcome'; you: number; host: boolean; room: RoomInfo; state: RoomState; chat: RoomChat[] | null; now: number; closesAt: number }
  | { type: 'room'; room: RoomInfo }
  | { type: 'idle'; closesAt: number }
  | { type: 'notice'; message: string }
  | { type: 'state'; state: RoomState; now: number }
  | { type: 'members'; members: RoomMember[] }
  | { type: 'chat'; chat: RoomChat }
  | { type: 'pong'; t: number; now: number }
  | { type: 'error'; message: string }
  | ({ type: 'bye' } & RoomBye)

const MAX_MESSAGES = 200
const hostKey = (roomId: string) => `fv-watch-host-${roomId}`

function readSession(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // 保存できない設定のブラウザでは、再読み込みするとホストではなくなる
  }
}

/** 部屋を作った人だけが受け取る合言葉。再読み込みしてもホストのままでいられるよう、このタブに覚える */
export const saveHostToken = (roomId: string, token: string) => writeSession(hostKey(roomId), token)

const MUTED_KEY = 'fv-watch-muted'

/** この部屋で非表示にした人。再読み込みでは残し、部屋を出たら消す */
export function loadMuted(roomId: string): number[] {
  try {
    const v = JSON.parse(readSession(MUTED_KEY)) as { room?: string; who?: unknown } | null
    return v?.room === roomId && Array.isArray(v.who) ? v.who.filter((n) => typeof n === 'number') : []
  } catch {
    return []
  }
}

export const saveMuted = (roomId: string, who: number[]) => writeSession(MUTED_KEY, JSON.stringify({ room: roomId, who }))
export const clearMuted = () => writeSession(MUTED_KEY, '')

/** つなぎ直したときに同じ人だと分かるようにする、タブごとの値 */
function tabKey(): string {
  const saved = readSession('fv-watch-key')
  if (saved) return saved
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  writeSession('fv-watch-key', key)
  return key
}

/** 終わったカウントダウンを反映した、いまの状態（サーバーの settle と同じ計算） */
export function settle(s: RoomState, now: number): RoomState {
  const c = s.countdown
  return c && now >= c.endsAt ? { phase: 'playing', origin: c.endsAt - c.landing * 1000, position: 0, countdown: null } : s
}

export function positionAt(s: RoomState, now: number): number {
  return s.phase === 'playing' ? Math.max(0, (now - s.origin) / 1000) : s.position
}

/** 部屋に接続する。切れたら自動でつなぎ直す（時計は手元の計算で進むので、その間も止まらない） */
export function useWatchRoom(roomId: string, name: string) {
  const [connected, setConnected] = useState(false)
  const [bye, setBye] = useState<RoomBye | null>(null)
  const [you, setYou] = useState<{ id: number; host: boolean } | null>(null)
  const [room, setRoom] = useState<RoomInfo | null>(null)
  const [state, setState] = useState<RoomState | null>(null)
  const [members, setMembers] = useState<RoomMember[]>([])
  const [messages, setMessages] = useState<RoomChat[]>([])
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  /** コメントがないため部屋が閉じる時刻（サーバーの時計・ミリ秒）。案内が出ていなければ 0 */
  const [closesAt, setClosesAt] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)
  const nameRef = useRef(name)
  /** サーバーの時計 − この端末の時計（ミリ秒） */
  const offsetRef = useRef(0)
  const serverNow = useCallback(() => Date.now() + offsetRef.current, [])

  const send = useCallback((command: Record<string, unknown>): boolean => {
    const ws = wsRef.current
    if (ws?.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(command))
    return true
  }, [])

  useEffect(() => {
    if (nameRef.current === name) return
    nameRef.current = name
    send({ type: 'rename', body: name })
  }, [name, send])

  useEffect(() => {
    let done = false
    let retries = 0
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let pingTimers: ReturnType<typeof setTimeout>[] = []
    let current: WebSocket | null = null

    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/watch/rooms/${encodeURIComponent(roomId)}/ws`)
      current = ws
      wsRef.current = ws
      // 往復が一番速かったときの値を使う（遅い通信ほど誤差が大きい）
      let bestTrip = Infinity
      ws.onopen = () => ws.send(JSON.stringify({ name: nameRef.current, key: tabKey(), hostToken: readSession(hostKey(roomId)) }))
      ws.onmessage = (e) => {
        if (done) return
        const m = JSON.parse(String(e.data)) as ServerMessage
        switch (m.type) {
          case 'welcome':
            retries = 0
            if (offsetRef.current === 0) offsetRef.current = m.now - Date.now()
            setYou({ id: m.you, host: m.host })
            setRoom(m.room)
            setState(m.state)
            setMessages(m.chat ?? [])
            setClosesAt(m.closesAt)
            setConnected(true)
            pingTimers = [0, 300, 600, 900, 1200].map((ms) =>
              setTimeout(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: 'ping', t: performance.now() })), ms),
            )
            break
          case 'pong': {
            const trip = performance.now() - m.t
            if (trip < bestTrip) {
              bestTrip = trip
              offsetRef.current = m.now + trip / 2 - Date.now()
            }
            break
          }
          case 'state':
            setState(m.state)
            break
          case 'members':
            setMembers(m.members)
            break
          case 'chat':
            setMessages((list) => [...list.slice(1 - MAX_MESSAGES), m.chat])
            break
          case 'error':
            setNotice({ message: m.message, error: true })
            break
          case 'notice':
            setNotice({ message: m.message, error: false })
            break
          case 'room':
            setRoom(m.room)
            break
          case 'idle':
            setClosesAt(m.closesAt)
            break
          case 'bye':
            done = true
            setBye({ code: m.code, message: m.message })
            break
        }
      }
      ws.onclose = () => {
        pingTimers.forEach(clearTimeout)
        if (done) return
        setConnected(false)
        // 全員が同時につなぎ直して集中しないよう、少しばらけさせる
        retryTimer = setTimeout(connect, Math.min(1000 * 2 ** retries++, 15_000) * (0.75 + Math.random() / 2))
      }
    }
    connect()
    return () => {
      done = true
      clearTimeout(retryTimer)
      pingTimers.forEach(clearTimeout)
      current?.close()
    }
  }, [roomId])

  return { connected, bye, you, room, state, members, messages, notice, closesAt, send, serverNow }
}
