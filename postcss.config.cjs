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
      ],
    },
  },
}
