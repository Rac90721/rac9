/** @type {import('tailwindcss').Config} */
module.exports = {
  // 关闭 preflight，避免覆盖 Vant 组件样式
  corePlugins: {
    preflight: false,
  },
  content: ['./index.html', './src/**/*.{vue,ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
