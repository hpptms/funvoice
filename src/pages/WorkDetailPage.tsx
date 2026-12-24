import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  type Theme,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Fragment, useState, type ReactNode } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import {
  CHOICE_LABEL,
  MEDIA_LABEL,
  api,
  getAdminToken,
  type Choice,
  type MyVote,
  type Work,
} from '../api/client'
import ThreadSection from '../components/bbs/ThreadSection'
import AdminMediaEditor from '../components/works/AdminMediaEditor'
import AdminSequelForm from '../components/works/AdminSequelForm'
import EmbedCode from '../components/works/EmbedCode'
import SequelNotifyPrompt from '../components/works/SequelNotifyPrompt'
import SequelSection from '../components/works/SequelSection'
import EditHistory from '../components/works/EditHistory'
import RelatedWorks from '../components/works/RelatedWorks'
import ShareButtons from '../components/works/ShareButtons'
import TagEditor from '../components/works/TagEditor'
import WorkMedia from '../components/works/WorkMedia'
import { Prompt, Window } from '../components/Retro'
import VoteTally from '../components/VoteTally'
import {
  broadcastDateLabel,
  broadcastTimeLabel,
  daysSinceJst,
  isPast,
  personLinkable,
  personPath,
  rankingPath,
  rankingTitle,
  sequelPhrase,
  sequelQuestion,
  tagPath,
  workPageDescription,
  workPageTitle,
  yearsSinceSeason,
} from '../../edge/seo'
import { takeInitialWork, usePageMeta } from '../lib/pageMeta'
import { useRecordWorkView } from '../lib/workView'
import { useRetro } from '../lib/styleMode'
import { safeHttpUrl } from '../lib/text'

/** これより票が少ない間は、Annictの記録数を添えて投票を呼びかける */
const FEW_VOTES = 10
/** Annictの記録がこれ未満の作品は数字を出さない（少ない数字はかえって閑散と見える） */
const MIN_WATCHERS = 100

export default function WorkDetailPage() {
  const id = Number(useParams().id)
  const qc = useQueryClient()
  const key = ['work', id]
  const myVoteKey = ['work', id, 'my-vote']
  const isPhone = useMediaQuery((t: Theme) => t.breakpoints.down('sm'))
  const retro = useRetro()
  const prompt = retro ? '> ' : ''

  // 作品データは誰が見ても同じ（Cloudflareでキャッシュ）。「自分の票」だけ別に取りに行く
  const workQuery = useQuery({
    queryKey: key,
    queryFn: () => api.getWork(id),
    enabled: id > 0,
    initialData: () => takeInitialWork(id),
  })
  const myVoteQuery = useQuery({ queryKey: myVoteKey, queryFn: () => api.getMyVote(id), enabled: id > 0 })
  const myVote = myVoteQuery.data?.myVote ?? null
  // 今この画面で投票した（シェアの案内を出す）
  const [justVoted, setJustVoted] = useState(false)

  const voteMutation = useMutation({
    mutationFn: (choice: Choice | null) => (choice ? api.vote(id, choice) : api.unvote(id)),
    onSuccess: (res) => {
      qc.setQueryData<Work>(key, (old) => old && { ...old, tally: res.tally })
      qc.setQueryData<{ myVote: MyVote | null }>(myVoteKey, { myVote: res.myVote })
      qc.invalidateQueries({ queryKey: ['works'] })
      qc.invalidateQueries({ queryKey: ['me', 'votes'] })
      setJustVoted(!!res.myVote)
    },
  })

  const w = workQuery.data
  // 閲覧数（よく見られている作品のランキング用）。承認済みの作品だけ
  useRecordWorkView(w?.approved ? w.id : 0)
  usePageMeta({
    title: w ? workPageTitle(w) : undefined,
    description: w ? workPageDescription(w) : undefined,
    noindex: w ? !w.approved || w.indexable === false : undefined,
  })

  if (workQuery.isLoading)
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  if (workQuery.isError) return <Alert severity="error">{(workQuery.error as Error).message}</Alert>
  const work = workQuery.data
  if (!work) return null

  // 外部から取り込んだURLは http(s) だけをリンクにする（javascript: などによるXSS対策）
  const officialUrl = safeHttpUrl(work.officialSiteUrl)
  const wikipediaUrl = safeHttpUrl(work.wikipediaUrl)
  const seasonTag = work.tags.find((t) => t.kind === 'season')
  const years = yearsSinceSeason(work.seasonName)
  const phrase = sequelPhrase(work.title, work.media)
  const { sequel, complete } = work.tally.total
  const shareText = myVote
    ? `「${work.title}」の${phrase}、私は「${CHOICE_LABEL[myVote.choice]}」に投票しました！ いまの結果は 続編希望${sequel}票・キレイに終わった${complete}票`
    : `「${work.title}」の${phrase}、見たい？ それとも、キレイに終わった？ いまの結果は 続編希望${sequel}票・キレイに終わった${complete}票`
  const isSeason = /^\d{4}-(winter|spring|summer|autumn)$/.test(work.seasonName)
  const startLabel = broadcastDateLabel(work.broadcastStartedAt)
  // 作品データの表（放送情報 → スタッフ）
  const dataRows: [string, ReactNode][] = [
    ...(startLabel ? [[work.media === 'movie' ? '公開日' : '放送開始日', startLabel] as [string, string]] : []),
    ...((work.channels?.length ?? 0) > 0 ? [['放送・配信', (work.channels ?? []).join('、')] as [string, string]] : []),
    ...(work.titleEn && work.titleEn !== work.title ? [['英語タイトル', work.titleEn] as [string, string]] : []),
    // 制作会社は制作会社ページへのリンクにする
    ...groupStaff(work.staff ?? []).map(
      ([role, names]) =>
        [role, role === STUDIO_ROLE ? <PersonLinks key={role} kind="studio" names={names} /> : names.join('、')] as [string, ReactNode],
    ),
  ]
  const cast = work.cast ?? []
  // 最終回の前後（14日前〜7日後）は投票を呼びかける
  const finaleDays = work.lastBroadcastAt ? daysSinceJst(work.lastBroadcastAt) : null
  const finale =
    work.lastBroadcastAt && finaleDays !== null && finaleDays >= -7 && finaleDays <= 14
      ? { past: isPast(work.lastBroadcastAt), label: broadcastTimeLabel(work.lastBroadcastAt) }
      : null
  const rankText = work.seasonRank && isSeason ? `（${rankingTitle('sequel', work.seasonName)} ${work.seasonRank.rank}位）` : ''

  const voteButton = (choice: Choice, color: 'primary' | 'secondary') => {
    const selected = myVote?.choice === choice
    return (
      <ToggleButton
        value={choice}
        sx={{
          py: { xs: 1.75, sm: 2 },
          fontSize: { xs: 16, sm: 17 },
          whiteSpace: 'nowrap',
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: `${color}.main`, color: `${color}.contrastText` },
          '&:hover': { color: `${color}.main` },
        }}
      >
        {retro ? `${selected ? '[x]' : '[ ]'} ` : selected ? '✓ ' : ''}
        {CHOICE_LABEL[choice]}
      </ToggleButton>
    )
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Prompt>cat ./works/{work.id}</Prompt>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 24, md: 32 }, lineHeight: 1.4 }}>
          {work.title}
        </Typography>
        <Typography component="p" sx={{ mt: 0.5, color: 'text.secondary', fontSize: { xs: 14, md: 15 } }}>
          {retro && '// '}
          {sequelQuestion(work.title, work.media)}
        </Typography>
        {work.source === 'user' && (
          <Chip size="small" variant="outlined" label="ユーザーが追加した作品" sx={{ mt: 0.5 }} />
        )}
        <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap', color: 'text.secondary', fontSize: 13 }}>
          {seasonTag && (
            <Link component={RouterLink} to={tagPath(seasonTag)} color="inherit">
              {retro && 'season: '}
              {seasonTag.name}
              {years !== null && `（放送から約${years}年）`}
            </Link>
          )}
          {work.media && <span>{retro && 'media: '}{MEDIA_LABEL[work.media] ?? work.media}</span>}
          {work.episodesCount > 0 && <span>{retro ? `eps: ${work.episodesCount}` : `全${work.episodesCount}話`}</span>}
          {officialUrl && (
            <Link href={officialUrl} target="_blank" rel="noopener noreferrer" color="secondary">
              公式サイト <OpenInNewIcon sx={{ fontSize: 14, verticalAlign: 'middle' }} />
            </Link>
          )}
          {wikipediaUrl && (
            <Link href={wikipediaUrl} target="_blank" rel="noopener noreferrer" color="secondary">
              Wikipedia <OpenInNewIcon sx={{ fontSize: 14, verticalAlign: 'middle' }} />
            </Link>
          )}
        </Stack>
        {finale && (
          <Alert severity={finale.past ? 'success' : 'info'} sx={{ mt: 1.5 }}>
            {finale.past
              ? `${finale.label}に最終回を迎えました。見終わったら、続編を希望するか投票しよう！`
              : `まもなく最終回（${finale.label}の予定）。見届けたら投票しよう！`}
          </Alert>
        )}
        <BbsJumpButton workId={work.id} />
        <Box sx={{ mt: 2 }}>
          <WorkMedia work={work} />
        </Box>
      </Box>

      {/* スマホ・タブレット: 投票 → 集計 → 掲示板 の縦並び / PC: 左に投票と掲示板、右に集計（2行ぶん） */}
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
          gridTemplateRows: { md: 'auto 1fr' },
          alignItems: 'start',
        }}
      >
        <Window file="vote.exe" title="あなたの声">
          <ToggleButtonGroup
            exclusive
            fullWidth
            orientation={isPhone ? 'vertical' : 'horizontal'}
            value={myVote?.choice ?? null}
            disabled={voteMutation.isPending || myVoteQuery.isLoading}
            onChange={(_, v: Choice | null) => voteMutation.mutate(v)}
          >
            {voteButton('sequel', 'primary')}
            {voteButton('complete', 'secondary')}
          </ToggleButtonGroup>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
            {myVote
              ? `${prompt}「${CHOICE_LABEL[myVote.choice]}」に投票済み（${myVote.registered ? '登録ユーザー票' : '匿名票'}）。もう一度押すと取り消せます。`
              : `${prompt}1作品につき1票。あとから変更・取り消しもできます。`}
          </Typography>
          {voteMutation.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {(voteMutation.error as Error).message}
            </Alert>
          )}
          {justVoted && myVote && (
            <Box sx={{ mt: 2, p: 1.5, border: 1, borderColor: myVote.choice === 'sequel' ? 'primary.main' : 'secondary.main', borderRadius: retro ? 0 : 1 }}>
              <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14, mb: 1 }}>
                  {retro && '> '}投票しました！ シェアして{myVote.choice === 'sequel' ? '続編を応援する声' : 'みんなの声'}を広げませんか？
                </Typography>
                <Button size="small" color="inherit" onClick={() => setJustVoted(false)} aria-label="シェアの案内を閉じる" sx={{ minWidth: 0, px: 1, mt: -0.5 }}>
                  ×
                </Button>
              </Stack>
              <ShareButtons url={`${window.location.origin}/works/${work.id}`} text={`${shareText}${rankText}`} />
              <Button startIcon={<ForumOutlinedIcon />} color="secondary" onClick={scrollToBbs} sx={{ mt: 1, minHeight: 44 }}>
                感想を掲示板に書く（登録不要）
              </Button>
            </Box>
          )}
          {/* 続編がもうある作品では出さない */}
          {myVote?.choice === 'sequel' && !work.sequel?.works.length && <SequelNotifyPrompt />}
        </Window>

        <Window file="stats.log" title={`「${work.title}」${phrase}希望の声`} sx={{ gridColumn: { md: 2 }, gridRow: { md: '1 / span 2' } }}>
          <VoteTally tally={work.tally} />
          {/* 票が少ないうちは、Annictの記録数で「見ている人は多い作品」であることを示して最初の票を後押しする（少ない数字は逆効果なので出さない） */}
          {sequel + complete < FEW_VOTES && work.watchersCount >= MIN_WATCHERS && (
            <Typography sx={{ mt: 1.5, fontSize: 13 }}>
              {retro && '> '}
              <Link href="https://annict.com/" target="_blank" rel="noopener noreferrer" color="inherit">
                Annict
              </Link>
              で{work.watchersCount.toLocaleString('ja-JP')}人が記録している作品です。
              {sequel + complete === 0 ? '最初の声を届けませんか？' : 'あなたの声も届けませんか？'}
            </Typography>
          )}
          {work.seasonRank && isSeason && (
            <Typography sx={{ mt: 1.5, fontSize: 13 }}>
              {retro && '> '}
              <Link component={RouterLink} to={rankingPath('sequel', work.seasonName)} color="primary">
                {rankingTitle('sequel', work.seasonName)}
              </Link>
              ：{work.seasonRank.rank}位（{work.seasonRank.total}作品中）
            </Typography>
          )}
        </Window>

        {/* 掲示板は下の方にあると気づかれないので、投票のすぐ下に置く。scrollMarginTop は上に固定されるヘッダーの分 */}
        <Box id={BBS_ID} sx={{ scrollMarginTop: 72, minWidth: 0, gridColumn: { md: 1 }, gridRow: { md: 2 } }}>
          <ThreadSection workId={work.id} workTitle={work.title} />
        </Box>
      </Box>

      <Box>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
          {retro ? '> ' : ''}みんなにも聞いてみる（票の割合のカード画像付きで共有されます）
        </Typography>
        <ShareButtons url={`${window.location.origin}/works/${work.id}`} text={shareText} />
        <Box sx={{ mt: 1 }}>
          <EmbedCode work={work} />
        </Box>
      </Box>

      <SequelSection work={work} />

      {(dataRows.length > 0 || cast.length > 0 || (work.series?.length ?? 0) > 0) && (
        <Window file="data.txt" title="作品データ">
          {dataRows.length > 0 && <DataList rows={dataRows} />}
          {cast.length > 0 && (
            <Box sx={{ mt: dataRows.length > 0 ? 2.5 : 0 }}>
              <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                {retro ? '[キャスト・声優]' : 'キャスト・声優'}
              </Typography>
              <CastList cast={cast} />
            </Box>
          )}
          {work.series?.map((g) => (
            <Box key={g.name} sx={{ mt: dataRows.length > 0 || cast.length > 0 ? 2.5 : 0 }}>
              <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                {retro ? `[シリーズ: ${g.name}]` : `「${g.name}」シリーズ`}
              </Typography>
              <RelatedWorks works={g.works} currentId={work.id} showSeason />
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
            作品データ・キャスト・シリーズの情報：
            <Link href="https://annict.com/" target="_blank" rel="noopener noreferrer" color="inherit">
              Annict
            </Link>
          </Typography>
        </Window>
      )}

      <Window file="tags.txt" title="タグ">
        <TagEditor work={work} />
        <EditHistory workId={work.id} />
      </Window>

      {(work.seasonWorks?.length ?? 0) > 0 && seasonTag && (
        <Window file="season.txt" title={`同じ${seasonTag.name}のアニメ`}>
          <RelatedWorks works={work.seasonWorks ?? []} />
          <Link component={RouterLink} to={tagPath(seasonTag)} color="secondary" sx={{ display: 'inline-block', mt: 1.5, fontSize: 14 }}>
            {retro ? '> ' : ''}
            {seasonTag.name}のアニメをもっと見る
          </Link>
        </Window>
      )}
      {work.studioWorks && work.studioWorks.works.length > 0 && (
        <Window file="studio.txt" title={`${work.studioWorks.name}が制作したアニメ`}>
          <RelatedWorks works={work.studioWorks.works} showSeason />
          {personLinkable(work.studioWorks.name) && (
            <Link
              component={RouterLink}
              to={personPath('studio', work.studioWorks.name)}
              color="secondary"
              sx={{ display: 'inline-block', mt: 1.5, fontSize: 14 }}
            >
              {retro ? '> ' : ''}
              {work.studioWorks.name}制作のアニメをもっと見る
            </Link>
          )}
        </Window>
      )}
      {getAdminToken() && <AdminWorkControls work={work} />}
    </Stack>
  )
}

const BBS_ID = 'bbs'

function scrollToBbs() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(BBS_ID)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

/** 作品名の下の「掲示板へ」ボタン。トピックがあれば件数も出す（一覧は ThreadSection と同じ問い合わせを共有する） */
function BbsJumpButton({ workId }: { workId: number }) {
  const { data } = useQuery({ queryKey: ['threads', workId, 'active'], queryFn: () => api.listThreads(workId, 'active') })
  return (
    <Button variant="outlined" color="secondary" startIcon={<ForumOutlinedIcon />} onClick={scrollToBbs} sx={{ mt: 1.5, minHeight: 44 }}>
      この作品の掲示板で語る{data && data.total > 0 ? `（${data.total}件）` : ''}
    </Button>
  )
}

/** 管理者用: 承認（検索エンジンに載せる）・ロック・削除 */
function AdminWorkControls({ work }: { work: Work }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const update = useMutation({
    mutationFn: (patch: { approved?: boolean; locked?: boolean; removeMedia?: boolean }) => api.admin.updateWork(work.id, patch),
    // 管理APIの返す作品にはシリーズ等の追加情報が無いので、今の表示に重ねる
    onSuccess: (w) => qc.setQueryData<Work>(['work', work.id], (old) => (old ? { ...old, ...w } : w)),
  })
  const del = useMutation({
    mutationFn: () => api.admin.deleteWork(work.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['works'] })
      navigate('/')
    },
  })
  return (
    <Window file="sudo" title="管理者メニュー">
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button variant={work.approved ? 'outlined' : 'contained'} disabled={update.isPending} onClick={() => update.mutate({ approved: !work.approved })}>
          {work.approved ? '承認を取り消す（検索エンジンから外す）' : '承認する（検索エンジンに載せる）'}
        </Button>
        <Button variant="outlined" disabled={update.isPending} onClick={() => update.mutate({ locked: !work.locked })}>
          {work.locked ? 'タグ編集のロックを解除' : 'タグ編集をロック'}
        </Button>
        <Button
          color="error"
          variant="outlined"
          disabled={del.isPending}
          onClick={() => confirm(`「${work.title}」を削除しますか？投票・掲示板もすべて消えます。`) && del.mutate()}
        >
          作品を削除
        </Button>
      </Stack>
      {(update.isError || del.isError) && <Alert severity="error" sx={{ mt: 1 }}>{((update.error ?? del.error) as Error).message}</Alert>}
      <Divider sx={{ my: 2 }} />
      {/* key: 別の作品に移ったら入力欄を作り直す */}
      <AdminMediaEditor key={work.id} work={work} />
      <Divider sx={{ my: 2 }} />
      <AdminSequelForm key={`sequel-${work.id}`} work={work} />
    </Window>
  )
}

/** 見出し・内容の2列の表（スマホでは縦に並べる） */
function DataList({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '160px minmax(0, 1fr)' }, columnGap: 2, rowGap: 0.5 }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ color: 'text.secondary', fontSize: 13, mt: { xs: 0.75, sm: 0 } }}>
            {label}
          </Box>
          <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

const CAST_INITIAL = 12
const STUDIO_ROLE = 'アニメーション制作'

/** 声優・制作会社の名前を、それぞれの出演作・制作作品の一覧ページへのリンクにする */
function PersonLinks({ kind, names }: { kind: 'voice' | 'studio'; names: string[] }) {
  return (
    <>
      {names.map((n, i) => (
        <Fragment key={`${i}\u0000${n}`}>
          {i > 0 && '、'}
          {personLinkable(n) ? (
            <Link component={RouterLink} to={personPath(kind, n)} color="inherit" underline="always" sx={{ textDecorationStyle: 'dotted', textUnderlineOffset: 3 }}>
              {n}
            </Link>
          ) : (
            n
          )}
        </Fragment>
      ))}
    </>
  )
}

/** キャラクター名と声優名。多い作品は最初の数人だけ出して「すべて表示」で広げる */
function CastList({ cast }: { cast: { character: string; name: string }[] }) {
  const [open, setOpen] = useState(false)
  const shown = open ? cast : cast.slice(0, CAST_INITIAL)
  return (
    <>
      <Box
        component="dl"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) minmax(0, 1fr)', sm: '160px minmax(0, 1fr)' }, columnGap: 2, rowGap: 0.5 }}
      >
        {shown.map((c) => (
          <Box key={`${c.character}\u0000${c.name}`} sx={{ display: 'contents' }}>
            <Box component="dt" sx={{ color: 'text.secondary', fontSize: 13, overflowWrap: 'anywhere' }}>
              {c.character}
            </Box>
            <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
              <PersonLinks kind="voice" names={[c.name]} />
            </Box>
          </Box>
        ))}
      </Box>
      {cast.length > CAST_INITIAL && (
        <Button size="small" color="secondary" onClick={() => setOpen((v) => !v)} sx={{ mt: 0.5, px: 0 }}>
          {open ? '閉じる' : `すべて表示（${cast.length}人）`}
        </Button>
      )}
    </>
  )
}

/** 役職ごとに名前をまとめる（API は役職の順に並んでいる） */
function groupStaff(staff: { role: string; name: string }[]): [string, string[]][] {
  const out: [string, string[]][] = []
  for (const s of staff) {
    const last = out[out.length - 1]
    if (last && last[0] === s.role) last[1].push(s.name)
    else out.push([s.role, [s.name]])
  }
  return out
}
