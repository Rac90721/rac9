<template>
  <div class="admin-menu">
    <div class="admin-menu__head">
      <h2 class="admin-menu__title">菜品管理</h2>
      <div class="admin-menu__toolbar">
        <!-- 门店选择（后端登录响应未含 shopId → 演示期手动选择，催办清单已登记） -->
        <van-dropdown-menu class="admin-menu__shop-picker">
          <van-dropdown-item v-model="shopId" :options="SHOP_OPTIONS" @change="onShopChange" />
        </van-dropdown-menu>
        <van-button
          v-if="activeTab === 0"
          size="small"
          type="primary"
          round
          icon="plus"
          @click="productSheetShow = true"
        >
          新建商品
        </van-button>
      </div>
    </div>

    <!-- 四大管理入口（批次 G1：菜品 / 栏目 / 时段 / 对账） -->
    <van-tabs v-model:active="activeTab" class="admin-menu__tabs" shrink>
      <van-tab title="菜品管理" />
      <van-tab title="栏目管理" />
      <van-tab title="时段维护" />
      <van-tab title="对账单" />
    </van-tabs>

    <!-- ============ Tab 0：菜品管理（既有能力原样保留） ============ -->
    <template v-if="activeTab === 0">
      <van-loading v-if="loading && !menu" class="admin-menu__loading" color="var(--app-color-primary)">
        菜单加载中…
      </van-loading>
      <van-empty v-else-if="!menu" description="菜单加载失败">
        <van-button size="small" type="primary" round @click="reloadMenu">重新加载</van-button>
      </van-empty>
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
    </template>

    <!-- ============ Tab 1：栏目管理（G1，v5/D 真实端点） ============ -->
    <template v-else-if="activeTab === 1">
      <van-loading v-if="sectionsLoading" class="admin-menu__loading" color="var(--app-color-primary)">
        栏目加载中…
      </van-loading>
      <van-empty v-else-if="sectionsError !== null" description="栏目加载失败">
        <van-button size="small" type="primary" round @click="reloadSections">重新加载</van-button>
      </van-empty>
      <EmptyState v-else-if="sections.length === 0" icon="default" description="还没有栏目，点下方按钮新建" />
      <div v-else class="admin-menu__sections">
        <div v-for="sec in sections" :key="sec.sectionId" class="admin-menu__section">
          <div class="admin-menu__section-info">
            <span class="admin-menu__section-name">{{ sec.name }}</span>
            <span class="admin-menu__section-meta">
              排序 {{ sec.sort }} · <span :class="{ 'admin-menu__section-off': sec.status !== 'ACTIVE' }">{{ sectionStatusTextOf(sec.status) }}</span>
            </span>
          </div>
          <div class="admin-menu__section-actions">
            <van-button size="mini" round plain type="primary" @click="openSectionEdit(sec)">编辑</van-button>
            <van-button
              size="mini"
              round
              plain
              :type="sec.status === 'ACTIVE' ? 'default' : 'success'"
              @click="toggleSection(sec)"
            >
              {{ sec.status === 'ACTIVE' ? '隐藏' : '展示' }}
            </van-button>
            <van-button size="mini" round plain type="primary" @click="openAttachSheet(sec)">挂商品</van-button>
            <van-button size="mini" round plain type="danger" @click="onDeleteSection(sec)">删除</van-button>
          </div>
        </div>
      </div>
      <div class="admin-menu__tab-action">
        <van-button type="primary" round icon="plus" @click="sectionCreateShow = true">新建栏目</van-button>
      </div>
    </template>

    <!-- ============ Tab 2：时段维护（G1，P2-15 真实端点） ============ -->
    <template v-else-if="activeTab === 2">
      <van-loading v-if="slotsLoading" class="admin-menu__loading" color="var(--app-color-primary)">
        时段加载中…
      </van-loading>
      <van-empty v-else-if="slotsError !== null" description="时段加载失败">
        <van-button size="small" type="primary" round @click="reloadSlots">重新加载</van-button>
      </van-empty>
      <EmptyState v-else-if="slots.length === 0" icon="default" description="暂无可用配送时段" />
      <div v-else class="admin-menu__slots">
        <div v-for="slot in slots" :key="slot.shopSlotId ?? `${slot.bizDate}-${slot.timeWindow}`" class="admin-menu__slot">
          <div class="admin-menu__slot-info">
            <span class="admin-menu__slot-window">{{ slot.bizDate }} {{ slot.timeWindow }}</span>
            <span class="admin-menu__slot-meta">
              店铺配额 {{ slot.shopQuota ?? '--' }} / 已订 {{ slot.shopReserved ?? '--' }}
            </span>
            <span
              class="admin-menu__slot-status"
              :class="{ 'admin-menu__slot-status--off': slot.shopStatus !== 'OPEN' }"
            >
              {{ slotStatusTextOf(slot.shopStatus) }}
            </span>
          </div>
          <van-button
            v-if="slot.shopSlotId !== undefined"
            size="mini"
            round
            plain
            type="primary"
            @click="openSlotEdit(slot)"
          >
            编辑
          </van-button>
          <span v-else class="admin-menu__slot-none">未开设</span>
        </div>
      </div>
    </template>

    <!-- ============ Tab 3：日对账单（G1，P2-16 真实端点） ============ -->
    <template v-else>
      <div class="admin-menu__statement-head">
        <van-field
          :model-value="statementDate"
          label="账期"
          readonly
          is-link
          class="admin-menu__statement-date"
          @click="datePickerShow = true"
        />
        <van-button size="small" round plain type="primary" @click="reloadStatements">刷新</van-button>
      </div>
      <van-loading v-if="statementsLoading" class="admin-menu__loading" color="var(--app-color-primary)">
        对账加载中…
      </van-loading>
      <van-empty v-else-if="statementsError !== null" description="对账加载失败">
        <van-button size="small" type="primary" round @click="reloadStatements">重新加载</van-button>
      </van-empty>
      <EmptyState v-else-if="statements.length === 0" icon="default" description="当日暂无对账数据" />
      <div v-else class="admin-menu__statement">
        <div class="admin-menu__statement-cards">
          <div class="admin-menu__statement-card">
            <span class="admin-menu__statement-label">订单数</span>
            <span class="admin-menu__statement-value">{{ metrics.orders }} 单</span>
          </div>
          <div class="admin-menu__statement-card">
            <span class="admin-menu__statement-label">应收</span>
            <Money :cents="metrics.receivableCents" size="lg" color="price" class="admin-menu__statement-value" />
          </div>
          <div class="admin-menu__statement-card">
            <span class="admin-menu__statement-label">已送达</span>
            <Money :cents="metrics.deliveredCents" size="lg" color="price" class="admin-menu__statement-value" />
          </div>
          <div class="admin-menu__statement-card">
            <span class="admin-menu__statement-label">实收</span>
            <Money :cents="metrics.receivedCents" size="lg" color="price" class="admin-menu__statement-value" />
          </div>
          <div class="admin-menu__statement-card">
            <span class="admin-menu__statement-label">退款</span>
            <Money :cents="metrics.refundedCents" size="lg" color="price" class="admin-menu__statement-value" />
          </div>
        </div>
      </div>
    </template>

    <!-- ============ 弹层 ============ -->
    <!-- 新建商品 -->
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

    <!-- 改价 -->
    <van-dialog
      v-model:show="priceSheetShow"
      title="修改售价"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSavePrice"
    >
      <div class="admin-menu__dialog">
        <van-field v-model="priceInput" type="number" label="售价（元）" placeholder="0.00" />
      </div>
    </van-dialog>

    <!-- 库存 -->
    <van-dialog
      v-model:show="stockSheetShow"
      title="调整库存"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSaveStock"
    >
      <div class="admin-menu__dialog">
        <van-field v-model="stockInput" type="number" label="增减量（±件）" placeholder="如 +10 或 -5" />
      </div>
    </van-dialog>

    <!-- 新建栏目 -->
    <van-dialog
      v-model:show="sectionCreateShow"
      title="新建栏目"
      show-cancel-button
      confirm-button-text="创建"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onCreateSection"
    >
      <div class="admin-menu__dialog">
        <van-field v-model="newSectionName" label="栏目名" placeholder="如：招牌套餐（≤32 字）" />
        <van-field v-model="newSectionSort" type="number" label="排序" placeholder="数字越小越靠前" />
      </div>
    </van-dialog>

    <!-- 编辑栏目 -->
    <van-dialog
      v-model:show="sectionEditShow"
      title="编辑栏目"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSaveSection"
    >
      <div class="admin-menu__dialog">
        <van-field v-model="editSectionName" label="栏目名" placeholder="≤32 字" />
        <van-field v-model="editSectionSort" type="number" label="排序" placeholder="数字" />
      </div>
    </van-dialog>

    <!-- 挂商品（全量替换栏目成员） -->
    <van-popup v-model:show="attachSheetShow" position="bottom" round class="admin-menu__attach">
      <div class="admin-menu__attach-head">
        <span class="admin-menu__attach-title">挂商品到「{{ attachTarget?.name ?? '' }}」</span>
        <van-icon name="cross" size="18" @click="attachSheetShow = false" />
      </div>
      <van-checkbox-group v-model="attachChecked" class="admin-menu__attach-list">
        <van-checkbox
          v-for="product in products"
          :key="product.id"
          :name="product.id"
          class="admin-menu__attach-item"
        >
          {{ product.name }}
        </van-checkbox>
      </van-checkbox-group>
      <div class="admin-menu__attach-foot">
        <van-button type="primary" round block :loading="attachSaving" @click="onSaveAttach">保存挂靠</van-button>
      </div>
    </van-popup>

    <!-- 时段编辑 -->
    <van-dialog
      v-model:show="slotEditShow"
      title="维护时段"
      show-cancel-button
      confirm-button-text="保存"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSaveSlot"
    >
      <div class="admin-menu__dialog">
        <div class="admin-menu__slot-edit-window">{{ slotTarget ? `${slotTarget.bizDate} ${slotTarget.timeWindow}` : '' }}</div>
        <van-field v-model="slotQuotaInput" type="number" label="店铺配额" placeholder="件数" />
        <van-field label="时段状态">
          <template #input>
            <van-radio-group v-model="slotStatusInput" direction="horizontal">
              <van-radio name="OPEN">开放</van-radio>
              <van-radio name="FROZEN">冻结</van-radio>
              <van-radio name="CLOSED">关闭</van-radio>
            </van-radio-group>
          </template>
        </van-field>
      </div>
    </van-dialog>

    <!-- 日期选择（对账单账期） -->
    <van-popup v-model:show="datePickerShow" position="bottom" round>
      <van-date-picker
        :model-value="datePickerValue"
        :min-date="minDate"
        :max-date="maxDate"
        title="选择账期"
        @confirm="onPickStatementDate"
        @cancel="datePickerShow = false"
      />
    </van-popup>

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
import { computed, onMounted, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { showConfirmDialog, showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getDeliverySlots, getShopMenu } from '@/api/browse'
import {
  attachSectionProducts,
  createMerchantProduct,
  createShopSection,
  deleteShopSection,
  getMerchantStatements,
  getShopSections,
  patchSku,
  putMerchantSlot,
  updateShopSection,
} from '@/api/merchant'
import { productCategoryTextOf } from '@/constants/enums'
import { sectionStatusTextOf, statementMetricsOf } from '@/utils/merchant'
import EmptyState from '@/components/common/EmptyState.vue'
import Money from '@/components/common/Money.vue'
import type { DeliverySlot, ShopSku } from '@/types/browse'
import type { ShopSection } from '@/types/merchant'

// ---------- 门店（后端登录响应未含 shopId → 演示期手动选择） ----------
const SHOP_OPTIONS = [
  { text: '第一食堂快餐', value: 1 },
  { text: '二食堂套餐窗口', value: 2 },
  { text: '校园便利店', value: 3 },
]
const shopId = ref<number>(1)

const activeTab = ref(0)

function onShopChange(): void {
  void reloadMenu()
  if (activeTab.value === 1) void reloadSections()
  if (activeTab.value === 2) void reloadSlots()
}

// ---------- Tab 0：菜品管理（既有能力原样保留） ----------
const { data: menu, loading, run: loadMenu } = useRequest(getShopMenu, { manual: true })

async function reloadMenu(): Promise<void> {
  await loadMenu(shopId.value, { silent: true })
}

const products = computed(() => menu.value?.products ?? [])
const skusOf = (productId: number): ShopSku[] =>
  (menu.value?.skus ?? []).filter((s) => s.productId === productId)

async function toggleSku(sku: ShopSku): Promise<void> {
  try {
    await patchSku(sku.id, { status: sku.status === 'ON' ? 'OFF' : 'ON' })
    showToast(sku.status === 'ON' ? '已下架' : '已上架')
    await reloadMenu()
  } catch {
    // Toast 已由请求层弹
  }
}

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

// ---------- Tab 1：栏目管理（G1） ----------
const {
  data: sectionsData,
  loading: sectionsLoading,
  error: sectionsError,
  run: loadSections,
} = useRequest(getShopSections, { manual: true })

const sections = computed<ShopSection[]>(() => sectionsData.value ?? [])

async function reloadSections(): Promise<void> {
  await loadSections(shopId.value, { silent: true })
}

const sectionCreateShow = ref(false)
const newSectionName = ref('')
const newSectionSort = ref('')

async function onCreateSection(): Promise<void> {
  const name = newSectionName.value.trim()
  if (!name) {
    showToast('请输入栏目名')
    return
  }
  const sort = Number(newSectionSort.value)
  try {
    await createShopSection(shopId.value, {
      name,
      sort: Number.isInteger(sort) ? sort : undefined,
    })
    showToast('栏目已创建')
    newSectionName.value = ''
    newSectionSort.value = ''
    await reloadSections()
  } catch {
    // Toast 已由请求层弹
  }
}

const sectionEditShow = ref(false)
const editSectionName = ref('')
const editSectionSort = ref('')
let sectionTarget: ShopSection | null = null

function openSectionEdit(sec: ShopSection): void {
  sectionTarget = sec
  editSectionName.value = sec.name
  editSectionSort.value = String(sec.sort)
  sectionEditShow.value = true
}

async function onSaveSection(): Promise<void> {
  if (!sectionTarget) return
  const name = editSectionName.value.trim()
  if (!name) {
    showToast('请输入栏目名')
    return
  }
  const sort = Number(editSectionSort.value)
  try {
    await updateShopSection(shopId.value, sectionTarget.sectionId, {
      name,
      sort: Number.isInteger(sort) ? sort : undefined,
    })
    showToast('栏目已更新')
    await reloadSections()
  } catch {
    // Toast 已由请求层弹
  }
}

async function toggleSection(sec: ShopSection): Promise<void> {
  try {
    await updateShopSection(shopId.value, sec.sectionId, {
      status: sec.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
    })
    showToast(sec.status === 'ACTIVE' ? '栏目已隐藏' : '栏目已展示')
    await reloadSections()
  } catch {
    // Toast 已由请求层弹
  }
}

async function onDeleteSection(sec: ShopSection): Promise<void> {
  try {
    await showConfirmDialog({
      title: '删除栏目',
      message: `确定删除「${sec.name}」吗？栏目内商品将自动脱挂（商品本身保留）。`,
      confirmButtonColor: 'var(--app-color-danger)',
    })
  } catch {
    return
  }
  try {
    await deleteShopSection(shopId.value, sec.sectionId)
    showToast('栏目已删除')
    await reloadSections()
  } catch {
    // Toast 已由请求层弹
  }
}

const attachSheetShow = ref(false)
const attachChecked = ref<number[]>([])
const attachSaving = ref(false)
let attachTarget: ShopSection | null = null

async function openAttachSheet(sec: ShopSection): Promise<void> {
  attachTarget = sec
  attachChecked.value = []
  attachSheetShow.value = true
  // 商品清单来自菜单数据；未加载则先拉取
  if (!menu.value) await reloadMenu()
}

async function onSaveAttach(): Promise<void> {
  if (!attachTarget) return
  attachSaving.value = true
  try {
    await attachSectionProducts(shopId.value, attachTarget.sectionId, {
      productIds: attachChecked.value,
    })
    showToast('挂靠已保存')
    attachSheetShow.value = false
  } catch {
    // Toast 已由请求层弹
  } finally {
    attachSaving.value = false
  }
}

// ---------- Tab 2：时段维护（G1） ----------
const {
  data: slotsData,
  loading: slotsLoading,
  error: slotsError,
  run: loadSlots,
} = useRequest(getDeliverySlots, { manual: true })

const slots = computed<DeliverySlot[]>(() => slotsData.value ?? [])

async function reloadSlots(): Promise<void> {
  await loadSlots(shopId.value, undefined, { silent: true })
}

function slotStatusTextOf(status?: string): string {
  if (status === 'FROZEN') return '已冻结'
  if (status === 'CLOSED') return '已关闭'
  return status === 'OPEN' ? '开放' : '--'
}

const slotEditShow = ref(false)
const slotQuotaInput = ref('')
const slotStatusInput = ref<'OPEN' | 'FROZEN' | 'CLOSED'>('OPEN')
let slotTarget: DeliverySlot | null = null

function openSlotEdit(slot: DeliverySlot): void {
  slotTarget = slot
  slotQuotaInput.value = slot.shopQuota !== undefined ? String(slot.shopQuota) : ''
  slotStatusInput.value = (slot.shopStatus as 'OPEN' | 'FROZEN' | 'CLOSED') ?? 'OPEN'
  slotEditShow.value = true
}

async function onSaveSlot(): Promise<void> {
  if (!slotTarget || slotTarget.shopSlotId === undefined) return
  const quota = Number(slotQuotaInput.value)
  if (!Number.isInteger(quota) || quota < 0) {
    showToast('请输入非负整数配额')
    return
  }
  try {
    await putMerchantSlot(slotTarget.shopSlotId, { quota, status: slotStatusInput.value })
    showToast('时段已更新')
    await reloadSlots()
  } catch {
    // Toast 已由请求层弹
  }
}

// ---------- Tab 3：日对账单（G1） ----------
const {
  data: statementsData,
  loading: statementsLoading,
  error: statementsError,
  run: loadStatements,
} = useRequest(getMerchantStatements, { manual: true })

const statements = computed(() => statementsData.value ?? [])
const metrics = computed(() => statementMetricsOf(statements.value[0]))

const statementDate = ref(dayjs().format('YYYY-MM-DD'))
const datePickerShow = ref(false)
const datePickerValue = ref([dayjs().format('YYYY'), dayjs().format('MM'), dayjs().format('DD')])
const minDate = new Date(dayjs().subtract(1, 'year').format('YYYY-MM-DD'))
const maxDate = new Date(dayjs().format('YYYY-MM-DD'))

async function reloadStatements(): Promise<void> {
  await loadStatements({ date: statementDate.value }, { silent: true })
}

function onPickStatementDate(value: { selectedValues: string[] }): void {
  const [y, m, d] = value.selectedValues
  statementDate.value = dayjs(`${y}-${m}-${d}`).format('YYYY-MM-DD')
  datePickerValue.value = [y ?? '', m ?? '', d ?? '']
  datePickerShow.value = false
  void reloadStatements()
}

// ---------- Tab 懒加载 ----------
const loadedTabs = ref<Set<number>>(new Set())

watch(activeTab, (tab) => {
  if (loadedTabs.value.has(tab)) return
  loadedTabs.value.add(tab)
  if (tab === 1) void reloadSections()
  if (tab === 2) void reloadSlots()
  if (tab === 3) void reloadStatements()
})

onMounted(() => {
  void reloadMenu()
  loadedTabs.value.add(0)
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

  &__tabs {
    margin-bottom: var(--app-space-4);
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

  // ===== Tab 1 栏目管理 =====
  &__sections {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
    gap: var(--app-space-3);
  }

  &__section {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__section-info {
    display: flex;
    min-width: 0;
    flex-direction: column;
    margin-right: var(--app-space-3);
  }

  &__section-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__section-meta {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__section-off {
    color: var(--app-color-text-4);
  }

  &__section-actions {
    display: flex;
    flex-shrink: 0;
    gap: var(--app-space-2);
  }

  &__tab-action {
    display: flex;
    justify-content: center;
    margin-top: var(--app-space-5);
  }

  &__attach {
    padding: var(--app-space-4);
  }

  &__attach-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__attach-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__attach-list {
    max-height: 320px;
    overflow-y: auto;
  }

  &__attach-item {
    padding: var(--app-space-2) 0;
  }

  &__attach-foot {
    padding: var(--app-space-3) 0 0;
  }

  // ===== Tab 2 时段维护 =====
  &__slots {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
    gap: var(--app-space-3);
  }

  &__slot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__slot-info {
    display: flex;
    min-width: 0;
    flex-direction: column;
  }

  &__slot-window {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__slot-meta {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__slot-status {
    align-self: flex-start;
    margin-top: 4px;
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-success);
    font-size: var(--app-font-xs);
    background: var(--app-color-success-soft, rgba(7, 193, 96, 0.12));

    &--off {
      color: var(--app-color-text-3);
      background: var(--app-color-bg-page);
    }
  }

  &__slot-none {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__slot-edit-window {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  // ===== Tab 3 对账单 =====
  &__statement-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--app-space-3);
    padding: var(--app-space-2) var(--app-space-4);
    margin-bottom: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__statement-date {
    flex: 1;
    padding: 0;
    background: transparent;
  }

  &__statement-cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--app-space-3);
  }

  &__statement-card {
    display: flex;
    flex-direction: column;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__statement-label {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__statement-value {
    font-weight: var(--app-font-weight-bold);
  }
}
</style>
