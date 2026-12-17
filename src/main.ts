import { createApp } from 'vue'
import { createPinia } from 'pinia'
// Vant 组件按需引入（unplugin-vue-components + VantResolver 自动处理模板组件与样式）；
// 函数式组件（showToast/showConfirmDialog/showFailToast）样式需在此显式引入
import 'vant/es/toast/style'
import 'vant/es/dialog/style'
import 'vant/es/image-preview/style'
// v5 F1：van-image 的 lazy-load 走 v-lazy 指令（IntersectionObserver），
// 组件注册后 lazy-load 才真正生效；本项显式注册以满足"可按需懒加载"能力，
// 首屏图默认 eager（见 AppImage 的 lazy prop），避免首屏外图片永不加载的静默降级。
import { Lazyload } from 'vant'
import 'vant/es/lazyload/style'
import App from './App.vue'
import router from './router'
import { onUnauthorized } from '@/api/request'
import { useUserStore } from '@/store/user'
import { useThemeStore } from '@/store/theme'
import 'nprogress/nprogress.css'
import '@/styles/nprogress.css'
import '@/styles/tokens.css'
import '@/styles/tailwind.css'
import '@/styles/index.scss'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(Lazyload)

// 401 统一处理：清用户信息（token 已由请求层清除）+ 跳登录保留回跳地址
// （redirect 在 handler 内取当前路由，避免 request → router 循环依赖；store 在回调时已激活）
onUnauthorized(() => {
  useUserStore().clear()
  const current = router.currentRoute.value
  if (current.path === '/login') return
  void router.replace({ path: '/login', query: { redirect: current.fullPath } })
})

// v4.1 P3：启动即应用已保存主题（CSS 变量全局覆盖，刷新仍生效）
useThemeStore().applyStoredTheme()

app.mount('#app')
