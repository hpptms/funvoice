import GroupsIcon from '@mui/icons-material/Groups'
import { Box, Button } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { useRetro } from '../../lib/styleMode'
import { PIXEL_FONT } from '../../theme'

/** 同時視聴はPC専用なので、スマホ・タブレットでは出さない（WatchPartyPage と同じ条件。CSSだけで切り替えて表示のずれを防ぐ） */
const pcOnly = { display: 'none', '@media (hover: hover) and (pointer: fine)': { display: 'inline-flex' } } as const

/** 同時視聴（anime-party）への入り口。レトロは昔の個人サイト風にわざと派手に、シンプルはすっきり */
export default function PartyButton() {
  const retro = useRetro()
  if (!retro)
    return (
      <Button component={RouterLink} to="/anime-party" variant="contained" startIcon={<GroupsIcon />} sx={{ ...pcOnly, height: 44, flexShrink: 0 }}>
        アニメ同時視聴β
      </Button>
    )
  return (
    <Box
      component={RouterLink}
      to="/anime-party"
      sx={{
        ...pcOnly,
        '@keyframes fv-party-rainbow': { to: { backgroundPosition: '-280px 0, 0 0' } },
        '@keyframes fv-party-lamp': { '50%': { borderColor: '#fff200', outlineColor: '#ff0033' } },
        '@keyframes fv-party-new': { '50%': { transform: 'rotate(8deg) scale(1.18)' } },
        position: 'relative',
        flexShrink: 0,
        alignItems: 'center',
        height: 44,
        px: 1.5,
        whiteSpace: 'nowrap',
        fontFamily: PIXEL_FONT,
        fontSize: 18,
        lineHeight: 1,
        textDecoration: 'none',
        color: '#fff',
        // 虹色のどの色の上でも読めるよう、文字を黒で縁取る
        textShadow: '2px 0 #000, -2px 0 #000, 0 2px #000, 0 -2px #000, 2px 2px #000, -2px 2px #000, 2px -2px #000, -2px -2px #000, 4px 4px 0 #d0006f',
        // 電飾のように、内側と外側の点線の色を入れ替える
        border: '4px dotted #ff0033',
        outline: '3px solid #fff200',
        boxShadow: '6px 6px 0 #141414',
        backgroundImage: 'linear-gradient(90deg, #ff0040, #ff8a00, #ffe600, #00d42a, #00c8ff, #7a3cff, #ff00c8, #ff0040)',
        backgroundSize: '280px 100%',
        backgroundClip: 'border-box',
        // なめらかに動かさず、コマ送りにする。点滅は1秒に1回まで（速い点滅は体調に影響するため）
        animation: 'fv-party-rainbow 3s steps(14) infinite, fv-party-lamp 1.2s steps(1) infinite',
        '&:hover': { translate: '3px 3px', boxShadow: '3px 3px 0 #141414' },
        '&:focus-visible': { outline: '4px solid #0050ff' },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none', '& *': { animation: 'none !important' } },
      }}
    >
      ★アニメ同時視聴β★
      <Box
        component="span"
        aria-hidden
        sx={{
          position: 'absolute',
          top: -17,
          left: -14,
          px: 0.75,
          py: 0.375,
          bgcolor: '#fff200',
          color: '#e00000',
          border: '2px solid #e00000',
          fontSize: 13,
          textShadow: 'none',
          transform: 'rotate(-10deg)',
          animation: 'fv-party-new 1.2s steps(2) infinite',
        }}
      >
        NEW!
      </Box>
    </Box>
  )
}
