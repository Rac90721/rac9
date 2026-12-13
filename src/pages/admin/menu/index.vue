<template>
  <div class="admin-menu">
    <div class="admin-menu__head">
      <h2 class="admin-menu__title">菜品管理</h2>
      <div class="admin-menu__toolbar">
        <!-- 门店选择（后端登录响应未含 shopId → 演示期手动选择，催办清单已登记） -->
        <van-dropdown-menu class="admin-menu__shop-picker">
          <van-dropdown-item v-model="shopId" :options="SHOP_OPTIONS" @change="reloadMenu" />
        </van-dropdown-menu>
        <van-button size="small" type="primary" round icon="plus" @click="productSheetShow = true">
          新建商品
        </van-button>
      </div>
    </div>

    <!-- 三态 -->
    <van-loading v-if="loading && !menu" class="admin-menu__loading" color="var(--app-color-primary)">
      菜单加载中…
    </van-loading>
    <van-empty v-else-if="!menu" description="菜单加载失败">
      <van-button size="small" type="primary" round @click="reloadMenu">重新加载</van-button>
    </van-empty>

    <!-- 商品分组列表 -->
    <div v-else class="admin-menu__groups">
      <div v-for="product in products" :key="product.id" class="admin-menu__group">
        <div class="admin-menu__product-head">
          <div class="admin-menu__product-info">
            <span class="admin-menu__product-name">{{ product.name }}</span>
            <span class="admin-menu__product-category">{{ productCategoryTextOf(product.category) }}</span>
            <span v-if="product.description" class="admin-menu__product-desc app-ellipsis">
              {{ product.description }}
            </span>
          </div>
          <span
            class="admin-menu__product-status"
            :class="{ 'admin-menu__product-status--off': product.status !== 'ON' }"
          >
            {{ product.status === 'ON' ? '在售' : '已下架' }}
          </span>
        </div>

        <!-- SKU 行 -->
        <div v-for="sku in skusOf(product.id)" :key="sku.id" class="admin-menu__sku">
          <div class="admin-menu__sku-info">
            <span class="admin-menu__sku-name">{{ sku.name }}</span>
            <Money :cents="sku.priceCents" size="sm" color="price" />
            <span class="admin-menu__sku-stock">库存 {{ sku.sellable }}</span>
          </div>
          <div class="admin-menu__sku-actions">
            <van-button
              size="mini"
              round
              :plain="true"
              :type="sku.status === 'ON' ? 'danger' : 'success'"
              @click="toggleSku(sku)"
            >
              {{ sku.status === 'ON' ? '下架' : '上架' }}
            </van-button>
            <van-button size="mini" round plain type="primary" @click="openPriceSheet(sku)">
              改价
            </van-button>
            <van-button size="mini" round plain type="primary" @click="openStockSheet(sku)">
              库存
            </van-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建商品弹层 -->
    <van-dialog
      v-model:show="productSheetShow"
      title="新建商品"
      show-cancel-button
      confirm-button-text="创建"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onCreateProduct"
    >
      <div class="admin-menu__dialog">
        <van-field v-model="newProductName" label="名称" placeholder="如：红烧牛肉饭" />
        <van-field
          :model-value="newProductCategory"
          label="类目"
          readonly
          is-link
          @click="categorySheetShow = true"
        />
      </div>
    </van-dialog>

    <!-- 改价弹层 -->
    <van-dialog
      v-model:show="priceSheetShow"
      title="修改售价"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSavePrice"
    >
      <div class="admin-menu__dialog">
        <van-field
          v-model="priceInput"
          type="number"
          label="售价（元）"
          placeholder="0.00"
        />
      </div>
    </van-dialog>

    <!-- 库存弹层 -->
    <van-dialog
      v-model:show="stockSheetShow"
      title="调整库存"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSaveStock"
    >
      <div class="admin-menu__dialog">
        <van-field
          v-model="stockInput"
          type="number"
          label="增减量（±件）"
          placeholder="如 +10 或 -5"
        />
      </div>
    </van-dialog>

    <!-- 类目选择 -->
    <van-action-sheet
      v-model:show="categorySheetShow"
      :actions="CATEGORY_OPTIONS"
      cancel-text="取消"
      @select="onSelectCategory"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getShopMenu } from '@/api/browse'
import { createMerchantProduct, patchSku } from '@/api/merchant'
import { productCategoryTextOf } from '@/constants/enums'
import Money from '@/components/common/Money.vue'
import type { ShopSku } from '@/types/browse'

// ---------- 门店（后端登录响应未含 shopId → 演示期手动选择） ----------
const SHOP_OPTIONS = [
  { text: '第一食堂快餐', value: 1 },
  { text: '二食堂套餐窗口', value: 2 },
  { text: '校园便利店', value: 3 },
]
const shopId = ref<number>(1)

const { data: menu, loading, run: loadMenu } = useRequest(getShopMenu, { manual: true })

async function reloadMenu(): Promise<void> {
  await loadMenu(shopId.value, { silent: true })
}

const products = computed(() => menu.value?.products ?? [])
const skusOf = (productId: number): ShopSku[] =>
  (menu.value?.skus ?? []).filter((s) => s.productId === productId)

// ---------- 上下架 ----------
async function toggleSku(sku: ShopSku): Promise<void> {
  try {
    await patchSku(sku.id, { status: sku.status === 'ON' ? 'OFF' : 'ON' })
    showToast(sku.status === 'ON' ? '已下架' : '已上架')
    await reloadMenu()
  } catch {
    // Toast 已由请求层弹
  }
}

// ---------- 改价 ----------
const priceSheetShow = ref(false)
const priceInput = ref('')
let priceTarget: ShopSku | null = null

function openPriceSheet(sku: ShopSku): void {
  priceTarget = sku
  priceInput.value = (sku.priceCents / 100).toFixed(2)
  priceSheetShow.value = true
}

async function onSavePrice(): Promise<void> {
  if (!priceTarget) return
  const yuan = Number(priceInput.value)
  if (!Number.isFinite(yuan) || yuan <= 0) {
    showToast('请输入正确的售价')
    return
  }
  try {
    await patchSku(priceTarget.id, { priceCents: Math.round(yuan * 100) })
    showToast('改价成功')
    await reloadMenu()
  } catch {
    // Toast 已由请求层弹
  }
}

// ---------- 库存 ----------
const stockSheetShow = ref(false)
const stockInput = ref('')
let stockTarget: ShopSku | null = null

function openStockSheet(sku: ShopSku): void {
  stockTarget = sku
  stockInput.value = ''
  stockSheetShow.value = true
}

async function onSaveStock(): Promise<void> {
  if (!stockTarget) return
  const delta = Number(stockInput.value)
  if (!Number.isInteger(delta) || delta === 0) {
    showToast('请输入非零整数增减量')
    return
  }
  try {
    await patchSku(stockTarget.id, { stockDelta: delta })
    showToast('库存已调整')
    await reloadMenu()
  } catch {
    // Toast 已由请求层弹
  }
}

// ---------- 新建商品 ----------
const productSheetShow = ref(false)
const newProductName = ref('')
const newProductCategory = ref<'FOOD' | 'RETAIL'>('FOOD')
const categorySheetShow = ref(false)
const CATEGORY_OPTIONS = [
  { name: '餐品', value: 'FOOD' },
  { name: '零售', value: 'RETAIL' },
]

function onSelectCategory(action: { value: 'FOOD' | 'RETAIL' }): void {
  categorySheetShow.value = false
  newProductCategory.value = action.value
}

async function onCreateProduct(): Promise<void> {
  const name = newProductName.value.trim()
  if (!name) {
    showToast('请输入商品名称')
    return
  }
  try {
    await createMerchantProduct({ name, category: newProductCategory.value })
    showToast('创建成功')
    newProductName.value = ''
    await reloadMenu()
  } catch {
    // Toast 已由请求层弹
  }
}

onMounted(() => {
  void reloadMenu()
})
</script>

<style scoped lang="scss">
.admin-menu {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-4);
  }

  &__title {
    margin: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__toolbar {
    display: flex;
    align-items: center;
    gap: var(--app-space-3);
  }

  &__shop-picker {
    :deep(.van-dropdown-menu__bar) {
      height: 36px;
      box-shadow: none;
      background: transparent;
    }
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-8) 0;
  }

  &__groups {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
    gap: var(--app-space-3);
  }

  &__group {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__product-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
    padding-bottom: var(--app-space-3);
    border-bottom: 1px solid var(--app-color-border);
  }

  &__product-info {
    display: flex;
    min-width: 0;
    flex-direction: column;
  }

  &__product-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__product-category {
    align-self: flex-start;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__product-desc {
    max-width: 260px;
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__product-status {
    color: var(--app-color-success);
    font-size: var(--app-font-xs);

    &--off {
      color: var(--app-color-text-4);
    }
  }

  &__sku {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-2) 0;

    &:not(:last-child) {
      border-bottom: 1px dashed var(--app-color-border);
    }
  }

  &__sku-info {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__sku-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__sku-stock {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__sku-actions {
    display: flex;
    gap: var(--app-space-2);
  }

  &__dialog {
    padding: var(--app-space-3) var(--app-space-4);
  }
}
</style>
