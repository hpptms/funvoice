export type TagKind = 'source' | 'genre' | 'season' | 'other'
export type Choice = 'sequel' | 'complete'

export const TAG_KIND_LABEL: Record<TagKind, string> = {
  season: '放送時期',
  source: '原作・掲載誌',
  genre: 'ジャンル',
  other: 'その他',
}

export const CHOICE_LABEL: Record<Choice, string> = {
  sequel: '続編希望',
  complete: 'キレイに終わった',
}

export const MEDIA_LABEL: Record<string, string> = {
  tv: 'TV',
  web: 'Web',
  ova: 'OVA',
  movie: '映画',
  other: 'その他',
}

export interface Tag {
  id: number
  name: string
  kind: TagKind
  workCount?: number
}

export interface ChoiceCount {
  sequel: number
  complete: number
}

export interface Tally {
  registered: ChoiceCount
  anonymous: ChoiceCount
  /** 登録ユーザー票のうちサポーターとして入れた票（辞めたあとも残る。合計には足さない）。古いキャッシュには無い */
  supporter?: ChoiceCount
  total: ChoiceCount
}

export interface Work {
  id: number
  title: string
  titleKana: string
  media: string
  seasonName: string
  episodesCount: number
  officialSiteUrl: string
  wikipediaUrl: string
  watchersCount: number
  /** annict = Annictから取り込み / user = 利用者が追加 */
  source: 'annict' | 'user'
  /** 利用者が追加した作品は、管理者が承認するまで検索エンジンに載せない */
  approved: boolean
  /** ロック中は利用者がタグを編集できない */
  locked: boolean
  /** 紹介メディア（任意・どちらか一方）。YouTube は動画IDだけ */
  youtubeId?: string
  /** 画像の引用元（入力された外部の画像URL）。出典として表示するだけで、この画像は直接表示しない */
  imageUrl?: string
  /**
   * 表示する画像（Cloudinary に取り込んだ WebP）。以前にアップロードされた画像もここに入る。
   * imageUrl があって image が無いのは取り込み待ち・取り込み失敗の作品（画像なしとして表示する）
   */
  image?: { id: string; url: string; fullUrl: string; thumbUrl: string; width: number; height: number }
  tags: Tag[]
  tally: Tally
  // 以下は作品ページ（getWork）だけで返る
  /** 検索エンジンに載せるか（票・コメントのある作品、今期・前期の作品、人気作品） */
  indexable?: boolean
  /** 主なスタッフ（原作・監督・アニメーション制作など） */
  staff?: StaffCredit[]
  /** 主なキャスト（キャラクター名と声優名。主要キャラが先） */
  cast?: CastCredit[]
  /** 英語などのタイトル */
  titleEn?: string
  /** 最初の放送・配信の日時（日本時間の RFC3339） */
  broadcastStartedAt?: string
  /** 放送・配信した局（最初に放送した順） */
  channels?: string[]
  /** 同じシリーズの作品（1期・2期・劇場版など。放送順） */
  series?: { name: string; works: RelatedWork[] }[]
  /** 同じ放送時期の人気作品 */
  seasonWorks?: RelatedWork[]
  /** 同じ制作会社の人気作品（同じシリーズは除く） */
  studioWorks?: { name: string; works: RelatedWork[] }
  /** 同じ放送時期の中での続編希望の順位 */
  seasonRank?: { rank: number; total: number }
  /** 紹介動画（YouTube）の情報。バックエンドが取得済みで、視聴できる動画の場合だけ */
  video?: { title: string; uploadDate: string; durationSec?: number }
  /** 続編（2期）はある？（シリーズの後の時期の作品・記録した発表） */
  sequel?: SequelStatus
  /** 続編予想の人数と、受け付けているか */
  predictions?: PredictionCounts
  /** 最終回の日時の目安（日本時間の RFC3339） */
  lastBroadcastAt?: string
}

export interface SequelStatus {
  announced: boolean
  /** シリーズの後の時期の作品（放送順） */
  works: RelatedWork[]
  /** 管理者が登録した発表のメモ（例: 2027年放送決定） */
  notes: string[]
  announcedAt?: string
  /** シリーズ情報を確認した日時 */
  checkedAt?: string
}

export interface PredictionCounts {
  yes: number
  no: number
  /** 予想を受け付けているか（続編が発表済み・放送前の作品は受け付けない） */
  open: boolean
}

export interface MyPrediction {
  willAnnounce: boolean
  createdAt: string
  deadline: string
  /** これを過ぎると変更できない */
  changeableUntil: string
  result?: 'hit' | 'miss'
}

export interface MyVoteItem {
  work: RelatedWork
  choice: Choice
  votedAt: string
  image?: Work['image']
  youtubeId?: string
  sequelAnnounced: boolean
}

export interface MyPostItem {
  threadId: number
  threadTitle: string
  workId: number
  workTitle: string
  no: number
  excerpt: string
  createdAt: string
  replyCount: number
  plus: number
  minus: number
  url: string
}

export interface MyPredictionItem extends MyPrediction {
  work: RelatedWork
}

export interface PredictionStats {
  /** 「発表される」を当てた数（バッジ） */
  yesHits: number
  hits: number
  misses: number
  pending: number
}

export interface Notification {
  id: number
  kind: 'reply' | 'sequel'
  createdAt: string
  read: boolean
  url: string
  workId?: number
  workTitle?: string
  threadId?: number
  threadTitle?: string
  postNo?: number
  replyNo?: number
  excerpt?: string
  sequelWorkId?: number
  sequelWorkTitle?: string
  sequelSeasonName?: string
  note?: string
}

export interface NotifySettings {
  pushReply: boolean
  pushSequel: boolean
  /** サーバー側でプッシュ通知が使えるか */
  pushAvailable: boolean
  /** 通知を受け取る端末の数 */
  devices: number
}

/** トップの「最近の動き」1件（誰がしたかは含まない） */
export interface Activity {
  /** lounge = 雑談掲示板への書き込み（workId は 0、workTitle はトピックのタイトル） */
  kind: 'vote' | 'post' | 'lounge'
  workId: number
  workTitle: string
  choice?: 'sequel' | 'complete'
  threadId?: number
  postNo?: number
  at: string
}

export interface FinaleWork extends Work {
  lastBroadcastAt: string
}

export interface SequelAchievement {
  id: number
  work: RelatedWork
  sequelWork?: RelatedWork
  note?: string
  /** 発表時点の票 */
  sequelVotes: number
  completeVotes: number
  announcedAt: string
  source: 'auto' | 'admin'
}

export interface Paged {
  total: number
  page: number
  perPage: number
}

export interface StaffCredit {
  role: string
  name: string
}

/** 声優・制作会社のページ（GET /api/people） */
export type { TagSummary } from '../../edge/seo'
import type { TagSummary } from '../../edge/seo'

export interface PeopleIndex {
  kind: 'voice' | 'studio'
  people: { name: string; works: number }[]
}

export interface Person {
  kind: 'voice' | 'studio'
  name: string
  /** credit: 演じたキャラクター（声優のときだけ。複数なら「、」区切り） */
  works: (Work & { credit?: string })[]
  total: number
  page: number
  perPage: number
}

export interface CastCredit {
  character: string
  name: string
}

export interface RelatedWork {
  id: number
  title: string
  media: string
  seasonName: string
  /** シリーズ内での説明（1期・2期・劇場版など） */
  summary?: string
  sequel: number
  complete: number
}

export interface Ranking {
  kind: 'sequel' | 'complete'
  season: string
  works: Work[]
  /** まだ票の少ない人気作品 */
  candidates: Work[]
  /** 放送時期別だけ: 確定版（クールが終わって3週間後に固定したランキング） */
  final?: { createdAt: string; items: { id: number; title: string; sequel: number; complete: number }[] } | null
  /** 放送時期別だけ: 確定する日時 */
  finalAt?: string
}

/** 年別の声優ランキング（/ranking/voice-actors/2026） */
export interface VoiceRanking {
  year: number
  /** その年のキャスト情報のある作品数 */
  works: number
  /** ランキングのある年（新しい順） */
  years: { year: number; works: number }[]
  people: { rank: number; name: string; works: number; roles: { id: number; title: string; character: string }[] }[]
}

/** よく見られている作品（/ranking/popular）。直近 days 日の閲覧数の多い順 */
export interface PopularRanking {
  days: number
  works: Work[]
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn'
/**
 * 放送時期の指定。年＋季節（2026年秋）／年だけ（2026年。1クールか分からない・通年など）／不明（放送時期不明）
 */
export type SeasonInput = { seasonYear: number; season?: Season } | { season: 'unknown' }
export const SEASON_LABEL: Record<Season, string> = { winter: '冬', spring: '春', summer: '夏', autumn: '秋' }

export interface NewWorkInput {
  title: string
  titleKana: string
  media: string
  seasonYear?: number
  season?: Season | 'unknown'
  episodesCount?: number
  officialSiteUrl: string
  tagIds: number[]
  youtubeUrl?: string
  imageUrl?: string
}

export interface WorkEdit {
  id: number
  workId: number
  workTitle?: string
  action: 'create_work' | 'add_tag' | 'remove_tag'
  tagName: string
  tagKind: TagKind | ''
  newTag: boolean
  editorId: string
  isAdmin: boolean
  reverted: boolean
  createdAt: string
}

export interface MyVote {
  choice: Choice
  registered: boolean
}

export interface WorkList {
  works: Work[]
  total: number
  page: number
  perPage: number
}

export type WorkSort = 'recommended' | 'new' | 'popular' | 'votes' | 'sequel'

// ---- 掲示板 ----

export interface ThreadSummary {
  id: number
  workId: number
  title: string
  postCount: number
  createdAt: string
  lastPostedAt: string
  excerpt: string
}

const threadsPath = (workId: number) => (workId > 0 ? `/works/${workId}/threads` : '/lounge/threads')

export interface ThreadDetail extends ThreadSummary {
  /** 雑談掲示板（作品なし）のときは空文字（workId は 0） */
  workTitle: string
  closed: boolean
  maxPosts: number
}

export interface Post {
  id: number
  no: number
  name: string
  anonId: string
  isOwner: boolean
  body: string
  deleted: boolean
  plus: number
  minus: number
  replyCount: number
  createdAt: string
  /** 表示用URLは必ず変換済み（EXIFなし） */
  image?: { id: string; url: string; fullUrl: string; width: number; height: number }
  /** ログイン中に書かれたコメントなら、そのユーザーのアイコン（外部の画像URL） */
  iconUrl?: string
  /** 書いたユーザーが今サポーター（サブスクリプション中）ならバッジを出す */
  premium?: boolean
}

/** 登録ユーザー */
export interface User {
  id: number
  name: string
  /** 表示用のアイコンURL（アップロードした画像なら Cloudinary の変換済みURL）。未設定なら空 */
  iconUrl: string
  /** upload = アップロードした画像 / url = 外部の画像URL / '' = なし */
  iconKind: 'upload' | 'url' | ''
  /** サポーター（サブスクリプション中）。バッジ・広告の非表示などに使う */
  premium: boolean
}

/** サポーター（サブスクリプション）の状態 */
export interface SubscriptionInfo {
  /** サポーターの受付をしているか（サーバーに Stripe の設定があるか） */
  enabled: boolean
  premium: boolean
  /** Stripe の status（一度も登録していなければ null） */
  status: string | null
  currentPeriodEnd: string | null
  /** 解約の予約中（期間の終わりまでは特典が続く） */
  cancelAtPeriodEnd: boolean
  /** お支払い・解約の管理（Stripe の顧客ポータル）を開けるか */
  hasCustomer: boolean
  /** 新しく登録するときの価格（取得できなければ null）。amount は最小単位（円なら円） */
  price: { amount: number; currency: string; interval: string; intervalCount: number } | null
}

/** アイコン画像を Cloudinary へ直接アップロードするための署名 */
export interface IconUploadSignature {
  uploadUrl: string
  params: Record<string, string>
  publicId: string
  maxBytes: number
}


export type ContactCategory = 'general' | 'copyright' | 'bug' | 'other'

export interface ContactItem {
  id: number
  category: ContactCategory
  name: string
  email: string
  targetUrl: string
  body: string
  createdAt: string
}

export type ThreadSort = 'active' | 'new' | 'popular'
export type PostSort = 'asc' | 'new' | 'popular'
export type Reaction = 1 | -1

export interface MyReactions {
  /** postId(文字列) → 1 | -1 */
  reactions: Record<string, Reaction>
  /** 自分のコメントのID（評価できない） */
  mine: number[]
}

export interface ReportItem {
  postId: number
  threadId: number
  threadTitle: string
  no: number
  name: string
  anonId: string
  body: string
  deleted: boolean
  imageUrl?: string
  count: number
  reasons: string[]
  firstReportedAt: string
}

/** 同時視聴のチャットの通報（発言ごとにまとめたもの） */
export interface WatchReportItem {
  id: number
  roomId: string
  chatId: number
  workTitle: string
  episode: number
  name: string
  /** 未登録の人なら null */
  userId: number | null
  /** 同じ回線の発言かを見比べる用 */
  ipHash: string
  body: string
  context: { id: number; name: string; body: string; system: boolean }[]
  count: number
  reasons: string[]
  firstReportedAt: string
}

export class ApiError extends Error {
  status: number
  /** レスポンス本文（409 の existingId などを読むため） */
  data: Record<string, unknown>
  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.data = data
  }
}

const ADMIN_TOKEN_KEY = 'fv_admin_token'

/** ログインで発行されたセッショントークン（"s1.<期限unix秒>.<署名>"）の期限。それ以外は null */
function sessionExpiry(token: string): number | null {
  const m = /^s1\.(\d+)\./.exec(token)
  return m ? Number(m[1]) * 1000 : null
}

/**
 * 管理者のトークン。
 * - ID/パスワードのログインで発行されたセッション（期限付き・1か月）は localStorage に保存し、ブラウザを閉じても残す
 * - ADMIN_TOKEN そのもの（期限なし）は漏れたときの影響が大きいので sessionStorage（タブを閉じると消える）
 * 期限切れのセッションは読み出し時に消す。
 */
export function getAdminToken(): string {
  try {
    const persisted = localStorage.getItem(ADMIN_TOKEN_KEY)
    if (persisted) {
      const exp = sessionExpiry(persisted)
      if (exp !== null && exp > Date.now()) return persisted
      localStorage.removeItem(ADMIN_TOKEN_KEY)
    }
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setAdminToken(token: string) {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    sessionStorage.removeItem(ADMIN_TOKEN_KEY)
    if (!token) return
    if (sessionExpiry(token) !== null) localStorage.setItem(ADMIN_TOKEN_KEY, token)
    else sessionStorage.setItem(ADMIN_TOKEN_KEY, token)
  } catch {
    /* ストレージが使えない環境では保存しない */
  }
}

/** 同時視聴の部屋（一覧用） */
export interface WatchRoomSummary {
  id: string
  service: 'unext' | 'hulu' | 'prime'
  title: string
  episode: number
  members: number
  phase: 'waiting' | 'playing' | 'paused' | 'ended'
  /** 再生位置（秒） */
  position: number
}

async function request<T>(path: string, init: RequestInit & { admin?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (init.admin) headers.set('Authorization', `Bearer ${getAdminToken()}`)
  const res = await fetch(`/api${path}`, { ...init, headers, credentials: 'same-origin' })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  // JSON 以外（Functions が止まって SPA の index.html が 200 で返る等）を正常データとして扱うと、
  // 画面側で works.length などが undefined になり全体が真っ白になる。接続エラーとして扱う
  if (data === null) {
    throw new ApiError(res.ok ? 503 : res.status, 'サーバーに接続できません。しばらくしてから再度お試しください', {})
  }
  // 管理APIで認証に失敗した（期限切れ・ADMIN_TOKEN の変更など）ら、保存しているトークンを捨てる
  if (init.admin && res.status === 401) setAdminToken('')
  if (!res.ok) throw new ApiError(res.status, data.error ?? `エラーが発生しました (${res.status})`, data)
  return data as T
}

export const api = {
  /** 同時視聴。部屋の中のやりとりは WebSocket（components/watch/useWatchRoom.ts） */
  watch: {
    rooms: () => request<{ rooms: WatchRoomSummary[]; maxRooms: number; maxMembers: number }>('/watch/rooms'),
    /** 貼られたリンクの作品名。unknown は確かめられないサービス・読み取れなかったとき */
    link: (input: { service: string; url: string }) =>
      request<{ status: 'ok' | 'missing' | 'unknown'; title: string; query: string }>('/watch/link', { method: 'POST', body: JSON.stringify(input) }),
    create: (input: { service: string; workId: number; episode: number; url: string; skipOp: boolean; confirmed: boolean }) =>
      request<{ id: string; hostToken: string }>('/watch/rooms', { method: 'POST', body: JSON.stringify(input) }),
    /** 未登録の人の名前が使えるか（使えなければ理由をエラーで返す） */
    checkName: (name: string) => request<{ name: string }>('/watch/name', { method: 'POST', body: JSON.stringify({ name }) }),
  },
  /** noMedia: 動画・画像がどちらも未設定の作品だけ（管理画面用）。minYear: 放送年がこの年以降の作品だけ */
  listWorks(params: { q?: string; tags?: number[]; sort?: WorkSort; page?: number; noMedia?: boolean; minYear?: number; perPage?: number }) {
    const sp = new URLSearchParams()
    if (params.perPage) sp.set('perPage', String(params.perPage))
    if (params.q) sp.set('q', params.q)
    params.tags?.forEach((t) => sp.append('tag', String(t)))
    if (params.sort) sp.set('sort', params.sort)
    if (params.page && params.page > 1) sp.set('page', String(params.page))
    if (params.noMedia) sp.set('media', 'none')
    if (params.minYear) sp.set('minYear', String(params.minYear))
    return request<WorkList>(`/works?${sp}`)
  },
  getWork: (id: number) => request<Work>(`/works/${id}`),
  createWork: (input: NewWorkInput) => request<Work>('/works', { method: 'POST', body: JSON.stringify(input) }),
  /** 既存のタグを付ける（tagId）／新しいタグを作って付ける（name + kind）／放送時期タグを付ける（seasonYear + season） */
  addWorkTag: (workId: number, input: { tagId: number } | { name: string; kind: TagKind } | SeasonInput) =>
    request<{ tags: Tag[] }>(`/works/${workId}/tags`, { method: 'POST', body: JSON.stringify(input) }),
  removeWorkTag: (workId: number, tagId: number) =>
    request<{ tags: Tag[] }>(`/works/${workId}/tags/${tagId}`, { method: 'DELETE' }),
  listWorkEdits: (workId: number) => request<{ edits: WorkEdit[] }>(`/works/${workId}/edits`),
  getMyVote: (id: number) => request<{ myVote: MyVote | null }>(`/works/${id}/my-vote`),
  vote: (id: number, choice: Choice) =>
    request<{ tally: Tally; myVote: MyVote | null }>(`/works/${id}/vote`, {
      method: 'PUT',
      body: JSON.stringify({ choice }),
    }),
  unvote: (id: number) =>
    request<{ tally: Tally; myVote: MyVote | null }>(`/works/${id}/vote`, { method: 'DELETE' }),
  getMyPrediction: (id: number) => request<{ prediction: MyPrediction | null }>(`/works/${id}/my-prediction`),
  predict: (id: number, willAnnounce: boolean) =>
    request<{ prediction: MyPrediction; counts: PredictionCounts }>(`/works/${id}/prediction`, {
      method: 'PUT',
      body: JSON.stringify({ willAnnounce }),
    }),
  getActivity: () => request<{ items: Activity[] }>('/activity'),
  getTagSummary: (id: number) => request<TagSummary>(`/tags/${id}/summary`),
  getPeopleIndex: (kind: 'voice' | 'studio') => request<PeopleIndex>(`/people/index?kind=${kind}`),
  getPerson: (kind: 'voice' | 'studio', name: string, page = 1) =>
    request<Person>(`/people?kind=${kind}&name=${encodeURIComponent(name)}${page > 1 ? `&page=${page}` : ''}`),
  getFinales: () => request<{ ended: FinaleWork[]; upcoming: FinaleWork[] }>('/finales'),
  getSequels: () => request<{ sequels: SequelAchievement[] }>('/sequels'),
  listTags: () => request<{ tags: Tag[] }>('/tags'),
  getRanking: (kind: 'sequel' | 'complete', season?: string) =>
    request<Ranking>(`/rankings?kind=${kind}${season ? `&season=${season}` : ''}`),
  getVoiceRanking: (year: number) => request<VoiceRanking>(`/rankings/voice-actors?year=${year}`),
  /** ランキングのある最新の年 */
  getVoiceRankingLatest: () => request<VoiceRanking>('/rankings/voice-actors'),
  getPopularRanking: () => request<PopularRanking>('/rankings/popular'),
  /** 作品ページを見たことを記録する（よく見られている作品のランキング用。失敗しても何もしない） */
  recordView: (workId: number) => request<void>(`/works/${workId}/view`, { method: 'POST' }).catch(() => undefined),

  /** workId が 0 なら雑談掲示板（作品に紐づかないトピック） */
  listThreads: (workId: number, sort: ThreadSort = 'active', page = 1) =>
    request<{ threads: ThreadSummary[]; total: number; page: number; perPage: number }>(
      `${threadsPath(workId)}?sort=${sort}&page=${page}`,
    ),
  createThread: (workId: number, input: { title: string; body: string; name: string; imagePublicId?: string }) =>
    request<{ thread: ThreadSummary; post: Post }>(threadsPath(workId), {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  getThread: (id: number) => request<ThreadDetail>(`/threads/${id}`),
  listPosts: (threadId: number, params: { page?: number; sort?: PostSort; replyTo?: number }) => {
    const sp = new URLSearchParams()
    if (params.replyTo) sp.set('replyTo', String(params.replyTo))
    if (params.sort && params.sort !== 'asc') sp.set('sort', params.sort)
    if (params.page && params.page > 1) sp.set('page', String(params.page))
    return request<{ posts: Post[]; total: number; page: number; perPage: number }>(`/threads/${threadId}/posts?${sp}`)
  },
  getPost: (threadId: number, no: number) => request<Post>(`/threads/${threadId}/posts/${no}`),
  createPost: (threadId: number, input: { body: string; name: string; imagePublicId?: string }) =>
    request<{ post: Post }>(`/threads/${threadId}/posts`, { method: 'POST', body: JSON.stringify(input) }),
  myReactions: (threadId: number) => request<MyReactions>(`/threads/${threadId}/my-reactions`),
  react: (postId: number, value: Reaction | null) =>
    request<{ plus: number; minus: number; myReaction: Reaction | null }>(`/posts/${postId}/reaction`, {
      method: value ? 'PUT' : 'DELETE',
      body: value ? JSON.stringify({ value }) : undefined,
    }),
  reportPost: (postId: number, reason: string) =>
    request<void>(`/posts/${postId}/report`, { method: 'POST', body: JSON.stringify({ reason }) }),
  sendContact: (input: { category: ContactCategory; name: string; email: string; targetUrl: string; body: string }) =>
    request<void>('/contact', { method: 'POST', body: JSON.stringify(input) }),

  auth: {
    me: () => request<{ user: User | null }>('/me'),
    config: () => request<{ turnstileSiteKey: string }>('/auth/config'),
    register: (input: { username: string; password: string; passwordConfirm: string; turnstileToken: string }) =>
      request<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    login: (username: string, password: string) =>
      request<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    logout: () => request<void>('/auth/logout', { method: 'POST' }),
    /** 外部の画像URL（{ iconUrl }。空でアイコンを外す）か、アップロードした画像（{ iconPublicId }）をアイコンにする */
    setIcon: (input: { iconUrl: string } | { iconPublicId: string }) =>
      request<{ user: User }>('/me/icon', { method: 'PUT', body: JSON.stringify(input) }),
    iconUploadSignature: () => request<IconUploadSignature>('/me/icon/upload', { method: 'POST' }),
  },
  me: {
    votes: (page = 1) => request<Paged & { votes: MyVoteItem[] }>(`/me/votes?page=${page}`),
    posts: (page = 1) => request<Paged & { posts: MyPostItem[] }>(`/me/posts?page=${page}`),
    predictions: (page = 1) =>
      request<Paged & { predictions: MyPredictionItem[]; stats: PredictionStats }>(`/me/predictions?page=${page}`),
    notifications: (page = 1) => request<Paged & { notifications: Notification[] }>(`/me/notifications?page=${page}`),
    unread: () => request<{ unread: number }>('/me/notifications/unread'),
    markRead: (input: { all: true } | { ids: number[] }) =>
      request<void>('/me/notifications/read', { method: 'POST', body: JSON.stringify(input) }),
    settings: () => request<NotifySettings>('/me/settings'),
    saveSettings: (input: Partial<Pick<NotifySettings, 'pushReply' | 'pushSequel'>>) =>
      request<NotifySettings>('/me/settings', { method: 'PUT', body: JSON.stringify(input) }),
    pushKey: () => request<{ enabled: boolean; publicKey: string }>('/push/key'),
    subscribePush: (sub: PushSubscriptionJSON) => request<void>('/me/push', { method: 'POST', body: JSON.stringify(sub) }),
    unsubscribePush: (endpoint: string) => request<void>('/me/push', { method: 'DELETE', body: JSON.stringify({ endpoint }) }),
  },
  billing: {
    /** 受付状況と価格（ログイン不要） */
    plan: () => request<Pick<SubscriptionInfo, 'enabled' | 'price'>>('/billing/plan'),
    subscription: () => request<SubscriptionInfo>('/me/subscription'),
    /** Stripe の決済ページのURL */
    checkout: () => request<{ url: string }>('/billing/checkout', { method: 'POST' }),
    /** Stripe の顧客ポータル（解約・カード変更・領収書）のURL */
    portal: () => request<{ url: string }>('/billing/portal', { method: 'POST' }),
    /** 決済ページから戻ったときに Stripe から状態を取り直す */
    sync: () => request<SubscriptionInfo>('/billing/sync', { method: 'POST' }),
  },

  admin: {
    login: (username: string, password: string) =>
      request<{ token: string; expiresAt: string }>('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    check: () => request<{ ok: boolean }>('/admin/check', { admin: true }),
    createTag: (name: string, kind: TagKind) =>
      request<Tag>('/admin/tags', { method: 'POST', body: JSON.stringify({ name, kind }), admin: true }),
    deleteTag: (id: number) => request<void>(`/admin/tags/${id}`, { method: 'DELETE', admin: true }),
    attachTag: (workId: number, tagId: number) =>
      request<{ tags: Tag[] }>(`/admin/works/${workId}/tags/${tagId}`, { method: 'PUT', admin: true }),
    detachTag: (workId: number, tagId: number) =>
      request<{ tags: Tag[] }>(`/admin/works/${workId}/tags/${tagId}`, { method: 'DELETE', admin: true }),
    watchReports: () => request<{ reports: WatchReportItem[]; rooms: WatchRoomSummary[] }>('/admin/watch/reports', { admin: true }),
    resolveWatchReport: (id: number) => request<void>(`/admin/watch/reports/${id}/resolve`, { method: 'PUT', admin: true }),
    closeWatchRoom: (id: string) => request<void>(`/admin/watch/rooms/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true }),
    listReports: () => request<{ reports: ReportItem[] }>('/admin/reports', { admin: true }),
    resolveReports: (postId: number) =>
      request<void>(`/admin/posts/${postId}/reports/resolve`, { method: 'PUT', admin: true }),
    deletePost: (postId: number) => request<void>(`/admin/posts/${postId}`, { method: 'DELETE', admin: true }),
    deleteThread: (threadId: number) => request<void>(`/admin/threads/${threadId}`, { method: 'DELETE', admin: true }),
    listContacts: () => request<{ contacts: ContactItem[] }>('/admin/contacts', { admin: true }),
    listEdits: () => request<{ edits: WorkEdit[] }>('/admin/edits', { admin: true }),
    revertEdit: (id: number) => request<{ reverted: number }>(`/admin/edits/${id}/revert`, { method: 'POST', body: '{}', admin: true }),
    revertEditor: (id: number) =>
      request<{ reverted: number }>(`/admin/edits/${id}/revert-editor`, { method: 'POST', body: '{}', admin: true }),
    pendingWorks: () => request<{ works: Work[] }>('/admin/works/pending', { admin: true }),
    updateWork: (
      id: number,
      patch: { approved?: boolean; locked?: boolean; removeMedia?: boolean; youtubeUrl?: string; imageUrl?: string },
    ) =>
      request<Work>(`/admin/works/${id}`, { method: 'PATCH', body: JSON.stringify(patch), admin: true }),
    deleteWork: (id: number) => request<void>(`/admin/works/${id}`, { method: 'DELETE', admin: true }),
    listSequels: () => request<{ sequels: SequelAchievement[] }>('/admin/sequels', { admin: true }),
    createSequel: (input: { baseWorkId: number; sequelWorkId?: number; note?: string }) =>
      request<{ id: number }>('/admin/sequels', { method: 'POST', body: JSON.stringify(input), admin: true }),
    deleteSequel: (id: number) => request<void>(`/admin/sequels/${id}`, { method: 'DELETE', admin: true }),
    resolveContact: (id: number) => request<void>(`/admin/contacts/${id}/resolve`, { method: 'PUT', admin: true }),
  },
}
