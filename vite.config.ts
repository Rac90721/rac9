import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'
import { defineConfig } from 'vitest/config'
import devMockPlugin from './mock/dev-mock'

export default defineConfig({
  // Gitee Pages 部署在子路径（https://用户名.gitee.io/仓库名/）：相对路径引用资源
  base: './',
  plugins: [
    vue(),
    // Vant 按需引入：模板中 van-* 组件自动 import + 样式自动引入
    Components({
      resolvers: [VantResolver()],
      dts: 'src/components.d.ts', // 生成全局组件类型声明（vue-tsc 依赖）
    }),
    // 无后端演示：dev 环境 API Mock（VITE_DEV_MOCK=true 时启用，联调改为 false）
    devMockPlugin(),
  ],
  build: {
    // v6 R2：避免极小素材（gen-daily 2.3KB）被内联成 data URI（QA K3 要求 img.src 可识别 gen-* 文件名）
    assetsInlineLimit: 1024,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // 内网穿透/公网演示时放开 Host 校验（如 loca.lt 隧道域名）
    allowedHosts: true,
    // 后端 8080；/api 前缀不重写（后端路由即 /api/v1/...）
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
        ws: true, // WebSocket /api/v1/ws/events 一并代理
      },
      // 后端本地种子图（V6：/uploads/** → file:./data/uploads/，免鉴权）
      '/uploads': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'node',
    // 仅单元测试目录（E2E 由 Playwright 独立执行，避免 @playwright/test 用例被 vitest 收集）
    include: ['tests/unit/**/*.spec.ts'],
  },
})
