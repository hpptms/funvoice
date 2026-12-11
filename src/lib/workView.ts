import { useEffect } from 'react'
import { api } from '../api/client'

/** 画面に表示されてからこの時間たったら「見た」と数える（すぐ離れる人・ボットを数えないため） */
const VIEW_AFTER_MS = 5000

/**
 * 作品ページの閲覧を記録する（「今よく見られているアニメ」ランキング用）。
 * タブが表示されている時間だけを数え、5秒たったら1回だけ送る。同じ人の重複はバックエンドで除く
 */
export function useRecordWorkView(workId: number) {
  useEffect(() => {
    if (!(workId > 0)) return
    let timer: number | undefined
    let sent = false
    const start = () => {
      if (sent || timer !== undefined || document.visibilityState !== 'visible') return
      timer = window.setTimeout(() => {
        sent = true
        void api.recordView(workId)
      }, VIEW_AFTER_MS)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start()
      else if (timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
      }
    }
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [workId])
}
