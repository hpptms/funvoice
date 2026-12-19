// 管理画面のエントリ。公開サイト（src/main.tsx）とは別にビルドし（vite.admin.config.ts）、バックエンドに埋め込んで配信する。
// 公開サイトのJSには管理画面もその場所も含めない
import { Container, CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { createAppTheme } from '../theme'
import AdminPage from './AdminPage'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={createAppTheme('simple')}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Container maxWidth="lg" sx={{ py: 3 }}>
            <AdminPage />
          </Container>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
