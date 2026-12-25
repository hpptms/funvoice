import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { api } from '../../api/client'
import { ANONYMOUS_NAME, GUEST_NAME_MAX, cleanGuestName, guestNameError, saveGuestName } from '../../lib/watchParty'

/**
 * 未登録の人が部屋に入る前の確認。ユーザー登録の案内 → 断られたら名前の登録 → それも断られたら「匿名さん」。
 * 入力した名前はこのブラウザに覚えさせる。「匿名さん」は覚えさせない（次回また聞く）。
 */
export default function NameDialog({
  initialStep,
  initialName = '',
  notice,
  onDone,
  onClose,
}: {
  initialStep: 'register' | 'name'
  initialName?: string
  /** 前の名前が使えなかった理由など */
  notice?: string
  onDone: (name: string) => void
  onClose: () => void
}) {
  const [step, setStep] = useState(initialStep)
  const [name, setName] = useState(initialName)
  const { pathname, search } = useLocation()
  // 登録ユーザーと同じ名前でないかは、サーバーに確かめる
  const check = useMutation({
    mutationFn: (n: string) => api.watch.checkName(n),
    onSuccess: ({ name: checked }) => {
      saveGuestName(checked)
      onDone(checked)
    },
  })
  const error = name ? guestNameError(name) || (check.isError ? (check.error as Error).message : '') : ''
  // 登録・ログインが終わったら、この画面に戻ってくる
  const from = { from: pathname + search }

  if (step === 'register')
    return (
      <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
        <DialogTitle>ユーザー登録しませんか？</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Typography>登録すると、いつも同じユーザー名で参加できます。続編決定の通知も受け取れます。メールアドレスは不要です。</Typography>
            <Button component={RouterLink} to="/register" state={from} variant="contained" size="large">
              ユーザー登録する
            </Button>
            <Button variant="outlined" size="large" onClick={() => setStep('name')}>
              登録しないで参加する
            </Button>
            <Typography variant="body2" sx={{ textAlign: 'center' }}>
              登録済みの方は{' '}
              <Link component={RouterLink} to="/login" state={from}>
                ログイン
              </Link>
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>閉じる</Button>
        </DialogActions>
      </Dialog>
    )

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>ネームを登録しますか？</DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          spacing={1.5}
          onSubmit={(e) => {
            e.preventDefault()
            if (guestNameError(name)) return
            check.mutate(cleanGuestName(name))
          }}
        >
          {notice && <Alert severity="warning">{notice}</Alert>}
          <Typography>チャットと参加者の一覧に出る名前です。このブラウザに保存し、次回からも使います。</Typography>
          <TextField
            label="ネーム"
            autoFocus
            fullWidth
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              check.reset()
            }}
            error={!!error}
            helperText={error || `${GUEST_NAME_MAX}文字まで`}
            slotProps={{ htmlInput: { autoComplete: 'nickname' } }}
          />
          <Button type="submit" variant="contained" size="large" disabled={!!guestNameError(name) || check.isPending}>
            この名前で参加する
          </Button>
          <Button variant="outlined" size="large" onClick={() => {
              // 前に覚えた名前があれば消す（次回また聞く）
              saveGuestName(null)
              onDone(ANONYMOUS_NAME)
            }}
          >
            登録しない（「{ANONYMOUS_NAME}」で参加）
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>閉じる</Button>
      </DialogActions>
    </Dialog>
  )
}
