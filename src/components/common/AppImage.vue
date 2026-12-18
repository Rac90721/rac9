<template>
  <van-image
    v-if="src"
    :src="src"
    :alt="alt"
    fit="cover"
    :lazy-load="lazy"
    class="app-image"
    @error="failed = true"
    @load="failed = false"
  >
    <!-- 加载态：shimmer 扫光骨架屏（图片加载丝滑过渡） -->
    <template #loading>
      <slot name="loading">
        <div class="app-image__skeleton" />
      </slot>
    </template>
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
 * - 加载策略：默认 **eager**（立即加载）。`van-image` 的 `lazy-load` 依赖 `v-lazy` 指令
 *   （IntersectionObserver），未注册时图片会静默停在占位态；即便已注册（main.ts 中
 *   `app.use(Lazyload)`），首屏外图片也需要滚动进入视口才发起请求。
 *   本地素材单图 ≤60KB，全量 eager 成本可接受且保证"进页面即真图"，
 *   故默认 `lazy = false`；确实需要按需加载时显式传 `lazy`。
 * - 加载失败 / 无图：渲染 fallback 插槽（业务方自定义占位，缺省为图标占位）
 * - WebP 预留：后端若提供 image_url 并支持 webp 变体，可在 src 计算中加后缀检测
 */
interface Props {
  src?: string | null
  alt?: string
  /** true = 交给 v-lazy 按需加载；默认 false（eager，立即加载） */
  lazy?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  src: null,
  alt: '',
  lazy: false,
})

const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false // 换图重置失败态
  },
)
</script>

<!-- v9 R3（D-01 修复）：默认尺寸规则**非 scoped** 的 `div.app-image` → 特异性 (0,1,1)：
     - 低于业务固定尺寸类（`.shop-search__img[data-v]` = (0,2,0) 及本方复合选择器 (0,3,0)）→ 任何 CSS 插入顺序都能覆盖；
     - 高于 Vant 基础规则（`.van-image` (0,1,0)）→ 未显式设尺寸处仍默认 100%/100%（GuessLikeGrid 等按原样渲染）。
     注：scoped 内写 `:where(.app-image)` 会被 Vue 编译成 `:where(.app-image[data-v-xxx])`（整体特异性 0），不够稳，故用非 scoped 单类 + 元素写法。 -->
<style lang="scss">
div.app-image {
  width: 100%;
  height: 100%;
  border-radius: inherit;
}
</style>

<style scoped lang="scss">
// 兜底色块：主色柔化底（不使用纯灰块）
.app-image__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--app-color-primary-soft);
  border-radius: inherit;
}

// shimmer 扫光骨架屏
.app-image__skeleton {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--app-color-bg-page);
  border-radius: inherit;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent, rgb(255 255 255 / 70%), transparent);
    transform: translateX(-100%);
    animation: app-shimmer 1.2s infinite;
  }
}

@keyframes app-shimmer {
  100% {
    transform: translateX(100%);
  }
}
</style>
