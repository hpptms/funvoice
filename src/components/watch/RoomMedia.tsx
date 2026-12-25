import { Box, Link, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { memo } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { api } from '../../api/client'
import { Window } from '../Retro'
import WorkCardMedia from '../works/WorkCardMedia'
import { ImageSource, YouTubeEmbed } from '../works/WorkMedia'

const useWork = (id: number) => useQuery({ queryKey: ['watch-work', id], queryFn: () => api.getWork(id), staleTime: 10 * 60_000 })

/** 部屋の中に小さく出す、作品のPVか紹介画像。どちらも登録されていない作品では何も出さない */
export const RoomMedia = memo(function RoomMedia({ workId, title, watching }: { workId: number; title: string; watching: boolean }) {
  const { data: work } = useWork(workId)
  if (!work || (!work.youtubeId && !work.image)) return null
  return (
    <Window title={work.youtubeId ? 'PV' : '紹介画像'} file="pv.mov">
      <Box sx={{ maxWidth: 320, mx: 'auto' }}>
        {work.youtubeId ? (
          // 視聴が始まったら（カウントダウンを含む）作り直して、再生中のPVを止める。本編と音が重ならないように
          <YouTubeEmbed key={watching ? 'watching' : 'idle'} id={work.youtubeId} title={title} />
        ) : (
          <>
            <Box component="img" src={work.image!.url} alt={`${title}の画像`} sx={{ display: 'block', maxWidth: '100%', maxHeight: 220, mx: 'auto' }} />
            {work.imageUrl && <ImageSource url={work.imageUrl} />}
          </>
        )}
        <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
          {/* 部屋から出てしまわないよう、別のタブで開く。権利についての案内も作品ページにある */}
          <Link component={RouterLink} to={`/works/${workId}`} target="_blank">
            作品ページを見る
          </Link>
        </Typography>
      </Box>
    </Window>
  )
})

/** 部屋の一覧に出す小さいサムネイル */
export function RoomThumb({ workId }: { workId: number }) {
  const { data: work } = useWork(workId)
  return <Box sx={{ width: 144, flexShrink: 0, aspectRatio: '16 / 9', bgcolor: 'action.hover', overflow: 'hidden' }}>{work && <WorkCardMedia work={work} pvMark={false} />}</Box>
}
