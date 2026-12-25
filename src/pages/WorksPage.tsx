import AddIcon from '@mui/icons-material/Add'
import SearchIcon from '@mui/icons-material/Search'
import FlagIcon from '@mui/icons-material/SportsScore'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  Link,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Fragment, useEffect, useState } from 'react'
import { Link as RouterLink, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TAG_KIND_LABEL, api, type Tag, type WorkList, type WorkSort } from '../api/client'
import { Cursor, Prompt, RankingBanner } from '../components/Retro'
import RecentActivity from '../components/RecentActivity'
import TopNews from '../components/TopNews'
import TagSummaryText from '../components/TagSummaryText'
import LoungeCard from '../components/LoungeCard'
import PartyButton from '../components/watch/PartyButton'
import WorkCard from '../components/WorkCard'
import {
  TAG_MIN_WORKS,
  TOP_HEADING,
  TOP_WORKS_PER_PAGE,
  TOP_LEAD,
  isSeasonName,
  POPULAR_PATH,
  POPULAR_TITLE,
  rankingPath,
  rankingTitle,
  voiceRankingPath,
  seasonLabelFromSlug,
  tagPageDescription,
  tagPageHeading,
  tagPageTitle,
  tagPath,
} from '../../edge/seo'
import NotFoundPage from './NotFoundPage'
import { takeInitialData, usePageMeta } from '../lib/pageMeta'
import { currentSeasonName, previousSeasonName, seasonNameLabel } from '../lib/season'
import { useMe } from '../lib/auth'
import { useRetro } from '../lib/styleMode'

/**
 * 並び替え欄の選択肢。onair = 今期、prev = 前期（どちらも日本時間の日付から自動判定）の作品だけをおすすめ順で出す
 */
type ListSort = WorkSort | 'onair' | 'prev'

const SORT_LABEL: Record<ListSort, string> = {
  onair: '放送中',
  prev: '前期',
  recommended: 'おすすめ順',
  new: '新しい順',
  popular: '人気順',
  votes: '投票数順',
  sequel: '続編希望順',
}

/**
 * 並び替えの既定。条件なしのトップは「放送中」、検索・タグ絞り込み・タグ別のページは全期間の「おすすめ順」
 * （過去の時期のページや検索で、今期の作品に絞られて何も出ないのを防ぐ）
 */
function defaultSort(baseTagId: number | undefined, q: string, tagIds: number[]): ListSort {
  return !baseTagId && !q && tagIds.length === 0 ? 'onair' : 'recommended'
}

/**
 * 作品一覧。トップ（/）と、タグ別のページ（/season/2026-autumn・/tags/123。baseTagId にそのタグ）で使う。
 * タグ1つだけの一覧はタグ別のページのURLにし、検索語や2つ目以降のタグがあるときはトップに ?q=&tag= を付ける。
 */
export default function WorksPage({ baseTagId }: { baseTagId?: number }) {
  const [sp] = useSearchParams()
  const navigate = useNavigate()
  const q = sp.get('q') ?? ''
  const queryTagIds = sp.getAll('tag').map(Number).filter(Boolean)
  const tagIds = baseTagId ? [baseTagId, ...queryTagIds.filter((id) => id !== baseTagId)] : queryTagIds
  const explicitSort = sp.get('sort') as ListSort | null
  const sort = explicitSort || defaultSort(baseTagId, q, tagIds)
  const page = Number(sp.get('page') ?? 1)
  const retro = useRetro()
  const me = useMe()

  const tagsQuery = useQuery({ queryKey: ['tags'], queryFn: api.listTags })
  const allTags = tagsQuery.data?.tags ?? []
  const selectedTags = tagIds.map((id) => allTags.find((t) => t.id === id)).filter((t): t is Tag => !!t)
  // 「放送中」は今期、「前期」はそのひとつ前の放送時期タグで絞り込む（季節が変わると自動で次の時期のタグになる）
  const onAir = sort === 'onair' || sort === 'prev'
  const onAirLabel = seasonNameLabel(sort === 'prev' ? previousSeasonName() : currentSeasonName())
  const onAirTag = onAir ? allTags.find((t) => t.kind === 'season' && t.name === onAirLabel) : undefined
  const queryTags = onAirTag && !tagIds.includes(onAirTag.id) ? [...tagIds, onAirTag.id] : tagIds
  const apiSort: WorkSort = onAir ? 'recommended' : sort
  // トップ（検索・タグ絞り込みなし）は全ページの先頭に雑談掲示板のカードを置き、作品を3件多く出して行を揃える
  // （1ページ目だけ件数を変えると、2ページ目との境目で作品が重複・欠落するので全ページ同じにする）
  const showLounge = !baseTagId && !q && tagIds.length === 0
  const perPage = showLounge ? TOP_WORKS_PER_PAGE : undefined

  // Pages Functions がHTMLに埋め込んだ一覧（条件なし、またはタグ1つだけの1ページ目）。最初の1回だけ読む
  // トップは今期で絞った「放送中」、タグ別のページは「おすすめ順」の一覧が埋め込まれる（sort で区別）
  const isDefaultList = !q && page === 1 && !explicitSort && tagIds.length <= 1
  const matchesInitial = (d: { tag: number | null; sort?: ListSort }) =>
    isDefaultList && (d.sort ?? 'recommended') === sort && (d.tag === null ? tagIds.length === 0 : tagIds[0] === d.tag)
  const [initial] = useState(() =>
    takeInitialData<{ tag: number | null; sort?: ListSort; list: WorkList }>('fv-initial-works', matchesInitial),
  )
  const fromInitial = !!initial && matchesInitial(initial)

  const worksQuery = useQuery({
    queryKey: ['works', { q, tagIds: queryTags, sort: apiSort, page, perPage }],
    queryFn: () => api.listWorks({ q, tags: queryTags, sort: apiSort, page, perPage }),
    // 放送中・前期は、タグの一覧を読んで対象の時期のタグが分かってから取りに行く
    enabled: fromInitial || !onAir || !!onAirTag,
    placeholderData: keepPreviousData,
    initialData: fromInitial ? initial.list : undefined,
  })

  const update = (patch: { q?: string; tags?: number[]; sort?: ListSort; page?: number }) => {
    const nextQ = patch.q ?? q
    const nextTags = patch.tags ?? tagIds
    const nextDefault = defaultSort(undefined, nextQ, nextTags)
    // 検索したときは、並び替えを明示していなければ既定（全期間のおすすめ順）に戻す（今期だけを検索して何も出ないのを防ぐ）。
    // タグの付け外しやページ送りでは、いま表示している並び（放送中など）を保つ
    const nextSort = patch.sort ?? (patch.q !== undefined && patch.q !== q ? (explicitSort ?? nextDefault) : sort)
    const next = new URLSearchParams()
    if (nextQ) next.set('q', nextQ)
    // タグ1つだけ（検索語なし）ならタグ別のページへ。タグの一覧がまだ読めていなければトップの ?tag= のまま
    const single = !nextQ && nextTags.length === 1 ? allTags.find((t) => t.id === nextTags[0]) : undefined
    if (!single) nextTags.forEach((t) => next.append('tag', String(t)))
    if (nextSort !== nextDefault) next.set('sort', nextSort)
    // 条件が変わったら1ページ目に戻す
    if (patch.page !== undefined && patch.page > 1) next.set('page', String(patch.page))
    const qs = next.toString()
    navigate(`${single ? tagPath(single) : '/'}${qs ? `?${qs}` : ''}`)
  }

  // 以前のURL（/?tag=123）や、アプリ内の古いリンクから来たら、タグ別のページへ置き換える
  const legacySingle = !baseTagId && !q && queryTagIds.length === 1 ? allTags.find((t) => t.id === queryTagIds[0]) : undefined
  useEffect(() => {
    if (!legacySingle) return
    const next = new URLSearchParams(sp)
    next.delete('tag')
    const qs = next.toString()
    navigate(`${tagPath(legacySingle)}${qs ? `?${qs}` : ''}`, { replace: true })
  }, [legacySingle, sp, navigate])
  const data = worksQuery.data
  // タグ1つだけの一覧は「タグ別のアニメ一覧ページ」として検索に出す（functions/index.ts と同じ文言）
  const singleTag = !q && selectedTags.length === 1 ? selectedTags[0] : undefined
  usePageMeta({
    title: q
      ? `「${q}」の検索結果`
      : singleTag
        ? tagPageTitle(singleTag, data?.total)
        : selectedTags.length
          ? selectedTags.map((t) => t.name).join(' × ')
          : undefined,
    description: singleTag ? tagPageDescription(singleTag, data?.total) : undefined,
    // 作品が少ないタグのページは検索エンジンに載せない（edge/tagPage.ts と同じ条件）
    noindex: singleTag && data ? data.total < TAG_MIN_WORKS : undefined,
  })
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.perPage)) : 1
  // 放送時期のページ（/season/2026-autumn）なら、その時期のランキングへのリンクを出す
  const pageTag = baseTagId ? allTags.find((t) => t.id === baseTagId) : undefined
  const season = pageTag ? tagPath(pageTag).replace(/^\/season\//, '') : ''

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{
          gap: 2,
          alignItems: { sm: 'flex-end' },
          position: 'relative',
          // PCの細いウィンドウでは同時視聴のボタンも並ぶので、見出しの横に入りきらない。下に回す
          '@media (hover: hover) and (pointer: fine) and (min-width: 600px) and (max-width: 899.95px)': {
            '&&': { flexDirection: 'column', alignItems: 'stretch' },
          },
        }}
      >
      {/* minWidth: 0 … 最近の投票・書き込みの長い作品名（1行表示）で、この列が画面からはみ出さないように */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Prompt>{pageTag ? `ls ./tags/${pageTag.name}` : './vote --sequel-or-complete'}</Prompt>
        <Typography variant="h5" component="h1" sx={{ fontSize: { xs: 22, md: 28 }, lineHeight: 1.5 }}>
          {/* スマホで「それと／も」のように語の途中で折り返さないよう、句ごとにまとめる */}
          {(pageTag ? tagPageHeading(pageTag) : TOP_HEADING).split(' ').map((phrase, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              <Box component="span" sx={{ display: 'inline-block' }}>
                {phrase}
              </Box>
            </Fragment>
          ))}
          <Cursor />
        </Typography>
        {/* トップの説明文はPC幅（lg以上）では1行で見せる。タグページの文は長さが変わるので折り返しのまま */}
        <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: 13, whiteSpace: pageTag ? undefined : { lg: 'nowrap' } }}>
          {retro && '// '}
          {pageTag ? tagPageDescription(pageTag, data?.total) : TOP_LEAD}
        </Typography>
        {/* トップのPC幅では、ランキング・下のリンクの右の空きに最近の投票・書き込みを出す */}
        <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 3 }}>
        <Box sx={{ flexShrink: 0, maxWidth: '100%' }}>
        {(isSeasonName(season) || !baseTagId) && (
          // トップは4つを2列×2段に並べる（スマホは短い名前にして画面の幅に収める）。放送時期のページは2つを横に並べる
          <Box
            sx={
              baseTagId
                ? { display: 'flex', flexWrap: 'wrap', gap: 2, mt: 2, mb: 0.5 }
                : { display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(2, max-content)' }, gap: { xs: 1.5, sm: 2 }, mt: 2, mb: 0.5 }
            }
          >
            {(['sequel', 'complete'] as const).map((kind) => (
              <RankingBanner
                key={kind}
                to={rankingPath(kind, isSeasonName(season) ? season : undefined)}
                color={kind === 'sequel' ? 'primary' : 'secondary'}
                compact={!baseTagId}
              >
                {baseTagId ? (
                  rankingTitle(kind, isSeasonName(season) ? season : undefined)
                ) : (
                  <ShortLabel short={kind === 'sequel' ? '2期が見たい' : 'キレイに終わった'} long={rankingTitle(kind)} />
                )}
              </RankingBanner>
            ))}
            {/* 書き込みがなくても成り立つ自動集計のランキング（トップだけ） */}
            {!baseTagId && (
              <>
                <RankingBanner to={POPULAR_PATH} color="success" compact>
                  <ShortLabel short="よく見られている" long={POPULAR_TITLE} />
                </RankingBanner>
                <RankingBanner to={voiceRankingPath()} color="warning" compact>
                  <ShortLabel short="声優ランキング" long="出演作が多い声優ランキング" />
                </RankingBanner>
              </>
            )}
          </Box>
        )}
        {/* サポーター案内と最終回への入り口（トップだけ）。横に並べ、幅が足りないときだけ折り返す */}
        {!baseTagId && (
          <Stack direction="row" useFlexGap sx={{ mt: 1.5, columnGap: 2.5, rowGap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* ずれ（CLS）を防ぐため、ログイン状態の読み込み中も出しておき、サポーター本人のときだけ消す */}
            {!me?.premium && (
              <Link
                component={RouterLink}
                to="/supporter"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 13, color: 'text.secondary', minHeight: 24 }}
              >
                <StarRoundedIcon aria-hidden sx={{ fontSize: 18, color: '#F2B705' }} />
                サービス維持のため、良かったらサポートお願いします。
              </Link>
            )}
            {/* 最終回の直後に投票してもらうための入り口 */}
            <Link
              component={RouterLink}
              to="/finales"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 14, fontWeight: 700, minHeight: 24 }}
            >
              <FlagIcon aria-hidden sx={{ fontSize: 18 }} />
              今週最終回のアニメに投票しよう
            </Link>
          </Stack>
        )}
        </Box>
        {!baseTagId && <RecentActivity />}
        </Box>
      </Box>
      {/* トップのPC幅では、最近の投票・書き込みをページの右端まで広げるので、これらのボタンは見出しの行の右上に置く */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2.5,
          flexShrink: 0,
          alignSelf: { xs: 'flex-start', sm: 'auto' },
          ...(!baseTagId && { position: { lg: 'absolute' }, top: { lg: 0 }, right: { lg: 0 } }),
        }}
      >
        <PartyButton />
        <Button component={RouterLink} to="/works/new" variant="outlined" startIcon={<AddIcon />} sx={{ height: 44, flexShrink: 0 }}>
          作品を追加
        </Button>
      </Box>
      </Stack>

      {/* スマホ・タブレット: 検索 / タグ＋並び替え の2段、PC: 1段 */}
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 1.5, md: 2 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', md: 'minmax(0, 1fr) minmax(0, 1.4fr) auto' },
          '& > form': { gridColumn: { xs: '1 / -1', md: 'auto' } },
        }}
      >
        {/* key={q} で、URLの検索語が変わったら入力欄を作り直して同期する */}
        <SearchBox key={q} initial={q} onSearch={(v) => update({ q: v })} />
        <Autocomplete
          multiple
          size="small"
          sx={{ minWidth: 0 }}
          options={allTags}
          groupBy={(t) => TAG_KIND_LABEL[t.kind]}
          getOptionLabel={(t) => t.name}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          value={selectedTags}
          loading={tagsQuery.isLoading}
          onChange={(_, v) => update({ tags: v.map((t) => t.id) })}
          renderOption={(props, t) => {
            const { key, ...rest } = props
            return (
              <li key={key} {...rest}>
                <Box sx={{ flex: 1 }}>{t.name}</Box>
                <Typography variant="caption" color="text.secondary">
                  {t.workCount}
                </Typography>
              </li>
            )
          }}
          renderInput={(params) => (
            <TextField {...params} placeholder={selectedTags.length ? '' : 'タグで絞り込み'} />
          )}
        />
        <TextField
          select
          size="small"
          sx={{ width: { xs: 128, sm: 160 } }}
          // 名前は選択欄（role=combobox の要素）に付ける。外側の div に付けると ARIA の誤用になる
          slotProps={{ htmlInput: { 'aria-label': '並び替え' } }}
          value={sort}
          onChange={(e) => update({ sort: e.target.value as ListSort })}
        >
          {(Object.keys(SORT_LABEL) as ListSort[]).map((s) => (
            <MenuItem key={s} value={s}>
              {SORT_LABEL[s]}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {(q || selectedTags.length > 0) && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {q && <Chip label={`「${q}」`} onDelete={() => update({ q: '' })} />}
          {selectedTags.map((t) => (
            <Chip
              key={t.id}
              label={t.name}
              color="primary"
              variant="outlined"
              onDelete={() => update({ tags: tagIds.filter((id) => id !== t.id) })}
            />
          ))}
          {data && (
            <Typography variant="body2" color="text.secondary">
              {retro ? `=> ${data.total} hits` : `${data.total}件`}
            </Typography>
          )}
        </Stack>
      )}

      {worksQuery.isError && <Alert severity="error">{(worksQuery.error as Error).message}</Alert>}
      {/* 一覧がもう出ているとき（HTMLに埋め込まれた初期データ）は、タグ一覧の読み込み中でもスピナーを出さない。
          出すと一覧の上に差し込まれて消えるので、一覧全体が上下にずれる（Lighthouse の CLS） */}
      {!data && (worksQuery.isLoading || (onAir && tagsQuery.isLoading)) && (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {onAir && !tagsQuery.isLoading && !onAirTag && (
        <Alert severity="info">{onAirLabel}の作品はまだ登録されていません。</Alert>
      )}

      {data && data.works.length === 0 && (
        <Alert
          severity="info"
          action={
            <Button component={RouterLink} to="/works/new" color="inherit" size="small">
              作品を追加
            </Button>
          }
        >
          該当する作品がありません。見つからない作品は追加できます。
        </Alert>
      )}

      {data && data.works.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            // 画像付きのカードに合わせて画像なしのカードが縦に伸び、中に空白ができないよう、高さは揃えない
            alignItems: 'start',
            opacity: worksQuery.isPlaceholderData ? 0.6 : 1,
          }}
        >
          {/* トップ（検索・絞り込みなし）だけ、先頭に雑談掲示板の入口を置く */}
          {showLounge && <LoungeCard />}
          {data.works.map((w, i) => (
            // 1行目のカードは画面の一番上に出る（LCP）ので、遅延読み込みにせず優先して取りに行く。
            // PC幅では1行に3〜4枚並び、どれがLCPになるかは画像の届く順で変わるので、4枚目までを対象にする
            <WorkCard key={w.id} work={w} priority={i < 4} />
          ))}
        </Box>
      )}

      {pageCount > 1 && (
        <Pagination
          sx={{ alignSelf: 'center' }}
          count={pageCount}
          page={page}
          onChange={(_, p) => {
            update({ page: p })
            window.scrollTo({ top: 0 })
          }}
        />
      )}

      {pageTag && <TagSummaryText tag={pageTag} />}

      {/* 運営のお知らせ（トップだけ）。一覧の下なので、一覧の表示を遅らせない */}
      {!baseTagId && <TopNews />}
    </Stack>
  )
}

function SearchBox({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(String(new FormData(e.currentTarget).get('q') ?? '').trim())
      }}
    >
      <TextField
        fullWidth
        size="small"
        name="q"
        placeholder="作品名で検索"
        defaultValue={initial}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
      />
    </Box>
  )
}

/** /season/2026-autumn：URLの放送時期からタグを探して一覧を出す */
export function SeasonWorksPage() {
  const slug = useParams().slug ?? ''
  const label = seasonLabelFromSlug(slug)
  const tagsQuery = useQuery({ queryKey: ['tags'], queryFn: api.listTags })
  // タグの一覧を待たずに出せるよう、Pages Functions が埋め込んだ初期データのタグIDを先に使う
  const [initialTagId] = useState(peekInitialWorksTag)
  const tag = tagsQuery.data?.tags.find((t) => t.kind === 'season' && t.name === label)
  const id = tag?.id ?? (tagsQuery.data ? undefined : initialTagId)
  if (!label || (tagsQuery.data && !tag)) return <NotFoundPage />
  if (!id) return <Loading />
  return <WorksPage key={id} baseTagId={id} />
}

/** /tags/123：タグ別の一覧。放送時期タグなら /season/… に置き換える */
export function TagWorksPage() {
  const id = Number(useParams().id)
  const tagsQuery = useQuery({ queryKey: ['tags'], queryFn: api.listTags })
  const tag = tagsQuery.data?.tags.find((t) => t.id === id)
  if (!(id > 0) || (tagsQuery.data && !tag)) return <NotFoundPage />
  if (tag && tagPath(tag) !== `/tags/${id}`) return <Navigate to={tagPath(tag)} replace />
  return <WorksPage key={id} baseTagId={id} />
}

function Loading() {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
      <CircularProgress />
    </Box>
  )
}

/** 埋め込まれた初期データ（fv-initial-works）のタグIDを、消さずに読む（一覧の本体は WorksPage が読む） */
function peekInitialWorksTag(): number | undefined {
  try {
    const data = JSON.parse(document.getElementById('fv-initial-works')?.textContent ?? 'null') as { tag: number | null } | null
    return data?.tag ?? undefined
  } catch {
    return undefined
  }
}

/** スマホでは短い名前、タブレット・PCでは正式な名前を出す */
function ShortLabel({ short, long }: { short: string; long: string }) {
  return (
    <>
      <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
        {short}
      </Box>
      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
        {long}
      </Box>
    </>
  )
}
