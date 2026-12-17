module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
    // 设计稿 390 基准（用户确认）；Vant 样式一并转换（官方 viewport 适配方案）
    // v4.1 修复：排除商家端/骑手端页面与布局 + Vant 样式——这三类走固定 px，
    // 保证桌面宽屏下 AdminLayout 两栏（200px 侧栏）与骑手工作台正常渲染；
    // 学生端自身样式保持 vw 移动适配（390 视口下 vw 与 px 等价，E2E 不受影响）。
    'postcss-px-to-viewport': {
      viewportWidth: 390,
      unitPrecision: 5,
      viewportUnit: 'vw',
      minPixelValue: 1,
      mediaQuery: false,
      selectorBlackList: [],
      exclude: [
        /node_modules[\\/]vant[\\/]/,
        // 不锚定 .vue$：dev 模式 CSS 虚拟模块路径带 ?vue&type=style 后缀，目录级匹配才可靠
        /src[\\/]layouts[\\/](AdminLayout|RiderLayout)/,
        /src[\\/]pages[\\/](admin|rider)[\\/]/,
        // v5 R2 D-04：设计 token 表不做 px→vw（token 是"绝对字号/间距"的单一事实源）。
        // 若被转成 vw，admin/rider 这些走固定 px 的桌面端在 1280 宽下引用 token 会放大 3.28×
        // （--app-font-2xl → 5.128vw），标题 65.6px、页签 45.9px 直接挤爆两栏。
        // 移动端 390 视口下 1vw == 3.9px，token 保持 px 与原先渲染结果等价，无视觉回归。
        /src[\\/]styles[\\/]tokens\.css/,
      ],
    },
  },
}
