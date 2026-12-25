import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import type { WatchService } from '../../lib/watchParty'

/**
 * 動画を開く前の契約の確認。当サイトから契約の有無は分からないので、本人に選んでもらう。
 * 未契約の人には広告を出さず、公式サイトへのリンクだけを置く
 */
export default function OpenVideoDialog({
  service,
  onClose,
  onSubscribed,
}: {
  service: WatchService
  onClose: () => void
  onSubscribed: () => void
}) {
  const [step, setStep] = useState<'ask' | 'none'>('ask')

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{step === 'ask' ? `この部屋は ${service.name} で視聴します` : `視聴には ${service.name} の契約が必要${service.partlyFree ? 'な場合があります' : 'です'}`}</DialogTitle>
      <DialogContent>
        {step === 'ask' ? (
          <Stack spacing={1.5}>
            <Typography>{service.name} を契約していますか？</Typography>
            <Button variant="contained" size="large" onClick={onSubscribed}>
              {service.partlyFree ? '契約済み・無料で見られる話 → 動画を開く' : '契約済み → 動画を開く'}
            </Button>
            <Button variant="outlined" size="large" onClick={() => setStep('none')}>
              まだ契約していない
            </Button>
            {service.partlyFree && (
              <Typography variant="body2">
                公式に無料で公開されている話は、契約していなくても見られます。途中で広告が入ると時間がズレるので、部屋の時計に合わせ直してください。
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              「{service.partlyFree ? '契約済み・無料で見られる話' : '契約済み'}」の回答はこのブラウザに保存し、次回から確認を省きます。動画は {service.name} の公式ページで再生されます。
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Alert severity="info">契約していなくても、部屋のチャットには参加できます。</Alert>
            {/* 広告ではない普通のリンク。アフィリエイト広告は、広告主の掲載条件を確認できるまで出さない */}
            <Link href={service.home} target="_blank" rel="noopener noreferrer">
              {service.name} の公式サイト
            </Link>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {step === 'none' && <Button onClick={() => setStep('ask')}>戻る</Button>}
        <Button onClick={onClose}>閉じる</Button>
      </DialogActions>
    </Dialog>
  )
}
