import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone'
import { Alert, Box, Button, Link, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { useMe } from '../../lib/auth'
import { currentSubscription, enablePush, pushSupport } from '../../lib/push'
import { useRetro } from '../../lib/styleMode'

/**
 * 「続編希望」に投票した人への「続編が決まったら通知を受け取る」の案内。
 * 通知の宛先はアカウントなので、未ログインなら登録（メール不要）へ案内し、登録後はこのページに戻って通知をオンにしてもらう。
 */
export default function SequelNotifyPrompt() {
  const retro = useRetro()
  const me = useMe()
  const qc = useQueryClient()
  const { pathname } = useLocation()
  const support = pushSupport()
  // このブラウザで購読しているか（undefined = 確認中）
  const [subscribed, setSubscribed] = useState<boolean | undefined>(undefined)
  useEffect(() => {
    currentSubscription()
      .then((s) => setSubscribed(!!s))
      .catch(() => setSubscribed(false))
  }, [])
  const enable = useMutation({
    mutationFn: enablePush,
    onSuccess: () => {
      setSubscribed(true)
      qc.invalidateQueries({ queryKey: ['me', 'settings'] })
    },
  })

  if (me === undefined || subscribed === undefined) return null

  if (me && subscribed)
    return (
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
        {retro && '> '}続編が発表されたら、このブラウザに通知でお知らせします。
      </Typography>
    )

  return (
    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{retro && '> '}続編が決まったら、お知らせを受け取りませんか？</Typography>
      {me === null ? (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            無料のユーザー登録（メールアドレス不要）をすると受け取れます。いまの票もそのまま引き継がれます。
          </Typography>
          <Button
            component={RouterLink}
            to="/register"
            state={{ from: pathname }}
            variant="outlined"
            startIcon={<NotificationsNoneIcon />}
            sx={{ mt: 1, minHeight: 44 }}
          >
            登録して通知を受け取る
          </Button>
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            登録済みの方は{' '}
            <Link component={RouterLink} to="/login" state={{ from: pathname }} sx={{ display: 'inline-block', py: 1 }}>
              ログイン
            </Link>
          </Typography>
        </>
      ) : support === 'supported' ? (
        <Button
          variant="outlined"
          startIcon={<NotificationsNoneIcon />}
          disabled={enable.isPending}
          onClick={() => enable.mutate()}
          sx={{ mt: 1, minHeight: 44 }}
        >
          このブラウザで通知を受け取る
        </Button>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          サイト右上のベルにお知らせします。
          {support === 'ios-needs-install' &&
            'iPhone・iPad では、共有ボタンから「ホーム画面に追加」して開くと、プッシュ通知も受け取れます（iOS 16.4以降）。'}
        </Typography>
      )}
      {enable.isError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {(enable.error as Error).message}
        </Alert>
      )}
    </Box>
  )
}
