/**
 * ページが落ち着いてから実行する: 読み込み（load）が終わって手が空いてから、さらに delayMs 待つ。
 * onInteraction なら、その前に操作（タップ・スクロール・キー入力など）があればすぐ実行する。
 *
 * 大きな通信（GTM・フォントの先読み）を load 直後に始めると、表示の途中（LCP の前）の通信として
 * スマホの計測（遅い回線のシミュレーション）で LCP を遅らせるため、表示が終わるまで待たせる用
 */
export function afterPageSettled(fn: () => void, delayMs: number, onInteraction = false) {
  let done = false
  const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
  const run = () => {
    if (done) return
    done = true
    if (onInteraction) events.forEach((e) => window.removeEventListener(e, run))
    fn()
  }
  if (onInteraction) events.forEach((e) => window.addEventListener(e, run, { once: true, passive: true }))
  afterPageLoad(() => setTimeout(run, delayMs))
}

/** ページの読み込み（load）が終わり、さらにブラウザの手が空いたときに実行する */
export function afterPageLoad(fn: () => void) {
  const idle = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 3000 })
    else setTimeout(fn, 1000)
  }
  if (document.readyState === 'complete') idle()
  else window.addEventListener('load', idle, { once: true })
}
