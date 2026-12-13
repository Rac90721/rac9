<div align="center">

# 🍱 校园外卖 · Campus Delivery H5

**校内食堂档口外卖平台移动端** — 对标美团/饿了么的校园场景落地
选档口 → 菜单加购 → 结算报价 → 支付 → 订单跟踪 → 评价 → 优惠券

[![Vue 3.4](https://img.shields.io/badge/Vue-3.4-42b883?style=flat-square&logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![TypeScript 5.5](https://img.shields.io/badge/TypeScript-5.5-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 5](https://img.shields.io/badge/Vite-5.4-646cff?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Pinia 2](https://img.shields.io/badge/Pinia-2.2-f7d13b?style=flat-square)](https://pinia.vuejs.org/)
[![Vant 4](https://img.shields.io/badge/Vant-4.10-07c160?style=flat-square)](https://vant-ui.github.io/vant/)
[![TailwindCSS 3](https://img.shields.io/badge/TailwindCSS-3.4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-120_tests-6e9f18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E_9步链路-2ead33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)
[![TypeScript 0 any](https://img.shields.io/badge/TS-0_any-3178c6?style=flat-square)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9-f69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io/)

</div>

---

## ✨ 项目简介

面向高校校园的食堂外卖 H5：学生下单校内食堂档口，**配送到宿舍/教学楼交付点**（自取模式后端开发中）。前端从零搭建、**严格以后端接口契约为准**（27 项差异清单化管理），全链路含：登录鉴权、档口浏览、SKU 多规格加购、搜索、结算报价、收银台、订单跟踪、评价、优惠券、地址簿、售后。

**核心功能全景（双端联动）**：

```
C 端（学生 /student）：
  登录鉴权（验证码/密码双模式 + 守卫白名单/回跳）
    → 首页（交付点 + 金刚区分类 + Banner 轮播 + 满减标签 + 搜索入口）
      → 独立搜索页（历史/热门 + 商家/商品双 Tab + 防抖 + 关键词高亮防 XSS）
        → 档口页（公告/评分 + 点餐/评价双 Tab + 分类锚点吸顶 + SKU 多组弹窗 + 抛物线飞入）
          → 购物车（跨店冲突确认）→ 结算（**预定时间选择器 15 分钟颗粒 + 凑单神器
            + 优惠券抵扣 + 会员免配送费** + 备注/餐具）
            → 收银台（倒计时 + Mock 支付真实入账）→ 订单（状态机 + 轮询 + 倒计时）
              → 配送跟踪（**地图经纬度投影平滑移动** + 骑手卡片 + 收货码 + 距您 X 米·Y 分钟）
                → 评价 → 再来一单
个人中心（地址簿 / 领券中心 / **会员卡** / 退出登录）

B 端（商家 /admin，桌面两栏）：
  商家登录（SHOP 守卫防越权）→ 订单工作台（**Web Audio 三连音新单提示
    + 3 分钟接单倒计时 + 乐观锁接单/拒单/出餐 + 取餐码**）
    → 菜品管理（上下架/改价/调库存 —— 与学生端实时联动）
```

## 🔥 架构设计亮点

| 亮点 | 说明 |
|---|---|
| **TS 契约驱动** | 全量类型对齐后端接口字典（字段全可空、non_null 序列化语义）；**全项目 0 个 any**（ESLint 强制，unknown + 类型收窄） |
| **状态防御** | 幂等键防重复下单（失败重试沿用同键）+ 乐观锁 expectedVersion + 401 节流拦截（5s 防并发弹窗）+ 异常坐标三重校验（杜绝地图白屏）+ 金额全分整数计算 |
| **安全细节** | 关键词高亮**模板渲染防 XSS**；图片统一 AppImage（懒加载 + 破图兜底）；localStorage 按用户隔离 |
| **性能 -44%** | Vant 按需引入 + 全路由懒加载：主包 **412KB → 217KB（gzip 153KB → 85.6KB）** |
| **弱网韧性** | 轮询静默重试（失败不弹 Toast）+ 页面隐藏暂停 + 骨架屏/空态/错误重试三态全覆盖 |
| **测试金字塔** | Vitest **120 个单测**（价格/时间/地理/搜索/评价/优惠券/会员/时间网格跨天边界/地图投影）+ Playwright **E2E 9 步核心链路**（有状态 API Mock，不依赖后端可独立复现） |
| **双端联动** | 学生端下单 → 商家端 5s 轮询感知 + 语音提示；商家上下架 → 学生端菜单实时售罄置灰；状态机与乐观锁贯穿两端 |
| **营销体系** | 凑单神器（精准推荐 + 达标自动消失）、预定时间选择器（跨天 15 分钟颗粒 + 23:50 边界单测）、会员卡（渐变卡面 + 免配送费真实减免）、优惠券门槛与满减标签 |
| **地图方案** | 无 Key 静默降级：骑手经纬度 → 等距圆柱投影 → SVG 路线平滑移动（CSS 过渡）；高德 Key 就绪后一键启用真地图（useAmap 三步启用文档） |
| **工程规范** | ESLint 9 flat + Stylelint + Prettier + 六项封板检查全绿 + Conventional Commits |
| **开发体验** | **Dev 环境内置 API Mock**（无后端完整演示全链路，与 E2E 共用一套 mock 数据）+ NProgress + 滚动锁 + 390 设计 token |

## 🧭 目录结构

```
frontend/
├── src/
│   ├── api/                  # 请求层：axios 封装 + useRequest + 分域接口（auth/browse/order/payment/tracking/address/review/coupon）
│   ├── hooks/                # useOrderSubmit / usePay / usePolling / useCountdown / useDeliveryTrack / useReorder / usePageScrollLock
│   ├── store/                # Pinia：user / cart / shop / home（localStorage 持久化 + 按用户隔离）
│   ├── components/
│   │   ├── common/           # Money / OrderStatusTag / EmptyState / LoadingSkeleton / BottomBar / AppImage / HighlightText
│   │   └── business/         # ShopCard / DishItem / MenuSkuPopup / CartBar / OrderCard / RouteMap / RiderCard
│   │                         # CategoryIcons / HomeBanner / DeliverySlotSheet / ReviewPanel / CouponSelectSheet / SearchBar …
│   ├── pages/                # login / search / student(10页) / user(4页) / common / Placeholder / NotFound
│   ├── router/               # history 路由 + 守卫（白名单/回跳/身份校验）+ NProgress
│   ├── types/                # 全量类型（home/search/review/coupon/order/payment/address…）
│   ├── constants/            # 枚举 + 状态机映射 + 运营配置（金刚区/Banner/热门词）+ API 路径
│   ├── utils/                # format / geo / price / search / review / coupon / camelize / error / idempotency
│   └── styles/               # 设计 token + Vant 主题桥接 + mixins + 飞入动画
├── mock/                     # dev-mock vite 插件（无后端演示，复用 E2E mock 数据）
├── tests/
│   ├── unit/                 # Vitest 84 用例（7 个文件）
│   └── e2e/                  # Playwright：核心链路 9 步 + 有状态 API Mock
├── playwright.config.ts      # 移动端仿真 + webServer + HTML 报告
├── vite.config.ts            # 别名 / proxy / Vant 按需 / dev-mock
└── README.md
```

## 🚀 本地运行与测试指南

```bash
# 环境：Node ≥ 18（建议 20+）、pnpm 9

pnpm install          # 安装依赖

# 开发（VITE_DEV_MOCK=true 时无需后端即可完整演示全链路）
pnpm dev              # http://localhost:5173（手机真机：pnpm dev -- --host 0.0.0.0）
# 联调真实后端：.env.development 中 VITE_DEV_MOCK=false（请求走 proxy → 127.0.0.1:8080）

# 单元测试（84 用例）
pnpm test

# E2E（自动拉起 dev server + API Mock，无需后端）
pnpm e2e               # 首次需下载浏览器：
                       # PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright npx playwright install chromium
npx playwright show-report   # 可视化 HTML 报告

# 质量检查与构建
pnpm type-check       # vue-tsc --noEmit（strict + 0 any）
pnpm lint             # ESLint
pnpm lint:style       # Stylelint
pnpm build            # 生产构建（含类型检查）
```

## 📌 联调状态

- 与后端 27 项接口差异清单化管理：**V3 已闭环 11 项**（含全部 P0：Mock 支付闭环、时段列表接口）；剩余项见 [`docs/后端终极催办清单.md`](../docs/后端终极催办清单.md)。
- 评价/优惠券/地址簿均为「演示级实现 + REST 签名预留」：后端接口落地后仅替换 api 层实现文件，页面零改动。
- 完整契约与降级说明见 [`docs/前端数据字典.md`](../docs/前端数据字典.md)。
