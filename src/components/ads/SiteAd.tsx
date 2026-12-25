import CloseIcon from '@mui/icons-material/Close'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import { Box, Card, IconButton, useMediaQuery, type Theme } from '@mui/material'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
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

/**
 * 広告のバナー。広告ブロッカーで画像の読み込みを止められた・リンクや画像を非表示にされたと分かったら onBlocked を呼ぶ。
 * （読み込み中なだけのときは呼ばない。通信が遅い人に本物の広告の代わりの案内を出してしまわないように）
 */
export function Banner({ ad, onBlocked }: { ad: AdBanner; onBlocked: () => void }) {
  const linkRef = useRef<HTMLAnchorElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const a = linkRef.current
    const img = imgRef.current
    const check = () => {
      if (!a || !img) return
      // ページから取り除かれた／CSSで隠された／画像の読み込みを止められた
      const removed = !a.isConnected || !img.isConnected
      const hiddenByCss = [a, img].some((el) => {
        const cs = getComputedStyle(el)
        return cs.display === 'none' || cs.visibility === 'hidden'
      })
      const failed = img.complete && img.naturalWidth === 0
      if (removed || hiddenByCss || failed) onBlocked()
    }
    return checkRepeatedly(check)
  }, [ad, onBlocked])
  return (
    <>
      <a ref={linkRef} href={ad.href} target="_blank" rel="nofollow sponsored noopener" style={{ display: 'block', lineHeight: 0 }}>
        <img
          ref={imgRef}
          src={ad.img}
          width={ad.width}
          height={ad.height}
          alt={ad.alt}
          onError={onBlocked}
          style={{ border: 'none', display: 'block' }}
        />
      </a>
      <img src={ad.pixel} width={1} height={1} alt="" aria-hidden style={{ border: 'none', position: 'absolute' }} />
    </>
  )
}

/**
 * 広告を表示できなかったとき（広告ブロッカーなど）に、広告と同じ場所・同じ大きさで出すサイト自身の案内。
 * 広告のない「サポーター」への案内にする（ブロッカーを使う人は広告が苦手なので、広告なしで応援する方法を伝える）。
 */
function HouseBanner({ width, height }: { width: number; height: number }) {
  const retro = useRetro()
  const wide = width >= 200 && height >= 120
  return (
    <Box
      component={RouterLink}
      to="/supporter"
      sx={{
        width,
        height,
        maxWidth: 'calc(100vw - 16px)',
        display: 'flex',
        flexDirection: wide ? 'column' : 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        alignContent: 'center',
        gap: wide ? 1 : 0.5,
        px: 1.5,
        textAlign: 'center',
        textDecoration: 'none',
        lineHeight: 1.35,
        ...(retro
          ? { bgcolor: '#141414', color: '#5fd38a' }
          : { background: (t) => `linear-gradient(135deg, ${t.vars!.palette.primary.main}, ${t.vars!.palette.secondary.main})`, color: '#fff' }),
      }}
    >
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 700, fontSize: wide ? 18 : 13 }}>
        <StarRoundedIcon aria-hidden sx={{ fontSize: wide ? 24 : 16, color: '#F2B705' }} />
        広告なしで応援する
      </Box>
      {wide && (
        <Box component="span" sx={{ fontSize: 13, opacity: 0.9 }}>
          月額のサポーターになると、サイト内の広告が表示されなくなります
        </Box>
      )}
      <Box
        component="span"
        sx={{
          fontSize: wide ? 14 : 12,
          fontWeight: 700,
          px: 1,
          py: 0.25,
          border: 1,
          borderColor: 'currentColor',
          borderRadius: retro ? 0 : 999,
        }}
      >
        サポーターについて ›
      </Box>
    </Box>
  )
}

/** 今の広告がブロックされたか。広告が選び直されたら（ページ移動）もう一度試す */
function useBlocked(adImg: string | undefined) {
  const [blockedImg, setBlockedImg] = useState<string>()
  const markBlocked = useMemo(() => () => setBlockedImg(adImg), [adImg])
  return { blocked: !!adImg && blockedImg === adImg, markBlocked }
}

/** ブロッカーの非表示ルールは少し遅れて当たることがあるので、すぐと、しばらく後に何度か確かめる */
function checkRepeatedly(check: () => void) {
  check()
  const timers = [1500, 3000, 6000, 10000].map((ms) => setTimeout(check, ms))
  return () => timers.forEach(clearTimeout)
}

/**
 * 広告の枠（aside）そのものが、広告ブロッカーに隠された・ページから取り除かれたかを見張る。
 * skip の間（自分で引っ込めて display: none にしている間）は確かめない。
 */
function useFrameBlocked(frameRef: React.RefObject<HTMLElement | null>, active: boolean, skip: boolean) {
  const [blocked, setBlocked] = useState(false)
  const skipRef = useRef(skip)
  useEffect(() => {
    skipRef.current = skip
  }, [skip])
  useEffect(() => {
    if (!active) return
    return checkRepeatedly(() => {
      // 確かめるたびに今の枠を見る（レトロ／シンプルの切り替えで枠が作り直されると、前の枠はページから外れるため。
      // 最初に取った枠を見続けると「取り除かれた」と誤判定する）
      const el = frameRef.current
      if (!el || skipRef.current) return
      const cs = getComputedStyle(el)
      if (!el.isConnected || cs.display === 'none' || cs.visibility === 'hidden') setBlocked(true)
    })
  }, [active, frameRef])
  return blocked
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

/** 広告を出し入れするアニメーションの時間（ms） */
const SLIDE_MS = 250

/**
 * hidden に合わせて広告を下へ引っ込める／出す。
 * - offscreen: 画面の外へ下げている（transform で動かす）
 * - gone: 引っ込め終わったので要素ごと消している（display: none）
 *
 * 画面外へ下げただけだと、iPhone の Safari（iOS 26〜）が画面下端に固定された要素の背景色で
 * アドレスバーのまわりを塗ってしまい、広告がないのに白い帯が残る。引っ込め終わったら要素ごと消して防ぐ。
 */
function useSlide(hidden: boolean) {
  const [gone, setGone] = useState(false)
  // 消していた要素を表示に戻した直後の1描画だけ true（画面外の位置から動き出させるため）
  const [entering, setEntering] = useState(false)
  useEffect(() => {
    if (hidden) {
      const t = setTimeout(() => setGone(true), SLIDE_MS + 50)
      return () => clearTimeout(t)
    }
    if (!gone) return
    // 出すとき: 画面外の位置で表示に戻してから、次の描画で上へ動かす（いきなり現れず、下からスッと出る）
    const id = requestAnimationFrame(() => {
      setGone(false)
      setEntering(true)
    })
    return () => cancelAnimationFrame(id)
  }, [hidden, gone])
  useEffect(() => {
    if (!entering) return
    // 画面外の位置で一度描かれてから動かす（2フレーム待つ）
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setEntering(false))
    })
    return () => cancelAnimationFrame(id)
  }, [entering])
  return { offscreen: hidden || gone || entering, gone }
}

/** iPhone のホームバーなどに重ならないよう、画面下の安全領域の分も空ける */
const SAFE_BOTTOM = 'env(safe-area-inset-bottom, 0px)'
/** スマホの広告と画面の下端との隙間（px）。下端に接していると iOS の Safari がアドレスバーのまわりを広告の色で塗るので、少し浮かせる */
const FLOAT_GAP = 8

/**
 * スマホ・タブレット用: 画面の下に浮かせて出すバナー（320x50 など）。
 * 下へスクロールしている間は引っ込め、上へ戻したときにまた出す。
 * ページの末尾（フッター）が広告に隠れないよう、同じ高さの余白もページの最後に入れる。
 *
 * 広告ブロッカーで表示できないときは、同じ場所にサポーターの案内を出す。
 * - 中のリンク・画像だけが消された: 枠の中身を案内に替える
 * - 枠ごと消された: 枠はそのまま（React が取り除こうとして壊れないように）、別の作りの枠を横に足して案内を出す
 */
export function BottomAd() {
  const wide = useWide()
  const show = useShowAds()
  const loaded = useLoaded()
  const ad = useCreative()
  const retro = useRetro()
  const active = !wide && show && loaded && !!ad
  const hidden = useHiddenWhileScrollingDown(active)
  const { offscreen, gone } = useSlide(hidden)
  const { blocked, markBlocked } = useBlocked(ad?.sp.img)
  const frameRef = useRef<HTMLElement>(null)
  const frameBlocked = useFrameBlocked(frameRef, active, gone)
  if (!active || !ad) return null
  const height = blocked || frameBlocked ? 50 : ad.sp.height
  const frameSx = {
    // 画面幅いっぱいの帯にせず、バナーだけを画面の下に浮かせる
    position: 'fixed',
    left: 0,
    right: 0,
    mx: 'auto',
    width: 'fit-content',
    bottom: `calc(${FLOAT_GAP}px + ${SAFE_BOTTOM})`,
    zIndex: (t: Theme) => t.zIndex.appBar - 1,
    display: gone ? 'none' : 'block',
    lineHeight: 0,
    bgcolor: 'background.paper',
    overflow: 'hidden',
    // レトロはカードと同じ黒い太枠＋ずらした影、シンプルは角丸＋やわらかい影
    ...(retro
      ? { border: 2, borderColor: 'divider', boxShadow: '4px 4px 0 #141414' }
      : { borderRadius: 2, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.22)' }),
    transform: offscreen ? `translateY(calc(100% + ${FLOAT_GAP + 8}px + ${SAFE_BOTTOM}))` : 'none',
    transition: `transform ${SLIDE_MS}ms ease`,
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  } as const
  return (
    // 外側の div はこちらで持つ入れ物。ブロッカーが中の要素を取り除いても、React はこの div ごと安全に片付けられる
    <div>
      {/* ページの末尾（フッター）が広告に隠れないよう、広告と下の隙間の分だけ余白を足す */}
      <Box aria-hidden sx={{ height: `calc(${height + FLOAT_GAP * 2}px + ${SAFE_BOTTOM})` }} />
      {/* 読み上げ名は「PR」。「広告」だと広告ブロッカーの非表示ルールに枠ごと消されやすい */}
      <Box
        ref={frameRef}
        component="aside"
        aria-label="PR"
        sx={frameSx}
        // 引っ込めている間は読み上げ・キーボード操作の対象からも外す
        inert={offscreen || undefined}
      >
        <Box sx={{ position: 'relative', height }}>
          {blocked ? (
            <HouseBanner width={320} height={50} />
          ) : (
            <span>
              <Banner ad={ad.sp} onBlocked={markBlocked} />
            </span>
          )}
        </Box>
      </Box>
      {frameBlocked && (
        <Box component="div" sx={frameSx} inert={offscreen || undefined}>
          <HouseBanner width={320} height={50} />
        </Box>
      )}
    </div>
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
  const { blocked, markBlocked } = useBlocked(ad?.pc.img)
  const active = wide && show && loaded && !!ad && !closed
  const frameRef = useRef<HTMLElement>(null)
  const frameBlocked = useFrameBlocked(frameRef, active, false)
  if (!active || !ad) return null
  // 案内は 250x250 以上にする（150x150 などの小さい素材の大きさだと文字が窮屈になる）
  const houseWidth = Math.max(ad.pc.width, 250)
  const houseHeight = Math.max(ad.pc.height, 250)
  const house = <HouseBanner width={houseWidth} height={houseHeight} />
  // 広告を表示できなかったら、同じ大きさの枠にサイトの案内を出す
  const content = blocked ? (
    house
  ) : (
    <span>
      <Banner ad={ad.pc} onBlocked={markBlocked} />
    </span>
  )
  /** 枠。fallback は枠ごと消されたときに横に足す、別の作り（aside でも「PR」でもない）の枠 */
  const frame = (body: React.ReactNode, fallback: boolean) => {
    const common = {
      position: 'fixed',
      right: 16,
      bottom: 16,
      zIndex: (t: Theme) => t.zIndex.appBar - 1,
    } as const
    // 広告の代わりにサポーターの案内を出しているときは「広告」ではなく「お知らせ」
    const isHouse = fallback || blocked
    const label = isHouse ? 'お知らせ' : '広告'
    // レトロ: 作品カードと同じ、タイトルバー付きのウィンドウ（黒い太枠＋ハード影。× で閉じる）
    if (retro)
      return (
        <Card
          ref={fallback ? undefined : frameRef}
          component={fallback ? 'div' : 'aside'}
          aria-label={fallback ? undefined : 'PR'}
          sx={{ ...common, width: 'auto', borderRadius: 0 }}
        >
          <TitleBar onClose={() => setClosed(true)} closeLabel="閉じる">
            <Box component="span" sx={{ bgcolor: 'primary.main', color: '#fff', px: 0.5, py: 0.25, mr: 0.75 }}>
              {label}
            </Box>
            {isHouse ? 'support.exe' : 'sponsor.exe'}
          </TitleBar>
          {/* 150x150 などタイトルバーより狭い素材は、ウィンドウの中央に置く */}
          <Box sx={{ position: 'relative', lineHeight: 0, display: 'flex', justifyContent: 'center' }}>{body}</Box>
        </Card>
      )
    return (
      <Box
        ref={fallback ? undefined : frameRef}
        component={fallback ? 'div' : 'aside'}
        aria-label={fallback ? undefined : 'PR'}
        sx={{ ...common, width: isHouse ? houseWidth : ad.pc.width, bgcolor: 'background.paper', boxShadow: 3, borderRadius: 1, overflow: 'hidden' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, height: 24, fontSize: 11, color: 'text.secondary' }}>
          {label}
          <IconButton size="small" aria-label="閉じる" onClick={() => setClosed(true)} sx={{ p: 0.25, mr: -0.5 }}>
            <CloseIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
        <Box sx={{ position: 'relative' }}>{body}</Box>
      </Box>
    )
  }
  return (
    // 外側の div はこちらで持つ入れ物（ブロッカーが中の要素を取り除いても、React が安全に片付けられるように）
    <div>
      {frame(content, false)}
      {frameBlocked && frame(house, true)}
    </div>
  )
}
