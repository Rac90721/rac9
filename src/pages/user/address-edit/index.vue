<template>
  <div class="address-edit">
    <van-nav-bar :title="isEdit ? '编辑地址' : '新增地址'" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 表单（字段对齐 V3 后端契约：contactName/contactPhone/campusId/detail） -->
    <van-cell-group inset class="address-edit__group">
      <van-field
        v-model="form.contactName"
        label="联系人"
        placeholder="请输入联系人姓名"
        maxlength="20"
        clearable
      />
      <van-field
        v-model="form.contactPhone"
        type="tel"
        label="手机号"
        placeholder="请输入 11 位手机号"
        maxlength="11"
        clearable
      />
      <van-field
        :model-value="campusText"
        label="校区"
        placeholder="请选择校区"
        readonly
        is-link
        @click="campusSheetShow = true"
      />
      <van-field
        v-model="form.detail"
        type="textarea"
        rows="2"
        autosize
        label="详细地址"
        placeholder="楼栋 / 教室等（如：东区 3 栋 512 室）"
        maxlength="60"
        show-word-limit
      />
    </van-cell-group>

    <!-- 保存 -->
    <div class="address-edit__footer">
      <van-button type="primary" round block :loading="saving" :disabled="saving" @click="onSave">
        保存
      </van-button>
    </div>

    <!-- 校区选择（V3 已有 GET /campuses，第二批接入名称；当前按交付点派生显示「校区 N」） -->
    <van-action-sheet
      v-model:show="campusSheetShow"
      :actions="campusOptions"
      cancel-text="取消"
      @select="onSelectCampus"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { createAddress, getAddressList, updateAddress } from '@/api/address'
import { getCampuses } from '@/api/browse'
import type { AddressInput } from '@/types/address'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => typeof route.params.id === 'string' && route.params.id !== '')

// ---------- 表单（V3 后端契约；deliveryPointId 暂不收集，后续随交付点选择器接入） ----------
const form = ref<AddressInput>({
  contactName: '',
  contactPhone: '',
  campusId: 0,
  detail: '',
})

// ---------- 校区选项（V3 GET /campuses；进页按需加载，无需虚拟列表——
// 试点规模校区个位数，接口返回全部 ACTIVE；若未来校区 >20 个再考虑虚拟列表/搜索） ----------
interface CampusOption {
  campusId: number
  campusName: string
}

const campusList = ref<CampusOption[]>([])
const campusSheetShow = ref(false)

const campusOptions = computed(() =>
  campusList.value.map((c) => ({ name: c.campusName, value: c.campusId })),
)

const campusText = computed(
  () => campusList.value.find((c) => c.campusId === form.value.campusId)?.campusName ?? '',
)

function onSelectCampus(action: { value: number }): void {
  campusSheetShow.value = false
  const campus = campusList.value.find((c) => c.campusId === action.value)
  if (!campus) return
  form.value.campusId = campus.campusId
}

// ---------- 编辑模式回填 ----------
onMounted(async () => {
  try {
    const campuses = await getCampuses(undefined, { silent: true })
    campusList.value = campuses.map((c) => ({ campusId: c.id, campusName: c.name }))
  } catch {
    // 校区加载失败：保持空选项，保存时校验拦截
  }

  if (isEdit.value) {
    const list = await getAddressList(undefined, { silent: true })
    const target = list.find((a) => a.id === Number(route.params.id))
    if (!target) {
      showToast('地址不存在')
      void router.replace('/student/user/address-list')
      return
    }
    form.value = {
      contactName: target.contactName,
      contactPhone: target.contactPhone,
      campusId: target.campusId,
      deliveryPointId: target.deliveryPointId ?? null,
      detail: target.detail,
    }
  }
})

// ---------- 校验与保存 ----------
const saving = ref(false)

function validate(): string | null {
  if (!form.value.contactName.trim()) return '请输入联系人姓名'
  if (!/^1\d{10}$/.test(form.value.contactPhone)) return '请输入正确的 11 位手机号'
  if (form.value.campusId === 0) return '请选择校区'
  if (!form.value.detail.trim()) return '请输入详细地址（楼栋/教室）'
  return null
}

async function onSave(): Promise<void> {
  if (saving.value) return
  const invalid = validate()
  if (invalid) {
    showToast(invalid)
    return
  }
  saving.value = true
  try {
    const input: AddressInput = {
      contactName: form.value.contactName.trim(),
      contactPhone: form.value.contactPhone,
      campusId: form.value.campusId,
      detail: form.value.detail.trim(),
    }
    if (isEdit.value) {
      await updateAddress(Number(route.params.id), input)
    } else {
      await createAddress(input)
    }
    showToast('保存成功')
    void router.replace('/student/user/address-list')
  } catch (err) {
    showToast(err instanceof Error && err.message ? err.message : '保存失败，请重试')
  } finally {
    saving.value = false
  }
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.address-edit {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__group {
    margin-top: var(--app-space-3);
  }

  &__footer {
    margin-top: var(--app-space-6);
    padding: 0 var(--app-space-4);
  }
}
</style>
