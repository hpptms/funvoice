import { Box, Link, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink } from 'react-router-dom'
import { api, type Tag } from '../api/client'
import { tagPageHeading, tagSummarySegments } from '../../edge/seo'
import { useRetro } from '../lib/styleMode'

/** タグのページの一番下に出す紹介文（作品数・原作の内訳・制作会社・注目作）。一覧の下なので一覧の表示を遅らせない */
export default function TagSummaryText({ tag }: { tag: Tag }) {
  const retro = useRetro()
  const { data } = useQuery({ queryKey: ['tagSummary', tag.id], queryFn: () => api.getTagSummary(tag.id), staleTime: 10 * 60_000 })
  const lines = data ? tagSummarySegments(tag, data) : []
  if (!lines.length) return null
  return (
    <Box component="section" sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700, mb: 0.5 }}>
        {retro ? `[${tagPageHeading(tag).replace(/一覧$/, '')}について]` : `${tagPageHeading(tag).replace(/一覧$/, '')}について`}
      </Typography>
      {lines.map((line, i) => (
        <Typography key={i} color="text.secondary" sx={{ fontSize: 14, lineHeight: 1.8, overflowWrap: 'anywhere' }}>
          {line.map((x, j) =>
            x.href ? (
              <Link key={j} component={RouterLink} to={x.href} color="inherit" sx={{ textDecorationStyle: 'dotted', textUnderlineOffset: 3 }}>
                {x.text}
              </Link>
            ) : (
              <span key={j}>{x.text}</span>
            ),
          )}
        </Typography>
      ))}
    </Box>
  )
}
