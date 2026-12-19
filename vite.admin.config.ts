// 管理画面だけのビルド（npm run build:admin / make build-admin）。
// 出力先はバックエンドの埋め込み用フォルダ（backend/internal/adminui/dist）で、公開サイトの dist/ には入れない。
// 公開URLは秘密のパス（Pages の ADMIN_PATH）なので、ファイルの参照は相対パス（base: './'）にしてビルドにパスを書き込まない
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  root: r('./src/admin'),
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: process.env.ADMIN_OUT_DIR || r('../backend/internal/adminui/dist'),
    // 古いファイルを消す（消えた .gitkeep は make build-admin が置き直す）
    emptyOutDir: true,
  },
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/api': { target: process.env.FV_API || 'http://127.0.0.1:8090', xfwd: true } },
  },
})
