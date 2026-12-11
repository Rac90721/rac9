<template>
  <van-image
    v-if="src"
    :src="src"
    :alt="alt"
    fit="cover"
    lazy-load
    class="app-image"
    @error="failed = true"
    @load="failed = false"
  >
    <template #error>
      <slot name="fallback">
        <div class="app-image__fallback">
          <van-icon name="photo-o" size="24" color="var(--app-color-text-4)" />
        </div>
      </slot>
    </template>
  </van-image>
  <slot v-else name="fallback">
    <div class="app-image__fallback">
      <van-icon name="photo-o" size="24" color="var(--app-color-text-4)" />
    </div>
  </slot>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

/**
 * 图片组件封装（后端暂无图片字段，为补图后的即插即用预留）：
 * - 懒加载：van-image lazy-load（Vant 4 内置，无需额外注册）
 * - 加载失败 / 无图：渲染 fallback 插槽（业务方自定义占位，缺省为图标占位）
 * - WebP 预留：后端若提供 image_url 并支持 webp 变体，可在 src 计算中加后缀检测
 */
interface Props {
  src?: string | null
  alt?: string
}

const props = withDefaults(defineProps<Props>(), {
  src: null,
  alt: '',
})

const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false // 换图重置失败态
  },
)
</script>

<style scoped lang="scss">
.app-image {
  width: 100%;
  height: 100%;
  border-radius: inherit;
}

.app-image__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--app-color-bg-page);
  border-radius: inherit;
}
</style>
