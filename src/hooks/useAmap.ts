/**
 * 高德地图加载器封装（单例）。
 *
 * ⚠️ 当前无企业认证 Key → isFallback 恒为 true：不发网络请求、不 console 报错，
 * 前端静默降级到 SVG 模拟地图（AmapRoute 组件统一处理）。
 *
 * 【未来启用真实地图 · 三步走】
 * 1. 高德开放平台（lbs.amap.com）创建「Web 端（JS API）」应用，获取 Key + 安全密钥
 * 2. 在 .env 中填入（重启 dev 生效）：
 *    VITE_AMAP_KEY=你的Key
 *    VITE_AMAP_SECURITY_CODE=你的安全密钥
 * 3. 安装官方加载器：pnpm add @amap/amap-jsapi-loader
 *    然后实现本文件 load() 的动态加载逻辑与 AmapRoute.vue 的真地图分支（挂载点已预留）。
 */
import { computed } from 'vue'
import { shouldUseFallback } from '@/utils/amap'

const amapKey = import.meta.env.VITE_AMAP_KEY as string | undefined
const securityCode = import.meta.env.VITE_AMAP_SECURITY_CODE as string | undefined

/** 是否降级（Key 缺失）：true 时不发起任何网络请求、静默 */
const isFallback = computed(() => shouldUseFallback(amapKey, securityCode))

/**
 * 加载高德 JS API（仅 !isFallback 时有效）。
 * TODO: Key 就绪后实现——动态 import('@amap/amap-jsapi-loader') +
 * window._AMapSecurityConfig 注入安全密钥 + loader.load 返回 AMap 实例。
 */
async function loadAmap(): Promise<unknown | null> {
  if (isFallback.value) return null
  // TODO: 真地图加载实现（见文件头部启用说明）
  return null
}

export function useAmap() {
  return { isFallback, loadAmap }
}
