import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { formatPosition, parseWatchUrl, type WatchService } from '../../lib/watchParty'

const REPORT_REASONS = ['誹謗中傷・個人攻撃', '個人情報の書き込み', 'スパム・宣伝・外部への誘導', 'わいせつ・暴力的な表現', '先の展開のネタバレ', 'その他']

/** チャットの発言の通報 */
export function ReportChatDialog({ name, body, onClose, onReport }: { name: string; body: string; onClose: () => void; onReport: (reason: string) => void }) {
  const [reason, setReason] = useState(REPORT_REASONS[0])
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>この発言を通報しますか？</DialogTitle>
      <DialogContent>
        <Alert severity="info" icon={false} sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
          {name}：{body}
        </Alert>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          この発言と前後の発言を運営に送ります。通報したことは、ほかの人には伝わりません。
        </Typography>
        <RadioGroup aria-label="通報の理由" value={reason} onChange={(e) => setReason(e.target.value)}>
          {REPORT_REASONS.map((r) => (
            <FormControlLabel key={r} value={r} control={<Radio />} label={r} />
          ))}
        </RadioGroup>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>やめる</Button>
        <Button variant="contained" color="error" onClick={() => onReport(reason)}>
          通報する
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/** 参加者の名前を押したとき: 自分の画面でだけ、その人の発言を隠す */
export function MuteDialog({ name, onClose, onMute }: { name: string; onClose: () => void; onMute: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{name}を非表示にしますか？</DialogTitle>
      <DialogContent>
        <Typography>この人の発言が、これまでの分も含めてあなたの画面から消えます。相手やほかの人には伝わりません。</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          あなたが部屋を出るまで続きます。参加者一覧の名前を押すと、いつでも元に戻せます。未登録の人の場合、同じ回線から参加している未登録の人も一緒に非表示になります。
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>やめる</Button>
        <Button variant="contained" onClick={onMute}>
          非表示にする
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/** ホスト: 次の話へ進む */
export function NextEpisodeDialog({
  service,
  episode,
  fixing,
  url,
  disabled,
  onClose,
  onNext,
}: {
  service: WatchService
  /** 初めに入れておく話数 */
  episode: number
  /** 始める前にリンクや話数を直す */
  fixing: boolean
  url: string
  disabled: boolean
  onClose: () => void
  onNext: (episode: number, url: string) => void
}) {
  const [ep, setEp] = useState(String(episode))
  const [link, setLink] = useState(url)
  const n = /^\d{1,4}$/.test(ep) ? Number(ep) : 0
  const parsed = parseWatchUrl(service, link)
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{fixing ? 'リンクを直す' : '次の話へ'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography>部屋とチャットはそのままで、時計を 00:00 に戻します。全員の「準備OK」も取り消されます。</Typography>
          <TextField
            label="話数"
            size="small"
            value={ep}
            onChange={(e) => setEp(e.target.value.normalize('NFKC'))}
            error={n < 1}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            sx={{ width: 120 }}
          />
          <TextField
            label={`${service.name} のリンク`}
            size="small"
            fullWidth
            value={link}
            onChange={(e) => setLink(e.target.value)}
            error={!parsed}
            helperText={parsed ? '話ごとにリンクが違うサービスでは、次の話のリンクに貼り替えてください' : `${service.name} の公式ページのリンクだけ使えます（例：${service.hint}）`}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>やめる</Button>
        <Button variant="contained" disabled={disabled || n < 1 || !parsed} onClick={() => parsed && onNext(n, parsed)}>
          {fixing ? 'この内容に直す' : 'この話に切り替える'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/** 30分間コメントがないときの案内。だれかがコメントすると消える */
export function IdleDialog({ secondsLeft, disabled, onStay, onClose }: { secondsLeft: number; disabled: boolean; onStay: () => void; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>まだ見ていますか？</DialogTitle>
      <DialogContent>
        <Typography>30分間コメントがありません。あと10分間コメントがない場合、部屋は自動で終了します。</Typography>
        <Typography role="timer" sx={{ textAlign: 'center', fontSize: 40, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'primary.main', my: 1 }}>
          {formatPosition(secondsLeft)}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>閉じる</Button>
        <Button variant="contained" disabled={disabled} onClick={onStay}>
          「まだ見てます！」とコメントする
        </Button>
      </DialogActions>
    </Dialog>
  )
}
