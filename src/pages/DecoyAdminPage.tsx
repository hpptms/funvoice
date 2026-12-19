import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { usePageMeta } from '../lib/pageMeta'

/**
 * /admin のおとりページ。本物の管理画面（別URL）と同じ見た目のログイン画面だけを出す。
 * 入力内容はどこにも送らず、少し待ってから必ず失敗を表示する（APIも本物の管理画面のJSも読み込まない）。
 */
export default function DecoyAdminPage() {
  usePageMeta({ title: '管理', noindex: true })
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const login = () => {
    setPending(true)
    setError('')
    // 本物のログインと同じくらいの待ち時間をおいてから失敗させる
    window.setTimeout(() => {
      setPassword('')
      setError('ユーザー名またはパスワードが違います')
      setPending(false)
    }, 600 + Math.random() * 600)
  }

  return (
    <Card variant="outlined" sx={{ maxWidth: 420, mx: 'auto' }}>
      <CardContent>
        <Typography variant="h6" sx={{ mb: 2 }}>
          管理者ログイン
        </Typography>
        <Stack spacing={2} component="form" onSubmit={(e) => (e.preventDefault(), login())}>
          <TextField
            label="ユーザー名"
            size="small"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <TextField
            type="password"
            label="パスワード"
            size="small"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <Alert severity="error">{error}</Alert>}
          <Button type="submit" variant="contained" disabled={pending || !username || !password}>
            ログイン
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}
