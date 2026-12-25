import { Alert, Box, Button, Card, Link, Stack, Typography } from '@mui/material'
import { useCallback, useState } from 'react'
import { AD_CREATIVES } from '../../lib/adCreatives'
import { useShowAds } from '../../lib/ads'
import { WATCH_SERVICES, type WatchService } from '../../lib/watchParty'
import { Banner } from '../ads/SiteAd'

/**
 * 提携している動画配信サービスの一覧（?view=services）。
 * 広告のクリックや申し込みを促す文言は書かない（広告ネットワークの規約で禁止）。バナーは広告主の素材をそのまま使う。
 * サポーターには広告を出さず、公式サイトへのリンクだけにする
 */
export default function ServiceList({ onBack }: { onBack: () => void }) {
  const showAds = useShowAds()
  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 24, md: 30 }, flex: '1 1 280px' }}>
          動画配信サービスの一覧
        </Typography>
        <Button onClick={onBack}>部屋一覧へ</Button>
      </Box>
      {showAds && <Typography>このページには広告（PR）が含まれています。</Typography>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(auto-fit, minmax(300px, 1fr))' } }}>
        {WATCH_SERVICES.map((s) => (
          <ServiceCard key={s.id} service={s} showAds={showAds} />
        ))}
      </Box>
      <Alert severity="info">作品の配信状況・料金・契約の条件は、各サービスの公式サイトで確認してください。</Alert>
    </Stack>
  )
}

function ServiceCard({ service, showAds }: { service: WatchService; showAds: boolean }) {
  const [blocked, setBlocked] = useState(false)
  const markBlocked = useCallback(() => setBlocked(true), [])
  const ad = AD_CREATIVES.find((a) => a.name === service.adName)?.pc
  return (
    <Card component="section" sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
      <Typography variant="h6" component="h2">
        {service.name}
      </Typography>
      {showAds && ad && !blocked && (
        <Box sx={{ minHeight: 280, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Typography variant="caption" color="text.secondary">
            PR（広告）
          </Typography>
          <Box sx={{ position: 'relative' }}>
            <Banner ad={ad} onBlocked={markBlocked} />
          </Box>
        </Box>
      )}
      <Link href={service.home} target="_blank" rel="noopener noreferrer">
        {service.name} の公式サイト
      </Link>
      <Typography variant="body2" color="text.secondary">
        {service.suspended ? 'anime-partyの部屋では、今は選べません' : 'anime-partyの部屋で使えます'}
      </Typography>
    </Card>
  )
}
