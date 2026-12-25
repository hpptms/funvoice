import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
import { useCallback, useState } from 'react'
import { AD_CREATIVES } from '../../lib/adCreatives'
import { useShowAds } from '../../lib/ads'
import type { WatchService } from '../../lib/watchParty'
import { Banner } from '../ads/SiteAd'

/**
 * 動画を開く前の契約の確認。当サイトから契約の有無は分からないので、本人に選んでもらう。
 * 未契約なら、部屋のサービスの広告を出す（サポーターには広告を出さず、公式サイトへのリンクだけ）。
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
  const [blocked, setBlocked] = useState(false)
  const markBlocked = useCallback(() => setBlocked(true), [])
  const showAds = useShowAds()
  const ad = AD_CREATIVES.find((a) => a.name === service.adName)?.pc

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
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            {showAds && ad && !blocked ? (
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  PR（広告）
                </Typography>
                <Box sx={{ position: 'relative' }}>
                  <Banner ad={ad} onBlocked={markBlocked} />
                </Box>
              </Box>
            ) : (
              <Link href={service.home} target="_blank" rel="noopener noreferrer">
                {service.name} の公式サイトを開く
              </Link>
            )}
            <Alert severity="info" sx={{ width: '100%' }}>
              契約前でも、部屋のチャットは見られます。
            </Alert>
            <Button variant="contained" onClick={onSubscribed}>
              登録できた → 動画を開く
            </Button>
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
