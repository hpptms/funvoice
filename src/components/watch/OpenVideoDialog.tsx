import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import type { WatchService } from '../../lib/watchParty'

/**
 * 動画を開く前の契約の確認。当サイトから契約の有無は分からないので、本人に選んでもらう。
 * 未契約の人にはここで広告を出さず、配信サービスの一覧（ServiceList）へのリンクだけを置く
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
      <DialogTitle>{step === 'ask' ? `この部屋は ${service.name} で視聴します` : `視聴には ${service.name} の契約が必要です`}</DialogTitle>
      <DialogContent>
        {step === 'ask' ? (
          <Stack spacing={1.5}>
            <Typography>{service.name} を契約していますか？</Typography>
            <Button variant="contained" size="large" onClick={onSubscribed}>
              契約済み → 動画を開く
            </Button>
            <Button variant="outlined" size="large" onClick={() => setStep('none')}>
              まだ契約していない
            </Button>
            <Typography variant="caption" color="text.secondary">
              「契約済み」の回答はこのブラウザに保存し、次回から確認を省きます。動画は {service.name} の公式ページで再生されます。
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Alert severity="info">契約していなくても、部屋のチャットには参加できます。</Alert>
            {/* 一覧に載せていないサービスの部屋では、公式サイト（計測なし）を案内する */}
            {!service.adName && (
              <Link href={service.home} target="_blank" rel="noopener noreferrer">
                {service.name} の公式サイト
              </Link>
            )}
            {/* 部屋から出てしまわないよう、別のタブで開く */}
            <Link component={RouterLink} to="/anime-party?view=services" target="_blank">
              動画配信サービスの一覧を見る（広告を含みます）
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
