/** 同時視聴（試作）の共通処理。動画は各サービスの公式ページで見てもらい、当サイトは時計とチャットだけを受け持つ */

export type ServiceId =
  | 'danime' | 'netflix' | 'unext' | 'prime' | 'abema' | 'dmmtv' | 'hulu' | 'disney' | 'bandai' | 'fod' | 'niconico'

export interface WatchService {
  id: ServiceId
  name: string
  /** 契約の確認などで使う公式トップ（計測なしのリンク） */
  home: string
  color: string
  hosts: string[]
  /** 作品・再生ページのパス */
  path: RegExp
  /** path に合っても断るもの（規約・登録ページなど） */
  deny?: RegExp
  /** path に合った部分だけを使う（後ろに付く /ref=… を落とす） */
  trim?: boolean
  /** 作品や話の番号が入る ? 以降の項目。これだけを残し、1つも無ければ断る（指定が無いサービスは ? 以降をすべて落とす） */
  params?: string[]
  /** 契約なしでも公式に無料で見られる話がある */
  partlyFree?: boolean
  /** 作品データの「放送・配信した局」のうち、このサービスを指す名前 */
  channel: RegExp
  /** Google で作品ページを探すときに絞り込む場所 */
  searchSite: string
  hint: string
}

// 確認の内容は backend/internal/watch/rules.go の services と合わせる
export const WATCH_SERVICES: WatchService[] = [
  {
    id: 'danime',
    name: 'dアニメストア',
    home: 'https://animestore.docomo.ne.jp/animestore/',
    color: '#c2410c',
    hosts: ['animestore.docomo.ne.jp'],
    path: /^\/animestore\/(ci|ci_pc|sc_d_pc)$/,
    trim: true,
    params: ['workId', 'partId'],
    channel: /^dアニメストア$/,
    searchSite: 'animestore.docomo.ne.jp/animestore',
    hint: 'https://animestore.docomo.ne.jp/animestore/ci_pc?workId=…&partId=…',
  },
  {
    id: 'netflix',
    name: 'Netflix',
    home: 'https://www.netflix.com/jp/',
    color: '#b00710',
    hosts: ['www.netflix.com'],
    path: /^\/(watch|([a-z]{2}(-[a-z]{2})?\/)?title)\/\d+/,
    trim: true,
    channel: /netflix/i,
    searchSite: 'www.netflix.com/jp/title',
    hint: 'https://www.netflix.com/watch/…',
  },
  {
    id: 'unext',
    name: 'U-NEXT',
    home: 'https://video.unext.jp/',
    color: '#1b6fd0',
    hosts: ['video.unext.jp'],
    path: /^\/(play|title|episode)\/./,
    hint: 'https://video.unext.jp/play/…',
    channel: /u-?next/i,
    searchSite: 'video.unext.jp/title',
  },
  {
    id: 'prime',
    name: 'Prime Video',
    home: 'https://www.amazon.co.jp/gp/video/storefront',
    color: '#3b5bdb',
    hosts: ['www.amazon.co.jp'],
    path: /^\/gp\/video\/detail\/[A-Za-z0-9.-]+/,
    trim: true,
    hint: 'https://www.amazon.co.jp/gp/video/detail/…',
    channel: /amazon|prime/i,
    searchSite: 'www.amazon.co.jp/gp/video/detail',
  },
  {
    id: 'abema',
    name: 'ABEMA',
    home: 'https://abema.tv/',
    color: '#33691e',
    hosts: ['abema.tv'],
    path: /^\/video\/(episode|title)\/[A-Za-z0-9_-]+/,
    trim: true,
    partlyFree: true,
    channel: /abema/i,
    searchSite: 'abema.tv/video',
    hint: 'https://abema.tv/video/episode/…',
  },
  {
    id: 'dmmtv',
    name: 'DMM TV',
    home: 'https://tv.dmm.com/vod/',
    color: '#6d28d9',
    hosts: ['tv.dmm.com'],
    path: /^\/vod\/(detail|playback)\/?$/,
    trim: true,
    params: ['season', 'content'],
    channel: /dmm/i,
    searchSite: 'tv.dmm.com/vod/detail',
    hint: 'https://tv.dmm.com/vod/playback/?season=…&content=…',
  },
  {
    id: 'hulu',
    name: 'Hulu',
    home: 'https://www.hulu.jp/',
    color: '#0b8a52',
    hosts: ['www.hulu.jp', 'hulu.jp'],
    // 作品ページは /witch-watch のようにサイト直下。再生ページの形式は確認できていないので、作品と関係ないページだけを断る
    path: /^\/./,
    deny: /^\/(static|static_next|_next|api|accounts?|profiles?|settings|signup|login|logout|about|devices|search|browse|display|features|playspeed|watchparty[^/]*)(\/|$)/i,
    hint: 'https://www.hulu.jp/…',
    channel: /hulu/i,
    searchSite: 'www.hulu.jp',
  },
  {
    id: 'disney',
    name: 'Disney+',
    home: 'https://www.disneyplus.com/ja-jp',
    color: '#0b2a6b',
    hosts: ['www.disneyplus.com'],
    path: /^\/(ja-jp\/)?(play\/|browse\/entity-)[A-Za-z0-9-]+/,
    trim: true,
    channel: /disney\+/i,
    searchSite: 'www.disneyplus.com/ja-jp/browse',
    hint: 'https://www.disneyplus.com/ja-jp/play/…',
  },
  {
    id: 'bandai',
    name: 'バンダイチャンネル',
    home: 'https://www.b-ch.com/',
    color: '#00668a',
    hosts: ['www.b-ch.com'],
    path: /^\/titles\/\d+(\/\d+)?/,
    trim: true,
    partlyFree: true,
    channel: /バンダイチャンネル/,
    searchSite: 'www.b-ch.com/titles',
    hint: 'https://www.b-ch.com/titles/…/001',
  },
  {
    id: 'fod',
    name: 'FOD',
    home: 'https://fod.fujitv.co.jp/',
    color: '#a3195b',
    hosts: ['fod.fujitv.co.jp'],
    path: /^\/title\/[A-Za-z0-9]+(\/[A-Za-z0-9]+)?/,
    trim: true,
    partlyFree: true,
    channel: /^fod/i,
    searchSite: 'fod.fujitv.co.jp/title',
    hint: 'https://fod.fujitv.co.jp/title/…',
  },
  {
    id: 'niconico',
    name: 'ニコニコ動画',
    home: 'https://anime.nicovideo.jp/',
    color: '#333333',
    hosts: ['www.nicovideo.jp'],
    // 公式チャンネルの動画（so で始まる番号）だけ。一般の人が投稿した動画（sm など）は通さない
    path: /^\/watch\/so\d+/,
    trim: true,
    partlyFree: true,
    channel: /ニコニコ/,
    searchSite: 'www.nicovideo.jp/watch',
    hint: 'https://www.nicovideo.jp/watch/so…',
  },
]

export const getService = (id: ServiceId) => WATCH_SERVICES.find((s) => s.id === id)!

/** 選んだサービスの公式の作品・再生ページなら正規化したURL、それ以外は null（公開時はサーバー側でも同じ確認をする） */
export function parseWatchUrl(service: WatchService, input: string): string | null {
  let u: URL
  try {
    u = new URL(input.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return null
  if (!service.hosts.includes(u.hostname) || !service.path.test(u.pathname) || service.deny?.test(u.pathname)) return null
  // 紹介用・追跡用のパラメータは引き継がない
  const base = u.origin + (service.trim ? service.path.exec(u.pathname)![0] : u.pathname)
  if (!service.params) return base
  const kept = service.params.flatMap((k) => {
    const v = u.searchParams.get(k)
    return v && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? [`${k}=${v}`] : []
  })
  return kept.length ? `${base}?${kept.join('&')}` : null
}

/** 作品ページを Google で探すページ（検索するのは利用者本人。当サイトは結果を読み取らない） */
export const googleSearchUrl = (service: WatchService, title: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`site:${service.searchSite} ${title}`)}`


/** チャットに書けないURLらしき文字列（違法配信への誘導を防ぐ） */
export function hasUrl(text: string): boolean {
  const t = text.normalize('NFKC')
  return /[a-z][a-z0-9+.-]*:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|jp|tv|to|io|me|cc|info|xyz|site|gg|ly|be)\b/i.test(t)
}

/** 秒 → 10:59（1時間を超えても 100:59 のように分で数える） */
export function formatPosition(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** 12:34 / 100:59 / 1:02:03 / 12分34秒 → 秒。読めなければ null */
export function parsePosition(text: string): number | null {
  const m = text.normalize('NFKC').replace(/\s/g, '').match(/^(?:(\d{1,2})(?::|時間))?(\d{1,3})(?::|分)([0-5]?\d)秒?$/)
  if (!m) return null
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

/** 部屋が自動で終わる条件（部屋の一覧・作成画面・部屋の中に出す。利用規約にも同じ内容を載せている: edge/content.ts） */
export const AUTO_CLOSE_NOTE =
  '30分間コメントがない部屋には案内を出し、その後10分間もコメントがなければ、部屋は自動で終了します。'

/**
 * 吹き出しの色。部屋の30人で重ならない（どの色を使うかはサーバーが割り当てる）。
 * 互いにできるだけ離れた色を計算で選び、黒い文字とのコントラスト比はどれも5以上ある。先頭の色ほど見分けやすい
 */
export const BUBBLE_COLORS = [
  '#cecafd', '#10c72e', '#f87103', '#f8f337', '#f057d3', '#2cb2be',
  '#53fed6', '#c3ba75', '#9b8df5', '#fd93ab', '#7cf249', '#ffe0b0',
  '#42d9fa', '#29d5a5', '#e491fd', '#c5907c', '#febf12', '#93ab2c',
  '#96b3de', '#aef2fe', '#b7ea8e', '#c983b8', '#fd617f', '#3fa5f5',
  '#d79700', '#ffae85', '#9edac2', '#c96ffb', '#99cc21', '#84aa83',
]

export const ANONYMOUS_NAME = '匿名さん'
export const GUEST_NAME_MAX = 20
const GUEST_NAME_KEY = 'fv-watch-name'

/** 部屋で名乗る名前の整形。見えない文字・文字の向きを変える文字は落とす（なりすまし・表示崩れの防止） */
export function cleanGuestName(input: string): string {
  return input.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim()
}

/** 運営になりすませる名前。登録ユーザーと同じ名前かどうかは、公開時にサーバー側で確認する */
const RESERVED_NAME = /運営|管理人|管理者|公式|admin|moderator|funvoice|ファンボイス/

/** 使えない名前なら理由、使えるなら空文字 */
export function guestNameError(input: string): string {
  const name = cleanGuestName(input)
  if (!name) return '名前を入力してください'
  if ([...name].length > GUEST_NAME_MAX) return `名前は${GUEST_NAME_MAX}文字以内にしてください`
  if (hasUrl(name)) return '名前にURLは使えません'
  if (RESERVED_NAME.test(name.normalize('NFKC').toLowerCase().replace(/[\s_.-]/g, ''))) return 'この名前は使えません'
  return ''
}

/** このブラウザに覚えさせた、未登録の人の名前（無ければ null） */
export function loadGuestName(): string | null {
  try {
    const v = localStorage.getItem(GUEST_NAME_KEY)
    return v !== null && !guestNameError(v) ? cleanGuestName(v) : null
  } catch {
    return null
  }
}

/** null なら覚えた名前を消す */
export function saveGuestName(name: string | null) {
  try {
    if (name === null) localStorage.removeItem(GUEST_NAME_KEY)
    else localStorage.setItem(GUEST_NAME_KEY, name)
  } catch {
    // 保存できない設定のブラウザでは、次回また聞く
  }
}
