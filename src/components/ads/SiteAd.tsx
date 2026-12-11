import CloseIcon from '@mui/icons-material/Close'
import { Box, Card, IconButton, useMediaQuery, type Theme } from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { pickCreative, type AdBanner } from '../../lib/adCreatives'
import { afterPageLoad } from '../../lib/afterPageLoad'
import { useShowAds } from '../../lib/ads'
import { useRetro } from '../../lib/styleMode'
import { TitleBar } from '../Retro'

/** PCとして扱う幅（lg以上）。それより狭い幅（スマホ・タブレット）は画面の一番下に横長のバナーを出す */
function useWide() {
  return useMediaQuery((t: Theme) => t.breakpoints.up('lg'), { noSsr: true })
}

/** ページの読み込みが終わってから true（広告の画像で表示の速さの評価を下げないように） */
function useLoaded() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => afterPageLoad(() => setLoaded(true)), [])
  return loaded
}

/** ページを移るたびに、広告の候補から1つをランダムに選ぶ */
function useCreative() {
  const { pathname } = useLocation()
  // pathname は選び直すきっかけとしてだけ使う
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => pickCreative(), [pathname])
}

function Banner({ ad }: { ad: AdBanner }) {
  return (
    <>
      <a href={ad.href} target="_blank" rel="nofollow sponsored noopener" style={{ display: 'block', lineHeight: 0 }}>
        <img src={ad.img} width={ad.width} height={ad.height} alt={ad.alt} style={{ border: 'none', display: 'block' }} />
      </a>
      <img src={ad.pixel} width={1} height={1} alt="" aria-hidden style={{ border: 'none', position: 'absolute' }} />
    </>
  )
}

/**
 * 下へスクロールしている間は true（広告を画面の外へ下げる）。上へ戻したとき・ページの先頭と末尾では false（広告を出す）。
 * 本文を読み進めている間は広告が視界を遮らず、戻ろうとしたときだけ見える。
 */
function useHiddenWhileScrollingDown(enabled: boolean) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let lastY = window.scrollY
    let ticking = false
    const update = () => {
      ticking = false
      const y = window.scrollY
      const atTop = y < 80
      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40
      if (atTop || atEnd) setHidden(false)
      // 指の小さなぶれ（数px）では切り替えない
      else if (y - lastY > 8) setHidden(true)
      else if (lastY - y > 8) setHidden(false)
      else return
      lastY = y
    }
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [enabled])
  return hidden
}

/** iPhone のホームバーなどに重ならないよう、画面下の安全領域の分も空ける */
const SAFE_BOTTOM = 'env(safe-area-inset-bottom, 0px)'

/**
 * スマホ・タブレット用: 画面の一番下に固定して出すバナー（320x50 など）。
 * 下へスクロールしている間は引っ込め、上へ戻したときにまた出す。
 * ページの末尾（フッター）が広告に隠れないよう、同じ高さの余白もページの最後に入れる。
 */
export function BottomAd() {
  const wide = useWide()
  const show = useShowAds()
  const loaded = useLoaded()
  const ad = useCreative()
  const retro = useRetro()
  const active = !wide && show && loaded && !!ad
  const hidden = useHiddenWhileScrollingDown(active)
  if (!active || !ad) return null
  return (
    <>
      <Box aria-hidden sx={{ height: `calc(${ad.sp.height}px + ${SAFE_BOTTOM})` }} />
      <Box
        component="aside"
        aria-label="広告"
        sx={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: (t) => t.zIndex.appBar - 1,
          display: 'flex',
          justifyContent: 'center',
          bgcolor: 'background.paper',
          // レトロはカードと同じ太い黒線で区切る
          borderTop: retro ? 2 : 1,
          borderColor: 'divider',
          pb: SAFE_BOTTOM,
          transform: hidden ? 'translateY(calc(100% + 2px))' : 'none',
          transition: 'transform 0.25s ease',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
        // 引っ込めている間は読み上げ・キーボード操作の対象からも外す
        inert={hidden || undefined}
      >
        <Box sx={{ position: 'relative', height: ad.sp.height, overflow: 'hidden' }}>
          <Banner ad={ad.sp} />
        </Box>
      </Box>
    </>
  )
}

/** PC用: 画面の右下に固定して出すバナー（300x250 など）。閉じるとサイトを開き直す（再読み込みする）まで出さない */
export function FloatingAd() {
  const wide = useWide()
  const show = useShowAds()
  const loaded = useLoaded()
  const ad = useCreative()
  const [closed, setClosed] = useState(false)
  const retro = useRetro()
  if (!wide || !show || !loaded || !ad || closed) return null
  // レトロ: 作品カードと同じ、タイトルバー付きのウィンドウ（黒い太枠＋ハード影。× で閉じる）
  if (retro)
    return (
      <Card
        component="aside"
        aria-label="広告"
        sx={{
          position: 'fixed',
          right: 16,
          bottom: 16,
          zIndex: (t) => t.zIndex.appBar - 1,
          width: 'auto',
          borderRadius: 0,
        }}
      >
        <TitleBar onClose={() => setClosed(true)} closeLabel="広告を閉じる">
          <Box component="span" sx={{ bgcolor: 'primary.main', color: '#fff', px: 0.5, py: 0.25, mr: 0.75 }}>
            広告
          </Box>
          sponsor.exe
        </TitleBar>
        {/* 150x150 などタイトルバーより狭い素材は、ウィンドウの中央に置く */}
        <Box sx={{ position: 'relative', lineHeight: 0, display: 'flex', justifyContent: 'center' }}>
          <Banner ad={ad.pc} />
        </Box>
      </Card>
    )
  return (
    <Box
      component="aside"
      aria-label="広告"
      sx={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        zIndex: (t) => t.zIndex.appBar - 1,
        width: ad.pc.width,
        bgcolor: 'background.paper',
        boxShadow: 3,
        borderRadius: 1,
        overflow: 'hidden',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, height: 24, fontSize: 11, color: 'text.secondary' }}>
        広告
        <IconButton size="small" aria-label="広告を閉じる" onClick={() => setClosed(true)} sx={{ p: 0.25, mr: -0.5 }}>
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>
      <Box sx={{ position: 'relative' }}>
        <Banner ad={ad.pc} />
      </Box>
    </Box>
  )
}
