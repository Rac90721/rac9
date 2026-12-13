/**
 * 高德地图 JS API 最小类型声明（占位）。
 *
 * ⚠️ 当前无企业认证 Key，真地图分支未启用（useAmap 静默降级到 SVG 模拟地图）。
 * 待拿到 Key + 安全密钥后（见 hooks/useAmap.ts 头部启用说明）：
 * 1. 安装官方 loader：pnpm add @amap/amap-jsapi-loader
 * 2. 在此补全 AMap 命名空间声明（Map/Riding/Marker/Polyline 等接口，零 any 原则）
 * 3. 实现 AmapRoute.vue 的真地图分支（挂载点已预留）
 */
declare global {
  interface Window {
    /** 高德安全密钥（JS API 2.0 要求 window._AMapSecurityConfig） */
    _AMapSecurityConfig?: { securityJsCode: string }
  }
}

export {}
