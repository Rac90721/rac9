<template>
  <div class="login-page">
    <div class="login-page__brand">
      <div class="login-page__logo">校</div>
      <h1 class="login-page__title">校园外卖</h1>
      <p class="login-page__subtitle">档口好味道 · 送到楼下</p>
    </div>

    <div class="login-page__form">
      <!-- v4.1 修复：已登录横幅 + 切换账号（旧会话残留时可在此主动换身份，不再被守卫弹回本端） -->
      <div v-if="userStore.isLoggedIn" class="login-page__session-banner">
        <span class="login-page__session-text">
          当前身份：{{ currentIdentityText }}（ID {{ userStore.userInfo?.userId }}）
        </span>
        <button class="login-page__session-switch" type="button" @click="onSwitchAccount">
          切换账号
        </button>
      </div>

      <!-- 身份切换：学生 / 商家 / 骑手（批次 B-1 + 四期 A） -->
      <van-tabs v-model:active="loginMode" shrink background="transparent" class="login-page__tabs">
        <van-tab title="学生登录" />
        <van-tab title="商家登录" />
        <van-tab title="骑手登录" />
      </van-tabs>

      <!-- ============ 学生模式 ============ -->
      <template v-if="loginMode === 0">
      <!-- 认证方式：验证码 / 密码（均为后端真实支持） -->
      <van-tabs v-model:active="activeMode" shrink background="transparent" class="login-page__tabs">
        <van-tab title="验证码登录" />
        <van-tab title="密码登录" />
      </van-tabs>

      <!-- 手机号（两方式共用） -->
      <van-field
        v-model="phone"
        type="tel"
        maxlength="11"
        label="手机号"
        placeholder="请输入手机号"
        clearable
        class="login-page__field"
      />

      <!-- 验证码模式 -->
      <template v-if="activeMode === 0">
        <van-field
          v-model="smsCode"
          type="digit"
          maxlength="6"
          label="验证码"
          placeholder="请输入 6 位验证码"
          class="login-page__field"
        >
          <template #button>
            <van-button
              size="small"
              plain
              type="primary"
              :disabled="smsCountdown > 0 || phoneInvalid"
              @click="onSendSms"
            >
              {{ smsCountdown > 0 ? `${smsCountdown}s 后重发` : '获取验证码' }}
            </van-button>
          </template>
        </van-field>
        <p class="login-page__hint">联调期验证码仅打印在后端服务日志中（接口不返回）</p>
      </template>

      <!-- 密码方式 -->
      <template v-else>
        <van-field
          v-model="password"
          type="password"
          label="口令"
          placeholder="请输入口令（8 位以上）"
          class="login-page__field"
          @keyup.enter="onLogin"
        />
      </template>
      </template>

      <!-- ============ 商家模式 ============ -->
      <template v-else-if="loginMode === 1">
        <van-field
          v-model="shopUserId"
          type="digit"
          label="商家账号"
          placeholder="请输入商家账号 ID"
          clearable
          class="login-page__field"
        />
        <van-field
          v-model="password"
          type="password"
          label="口令"
          placeholder="请输入登录口令"
          class="login-page__field"
          @keyup.enter="onLogin"
        />
        <p class="login-page__hint">
          演示账号：ID <b>10</b>（二食堂店长）/ <b>11</b>（店员）/ <b>12</b>（一食堂）/ <b>13</b>（便利店）· 口令 <b>shop-{ID}-2026</b>（如 shop-10-2026）
        </p>
      </template>

      <!-- ============ 骑手模式（四期 A：真实 RIDER 口令登录） ============ -->
      <template v-else>
        <van-field
          v-model="riderUserId"
          type="digit"
          label="骑手账号"
          placeholder="请输入骑手 ID"
          clearable
          class="login-page__field"
        />
        <van-field
          v-model="password"
          type="password"
          label="口令"
          placeholder="请输入登录口令"
          class="login-page__field"
          @keyup.enter="onLogin"
        />
        <p class="login-page__hint">
          演示账号：骑手 <b>1~6</b>（Mock 口令 <b>rider-{ID}-2026</b>；真实联调用后端 seed 口令）
        </p>
      </template>

      <!-- 协议勾选（学生模式）：未勾选不可登录 -->
      <div v-if="loginMode === 0" class="login-page__agreement">
        <van-checkbox v-model="agreed" icon-size="14px" shape="round">
          <span class="login-page__agreement-text">
            已阅读并同意
            <a class="login-page__agreement-link" @click.prevent="onAgreement('《用户协议》')">《用户协议》</a>
            与
            <a class="login-page__agreement-link" @click.prevent="onAgreement('《隐私政策》')">《隐私政策》</a>
          </span>
        </van-checkbox>
      </div>

      <!-- 登录按钮（loading 态） -->
      <van-button
        type="primary"
        round
        block
        class="login-page__submit"
        :loading="submitting"
        :disabled="submitting"
        @click="onLogin"
      >
        登录
      </van-button>

      <!-- 一键填入测试账号（演示丝滑） -->
      <div class="login-page__quick">
        <button v-if="loginMode === 0" class="login-page__quick-btn" type="button" @click="fillStudent">
          一键填入学生测试账号
        </button>
        <button v-else-if="loginMode === 1" class="login-page__quick-btn" type="button" @click="fillMerchant">
          一键填入商家测试账号
        </button>
        <button v-else class="login-page__quick-btn" type="button" @click="fillRider">
          一键填入骑手测试账号
        </button>
      </div>

      <!-- 校园统一身份认证占位（后端无学号登录，UI 占位） -->
      <div class="login-page__unified">
        <span>校园统一身份认证（学号）</span>
        <span class="login-page__unified-tag">暂未开放</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { deleteSession, postSmsCode } from '@/api/auth'
import { useCountdown } from '@/hooks/useCountdown'
import { useUserStore } from '@/store/user'
import { errorMessage, normalizeError } from '@/utils/error'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

// ---------- 表单 ----------
const loginMode = ref(0) // 0=学生 1=商家（批次 B-1） 2=骑手（四期 A）
const activeMode = ref(0) // 学生：0=验证码 1=密码
const phone = ref('')
const smsCode = ref('')
const password = ref('')
const shopUserId = ref('')
const riderUserId = ref('')
const agreed = ref(false)
const submitting = ref(false)

const phoneInvalid = computed(() => !/^1\d{10}$/.test(phone.value))

// ---------- v4.1 修复：已登录横幅 / 切换账号 ----------
const IDENTITY_TEXT: Record<string, string> = { STUDENT: '学生', SHOP: '商家', RIDER: '骑手', OPS: '运营' }
const currentIdentityText = computed(
  () => IDENTITY_TEXT[userStore.userInfo?.principal ?? ''] ?? '未知身份',
)

async function onSwitchAccount(): Promise<void> {
  try {
    await deleteSession({ silent: true })
  } catch {
    // 401 亦清本地（登出为客户端清理语义）
  }
  userStore.clear()
  showToast('已退出，可登录其他账号')
}

// ---------- 验证码 60s 倒计时（复用 useCountdown：deadline = 发送成功时刻 + 60s） ----------
const smsDeadline = ref<number | null>(null)
const { remainingMs } = useCountdown(smsDeadline)
const smsCountdown = computed(() => Math.max(0, Math.ceil(remainingMs.value / 1000)))

async function onSendSms(): Promise<void> {
  if (phoneInvalid.value) {
    showToast('请输入正确的手机号')
    return
  }
  try {
    await postSmsCode(phone.value, { silent: true })
    showToast('验证码已发送（查看后端日志）')
    smsDeadline.value = Date.now() + 60_000 // 与后端 60s 节流一致
  } catch (err) {
    showToast(errorMessage(normalizeError(err)))
  }
}

// ---------- 登录（学生/商家/骑手三模式） ----------
async function onLogin(): Promise<void> {
  if (submitting.value) return
  // v4.1 修复：登录前清残留会话（旧 token/userInfo 不干扰新身份写入与守卫分流）
  if (userStore.isLoggedIn) userStore.clear()

  // 商家模式校验
  if (loginMode.value === 1) {
    if (!/^\d+$/.test(shopUserId.value)) {
      showToast('请输入商家账号 ID')
      return
    }
    if (password.value.length === 0) {
      showToast('请输入登录口令')
      return
    }
    submitting.value = true
    try {
      const ok = await userStore.login({
        principal: 'SHOP',
        userId: Number(shopUserId.value),
        password: password.value,
      })
      if (!ok) {
        showToast('登录异常，请重试')
        return
      }
      showToast('登录成功')
      // v4.1 P1：redirect 仅采纳商家端路径，跨端（/student 等）回落工作台——防串端
      const redirect =
        typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/admin')
          ? route.query.redirect
          : '/admin/orders'
      void router.replace(redirect)
    } catch (err) {
      showToast(errorMessage(normalizeError(err)))
    } finally {
      submitting.value = false
    }
    return
  }

  // 骑手模式（四期 A：真实 RIDER 口令登录）
  if (loginMode.value === 2) {
    if (!/^\d+$/.test(riderUserId.value)) {
      showToast('请输入骑手 ID')
      return
    }
    if (password.value.length === 0) {
      showToast('请输入登录口令')
      return
    }
    submitting.value = true
    try {
      const ok = await userStore.login({
        principal: 'RIDER',
        userId: Number(riderUserId.value),
        password: password.value,
      })
      if (!ok) {
        showToast('登录异常，请重试')
        return
      }
      showToast('登录成功')
      // v4.1 P1：redirect 仅采纳骑手端路径，跨端回落工作台——防串端
      const redirect =
        typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/rider')
          ? route.query.redirect
          : '/rider'
      void router.replace(redirect)
    } catch (err) {
      showToast(errorMessage(normalizeError(err)))
    } finally {
      submitting.value = false
    }
    return
  }

  // 学生模式（原逻辑）
  if (phoneInvalid.value) {
    showToast('请输入正确的手机号')
    return
  }
  if (!agreed.value) {
    showToast('请先阅读并同意用户协议与隐私政策')
    return
  }
  if (activeMode.value === 0 && smsCode.value.length !== 6) {
    showToast('请输入 6 位验证码')
    return
  }
  if (activeMode.value === 1 && password.value.length === 0) {
    showToast('请输入口令')
    return
  }

  submitting.value = true
  try {
    const ok = await userStore.login({
      principal: 'STUDENT',
      phone: phone.value,
      smsCode: activeMode.value === 0 ? smsCode.value : undefined,
      password: activeMode.value === 1 ? password.value : undefined,
    })
    if (!ok) {
      // 三方未绑定形态（STUDENT 登录不会出现，防御性处理）
      showToast('登录异常，请重试')
      return
    }
    showToast('登录成功')
    // 回跳：redirect 参数（守卫/加购拦截带过来的路径）或首页
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/student/home'
    void router.replace(redirect)
  } catch (err) {
    // 账号不存在/口令错/不在试点名单等 422：错误码映射展示
    showToast(errorMessage(normalizeError(err)))
  } finally {
    submitting.value = false
  }
}

// ---------- 一键填入测试账号（seed 数据：见 backend-ref/sql/seed.sql） ----------
function fillStudent(): void {
  activeMode.value = 1 // 切到密码方式
  phone.value = '13800000001'
  password.value = 'student-1-2026'
  agreed.value = true
  showToast('已填入学生账号，直接点登录')
}

function fillMerchant(): void {
  shopUserId.value = '10'
  password.value = 'shop-10-2026'
  showToast('已填入商家账号（二食堂店长），直接点登录')
}

function fillRider(): void {
  riderUserId.value = '1'
  password.value = 'rider-1-2026'
  showToast('已填入骑手账号（骑手 1 号），直接点登录')
}

// ---------- 协议链接 ----------
function onAgreement(name: string): void {
  const type = name === '《隐私政策》' ? 'privacy' : 'user'
  void router.push({ path: '/agreement', query: { type } })
}
</script>

<style scoped lang="scss">
.login-page {
  min-height: 100vh;
  padding: 0 var(--app-space-6);
  background: var(--app-color-bg-card);

  &__brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--app-space-8) 0 var(--app-space-6);
  }

  &__logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: 30px;
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__title {
    margin: var(--app-space-3) 0 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__subtitle {
    margin: var(--app-space-1) 0 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  // v4.1 修复：已登录横幅 + 切换账号
  &__session-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-3) var(--app-space-4);
    margin-top: var(--app-space-4);
    border-radius: var(--app-radius-lg);
    color: var(--app-color-primary-deep);
    background: var(--app-color-primary-soft);
  }

  &__session-text {
    font-size: var(--app-font-sm);
  }

  &__session-switch {
    padding: 4px 12px;
    border: 1px solid var(--app-color-primary);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: transparent;
    cursor: pointer;
  }

  &__tabs {
    margin-bottom: var(--app-space-3);
  }

  &__field {
    margin-bottom: var(--app-space-3);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-page);
  }

  &__hint {
    margin: -6px 0 var(--app-space-3);
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__agreement {
    margin: var(--app-space-2) 0 var(--app-space-4);
  }

  &__agreement-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__agreement-link {
    color: var(--app-color-info);
    text-decoration: none;
  }

  &__submit {
    margin-bottom: var(--app-space-4);
  }

  &__quick {
    display: flex;
    justify-content: center;
    margin-bottom: var(--app-space-3);
  }

  &__quick-btn {
    padding: 4px 14px;
    border: 1px dashed var(--app-color-primary);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: transparent;
    cursor: pointer;
  }

  &__unified {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__unified-tag {
    margin-left: var(--app-space-1);
    padding: 1px 6px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
  }
}
</style>
