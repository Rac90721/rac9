<template>
  <van-empty description="页面不存在">
    <van-button size="small" type="primary" @click="goHome">回首页</van-button>
  </van-empty>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
function goHome(): void {
  void router.replace('/student/home')
}
</script>
