<template>
  <div class="student-layout" :class="{ 'student-layout--with-tabbar': showTabBar }">
    <!-- keep-alive：仅四大主页缓存（TabBar 切换不丢状态；子页面不缓存，避免
         收银台等流程页实例残留触发错误跳转） -->
    <router-view v-slot="{ Component }">
      <keep-alive :include="KEEP_ALIVE_PAGES">
        <component :is="Component" />
      </keep-alive>
    </router-view>

    <!-- 全局 TabBar：仅四大主页显示（子页面自动隐藏） -->
    <AppTabBar v-if="showTabBar" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppTabBar from '@/components/common/AppTabBar.vue'
import { useMessageStore } from '@/store/message'

const route = useRoute()
const messageStore = useMessageStore()

// 四期 B：进入学生区即装载消息（TabBar 未读红点数据源）
onMounted(() => {
  messageStore.loadForCurrentUser()
})

/** TabBar 仅在四个主页显示 */
const TAB_PATHS = ['/student/home', '/student/group', '/student/coupons-center', '/student/orders', '/student/user']
const showTabBar = computed(() => TAB_PATHS.includes(route.path))

/** keep-alive 白名单：仅四大主页缓存（组件 name 匹配） */
const KEEP_ALIVE_PAGES = ['StudentHome', 'StudentCouponsCenter', 'StudentOrders', 'StudentUser']
</script>

<style scoped lang="scss">
.student-layout {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  // 仅显示 TabBar 的主页预留底部空间（子页面有自己的固定底栏）
  &--with-tabbar {
    padding-bottom: calc(52px + var(--app-safe-bottom) + var(--app-space-3));
  }
}
</style>
