module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
    // 设计稿 390 基准（用户确认）；Vant 样式一并转换（官方 viewport 适配方案）
    'postcss-px-to-viewport': {
      viewportWidth: 390,
      unitPrecision: 5,
      viewportUnit: 'vw',
      minPixelValue: 1,
      mediaQuery: false,
      selectorBlackList: [],
    },
  },
}
