import { describe, expect, it } from 'vitest'
import {
  isRankingYear,
  loungeThin,
  voiceRankingPath,
  voiceRankingTitle,
  broadcastDateIso,
  broadcastDateLabel,
  castSummary,
  recentSeasonNames,
  rankingTitle,
  seasonLabelFromSlug,
  seasonSlug,
  sequelWord,
  tagPageDescription,
  tagPageHeading,
  tagPageTitle,
  tagSummarySegments,
  tagPath,
  workPageTitle,
  normalizeOgQuery,
  personLinkable,
  personPageDescription,
  personPageTitle,
  personPath,
  yearsSinceSeason,
} from '../../edge/seo'

describe('放送時期のURL', () => {
  it('タグ名とURLを相互に変換する', () => {
    expect(seasonSlug('2026年秋')).toBe('2026-autumn')
    expect(seasonSlug('2004年')).toBe('2004')
    expect(seasonSlug('放送時期不明')).toBeNull()
    expect(seasonLabelFromSlug('2026-autumn')).toBe('2026年秋')
    expect(seasonLabelFromSlug('2004')).toBe('2004年')
    expect(seasonLabelFromSlug('2026-fall')).toBeNull()
    expect(seasonLabelFromSlug('../etc')).toBeNull()
  })
  it('放送時期タグは /season/、それ以外は /tags/', () => {
    expect(tagPath({ id: 5, name: '2026年冬', kind: 'season' })).toBe('/season/2026-winter')
    expect(tagPath({ id: 6, name: '放送時期不明', kind: 'season' })).toBe('/tags/6')
    expect(tagPath({ id: 7, name: '少年ジャンプ', kind: 'source' })).toBe('/tags/7')
  })
})

describe('作品ページの文言', () => {
  // バックエンドの TestSequelWord と同じ例
  it.each([
    ['サムライ7', 'tv', '2期'],
    ['ぼっち・ざ・ろっく！', 'web', '2期'],
    ['進撃の巨人 Season 2', 'tv', '続編'],
    ['ダンジョン飯 第2期', 'tv', '続編'],
    ['Re:ゼロから始める異世界生活 2nd season', 'tv', '続編'],
    ['続・終物語', 'tv', '続編'],
    ['化物語 Part 2', 'tv', '続編'],
    ['ストライク・ザ・ブラッド II', 'ova', '続編'],
    ['魔法少女リリカルなのは A\'s II', 'tv', '続編'],
    ['Hawaii Five', 'tv', '2期'],
    ['君の名は。', 'movie', '続編'],
  ])('%s (%s) → %s', (title, media, want) => {
    expect(sequelWord(title, media)).toBe(want)
  })
  it('タイトルに「2期」と票数を入れる', () => {
    expect(workPageTitle({ title: 'サムライ7', media: 'tv', tally: { total: { sequel: 0, complete: 0 } } })).toBe(
      'サムライ7 2期（続編）希望の声｜みんなの評価と掲示板',
    )
    expect(workPageTitle({ title: '君の名は。', media: 'movie', tally: { total: { sequel: 12, complete: 3 } } })).toBe(
      '君の名は。 続編希望の声｜続編希望12票・みんなの評価',
    )
  })
  it('放送からの年数', () => {
    const now = new Date('2026-11-10T00:00:00Z')
    expect(yearsSinceSeason('2004-spring', now)).toBe(22)
    expect(yearsSinceSeason('2026-summer', now)).toBeNull()
    expect(yearsSinceSeason('unknown', now)).toBeNull()
  })
})

describe('ランキング', () => {
  it('バックエンドの RankingTitle と同じ見出し', () => {
    expect(rankingTitle('sequel')).toBe('2期が見たいアニメランキング')
    expect(rankingTitle('complete')).toBe('キレイに終わったアニメランキング')
    expect(rankingTitle('sequel', '2026-autumn')).toBe('2026年秋アニメ 続編希望ランキング')
    expect(rankingTitle('complete', '2025-winter')).toBe('2025年冬アニメ キレイに終わったランキング')
  })
  it('直近のシーズン（日本時間）', () => {
    expect(recentSeasonNames(3, new Date('2026-11-10T00:00:00Z'))).toEqual(['2026-autumn', '2026-summer', '2026-spring'])
    expect(recentSeasonNames(2, new Date('2025-12-31T16:00:00Z'))).toEqual(['2026-winter', '2025-autumn'])
  })
})

describe('SNS共有用の画像URL', () => {
  it('v などの余分なクエリはキャッシュのキーから外す', () => {
    expect(normalizeOgQuery('/api/og/works/21.png?v=3-2')).toBe('/api/og/works/21.png')
    expect(normalizeOgQuery('/api/og/works/21.png?v=1&x=2')).toBe('/api/og/works/21.png')
    expect(normalizeOgQuery('/api/og/rankings/sequel.png?season=2026-autumn&v=9')).toBe('/api/og/rankings/sequel.png?season=2026-autumn')
    expect(normalizeOgQuery('/api/og/rankings/sequel.png?season=evil')).toBe('/api/og/rankings/sequel.png')
    expect(normalizeOgQuery('/api/works?tag=1')).toBe('/api/works?tag=1')
  })
})

describe('キャスト・放送日', () => {
  it('説明文用に声優を重複なく2人まで並べる', () => {
    const cast = [
      { character: '猫猫', name: '悠木碧' },
      { character: '猫猫（幼少期）', name: '悠木碧' },
      { character: '壬氏', name: '大塚剛央' },
      { character: '高順', name: '小西克幸' },
    ]
    expect(castSummary(cast)).toBe('出演 悠木碧、大塚剛央')
    expect(castSummary([])).toBe('')
  })
  it('日本時間の RFC3339 から日付を取り出す', () => {
    expect(broadcastDateLabel('2026-10-02T23:00:00+09:00')).toBe('2026年10月2日')
    expect(broadcastDateIso('2026-10-02T23:00:00+09:00')).toBe('2026-10-02')
    expect(broadcastDateLabel(undefined)).toBe('')
    expect(broadcastDateIso('<script>')).toBe('')
  })
})

describe('声優・制作会社のページ', () => {
  it('URLは名前をエンコードし、スラッシュ入りや空・長すぎる名前はリンクしない', () => {
    expect(personPath('voice', '悠木碧')).toBe('/voice-actors/%E6%82%A0%E6%9C%A8%E7%A2%A7')
    expect(personPath('studio', 'A-1 Pictures')).toBe('/studios/A-1%20Pictures')
    expect(personLinkable('悠木碧')).toBe(true)
    expect(personLinkable('AC/DC')).toBe(false)
    expect(personLinkable(' ')).toBe(false)
    expect(personLinkable('a'.repeat(101))).toBe(false)
  })
  it('タイトルに作品数、説明文に人気の作品と役名を入れる', () => {
    expect(personPageTitle('voice', '悠木碧', 286)).toContain('悠木碧の出演アニメ一覧（286作品）')
    expect(personPageTitle('studio', 'OLM', 67)).toContain('OLM制作のアニメ一覧（67作品）')
    const d = personPageDescription('voice', '悠木碧', 2, [
      { title: 'A', watchersCount: 1, credit: 'X' },
      { title: 'B', watchersCount: 9, credit: 'Y、Z' },
    ])
    expect(d).toContain('「B」Y役、「A」X役')
    expect(d.length).toBeLessThanOrEqual(160)
  })
})

describe('タグのページの文言', () => {
  it('掲載誌・レーベルは「〜原作のアニメ一覧」にする', () => {
    expect(tagPageHeading({ name: '少年ジャンプ', kind: 'source' })).toBe('少年ジャンプ原作のアニメ一覧')
    expect(tagPageTitle({ name: '電撃文庫', kind: 'source' }, 150)).toBe('電撃文庫原作のアニメ一覧（150作品）｜アニメ化作品のみんなの評価・掲示板')
    expect(tagPageDescription({ name: '少年ジャンプ', kind: 'source' }, 406)).toContain('「少年ジャンプ」で連載・刊行された作品が原作のアニメ406作品')
  })
  it('原作の種類・オリジナル・ジャンルはそのまま', () => {
    expect(tagPageHeading({ name: '漫画原作', kind: 'source' })).toBe('漫画原作のアニメ一覧')
    expect(tagPageHeading({ name: 'オリジナルアニメ', kind: 'source' })).toBe('オリジナルアニメ一覧')
    expect(tagPageHeading({ name: 'バトル', kind: 'genre' })).toBe('バトルのアニメ一覧')
    expect(tagPageTitle({ name: 'バトル', kind: 'genre' })).toBe('バトルのアニメ一覧｜みんなの評価・掲示板')
  })
})

describe('タグのページの紹介文', () => {
  const sum = {
    total: 10,
    media: [{ name: 'tv', count: 8 }, { name: 'movie', count: 2 }],
    sources: [{ id: 4, name: '漫画原作', kind: 'source', count: 5 }, { id: 9, name: '小説原作', kind: 'source', count: 1 }],
    studios: [{ name: 'OLM', count: 3 }, { name: 'A/B', count: 2 }],
    topWorks: [{ id: 1, title: 'A' }],
  }
  const text = (lines: { text: string }[][]) => lines.map((l) => l.map((x) => x.text).join('')).join('\n')
  it('放送時期は作品数・形態・原作・制作会社・注目作を並べ、1作品だけの項目や「/」入りの名前は省く', () => {
    const lines = tagSummarySegments({ id: 23, name: '2026年秋', kind: 'season' }, sum)
    expect(text(lines)).toBe(
      '2026年秋のアニメは全10作品（TV 8・映画 2）。\n原作の内訳は漫画原作 5作品など。\n制作会社ではOLM（3作品）が多く手がけています。\n注目作は「A」など。',
    )
    expect(lines[2][1].href).toBe('/studios/OLM')
    expect(lines[3][1].href).toBe('/works/1')
  })
  it('原作・掲載誌のタグでは原作の内訳を出さない', () => {
    const lines = tagSummarySegments({ id: 1, name: '少年ジャンプ', kind: 'source' }, sum)
    expect(text(lines)).toContain('少年ジャンプ原作のアニメは全10作品')
    expect(text(lines)).not.toContain('原作の内訳')
  })
})

describe('中身の薄いページの判定と、自動集計のランキング', () => {
  it('雑談掲示板は返信のあるトピックが3件そろうまで noindex', () => {
    expect(loungeThin([])).toBe(true)
    expect(loungeThin([{ postCount: 1 }, { postCount: 2 }, { postCount: 5 }])).toBe(true)
    expect(loungeThin([{ postCount: 2 }, { postCount: 2 }, { postCount: 9 }])).toBe(false)
  })
  it('声優ランキングの年', () => {
    expect(isRankingYear('2026')).toBe(true)
    expect(isRankingYear('1995')).toBe(true)
    expect(isRankingYear('2026-autumn')).toBe(false)
    expect(isRankingYear('0202')).toBe(false)
    expect(isRankingYear(undefined)).toBe(false)
    expect(voiceRankingPath()).toBe('/ranking/voice-actors')
    expect(voiceRankingPath(2025)).toBe('/ranking/voice-actors/2025')
    expect(voiceRankingTitle(2025)).toBe('2025年 出演作が多い声優ランキング')
  })
})
