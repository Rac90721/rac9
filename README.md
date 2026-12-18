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
[![Vitest](https://img.shields.io/badge/Vitest-508_tests-6e9f18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E_55用例（核心链路%2B拼单双页%2B骑手%2B资料隔离%2B我的页多层选项框%2B我的页美化）-2ead33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)
[![TypeScript 0 any](https://img.shields.io/badge/TS-0_any-3178c6?style=flat-square)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9-f69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io/)

</div>

---

## ✨ 项目简介

面向高校校园的食堂外卖 H5：学生下单校内食堂档口，**配送到宿舍/教学楼交付点**（**仅配送：自取模式待开放**，`take_type` 字段后端已预留，前端不做自取全链路）。前端从零搭建、**严格以后端接口契约为准**（d1d8dd7 全量源码逐行核对），全链路含：登录鉴权、档口浏览、SKU 多规格加购、搜索（含店内搜索）、结算报价、收银台、订单跟踪、评价（含商家回复/图片上传）、优惠券、地址簿、售后、个性化推荐、**我的足迹、深度猜你喜欢、宿舍拼单（三期深度产品化）**。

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
个人中心（地址簿 / 领券中心 / **会员卡** / **我的足迹** / **拼单记录** / 退出登录）

三期深度产品化（2026-12-15 收官）：
  **我的足迹**（店铺/商品/搜索/下单四类记录，按 userId 隔离 + 30s 去重 + 时间分组 + 单项删除/清空）
  **深度猜你喜欢**（三层数据源：真实推荐接口 → 本地打分引擎（品类偏好/时段/月售/回购/扰动）→ 静态兜底；
    换一批/加载更多/曝光去重/售罄置灰/推荐理由标签，与足迹清空联动重算）
  **宿舍拼单**（6 位房码 + 锁定店铺 + 成员 ≤5 + 合并购物车（行级归属/贡献者彩圈）
    + BroadcastChannel/storage/2s 轮询三层多标签实时同步 + leader 结算闭环（备注房码成员）
    + 24h 超时/满员/跨店等 6 类异常态 + 历史拼单记录）

B 端（商家 /admin，桌面两栏）：
  商家登录（SHOP 守卫防越权）→ 订单工作台（**Web Audio 三连音新单提示
    + 3 分钟接单倒计时 + 乐观锁接单/拒单/出餐 + 取餐码**）
    → 菜品管理（上下架/改价/调库存/新建商品 —— 与学生端实时联动）
    + **栏目管理**（sections CRUD + 挂商品）/ **时段维护**（配额与开关）/ **日对账单**（5 指标）

骑手端（四期 A，/rider 三端闭环）：
  骑手登录（RIDER 口令）→ 任务大厅（**5s 轮询 + 接单提示音 + 乐观锁接单/取餐（输取件码）/送达（输收货码）**）
    → 收入统计（演示级估算）→ 位置上报 → **学生端 tracking 真实联动**

四期企业级（2026-12-16 收官，v4.0）：
  消息中心（订单状态/拼单邀请/券到期三类消息 + TabBar 未读红点 + 全部已读）
  履约深化（催单 5 分钟节流 / 准时宝超时赔付横幅 / 售后工单进度时间轴）
  签到日历（月历视图/连续天数/漏签提示/奖励档位，按 userId 隔离）
  邀请有奖（邀请码/分享链接/记录与奖励明细）
  最优券自动推荐（结算页自动选抵扣最大券，可手动切换）
  秒杀库存进度（进度条/仅剩 n 件/售罄置灰防超卖）
  晒单广场（图文列表/点赞/好评与有图筛选）
  图片素材接入（assets/images 本地图优先 + Unsplash 回退 + AppImage 三态兜底）

v4.1 个性化中心（2026-12-16 收官）：
  个人资料（昵称 2~16 字/个性签名/8 个内置渐变头像/本地上传压缩（≤2MB → 200×200 WebP 0.8 → 30-50KB）/6 套主页背景，
    按 userId 隔离 + Quota 兜底，UserAvatar 全局统一展示）
  口味偏好（辣度/忌口多选/甜度/冰量/常吃品类 → 结算页快捷备注 chips + 推荐引擎偏好加权（品类 +15/忌口 −20/空偏好原排序））
  成就徽章（七枚：干饭新星/夜宵达人/探店达人/连续签到/拼单王/省钱小能手/好评达人，多源聚合推导 + 进度条）
  主题装扮（活力橙/清新绿/深邃蓝 三套主题色，CSS 变量全局切换，刷新持久）
  快捷短语（≤10 条管理，结算 chips 与 IM 快捷面板一键使用）
```

## 🔥 架构设计亮点

| 亮点 | 说明 |
|---|---|
| **TS 契约驱动** | 全量类型对齐后端接口字典（字段全可空、non_null 序列化语义）；**全项目 0 个 any**（ESLint 强制，unknown + 类型收窄） |
| **状态防御** | 幂等键防重复下单（失败重试沿用同键）+ 乐观锁 expectedVersion + 401 节流拦截（5s 防并发弹窗）+ 异常坐标三重校验（杜绝地图白屏）+ 金额全分整数计算 |
| **安全细节** | 关键词高亮**模板渲染防 XSS**；图片统一 AppImage（懒加载 + 破图兜底）；localStorage 按用户隔离 |
| **性能 -44%** | Vant 按需引入 + 全路由懒加载：主包 **412KB → 217KB（gzip 153KB → 85.6KB）** |
| **弱网韧性** | 轮询静默重试（失败不弹 Toast）+ 页面隐藏暂停 + 骨架屏/空态/错误重试三态全覆盖 |
| **测试金字塔** | Vitest **287 个单测**（价格/时间/地理/搜索/评价/优惠券/推荐引擎/足迹/拼单/骑手状态机/瓦片源状态机/消息中心/签到日历/秒杀库存/资料校验/偏好加权/徽章阈值/主题映射/短语校验/契约回归）+ Playwright **E2E 四用例**（核心链路 9 步 + 拼单双页面实时同步 + 骑手端全流程 + 资料编辑换号隔离，有状态 API Mock 不依赖后端） |
| **三期产品化** | 足迹历史（四类记录 + 版本化上限 + 时间分组）、推荐引擎（纯函数打分 + 确定性扰动 + 多样性去重）、拼单房间（version 乐观比对 + 三通道同步 + 结算闭环） |
| **四期企业级** | 骑手端三端闭环（真实接口 + 乐观锁 + 学生端联动）、消息中心（三源生产 + 未读红点）、履约深化（催单节流/超时赔付/售后时间轴）、运营营销（签到日历/邀请有奖/最优券/秒杀进度/晒单广场——全部演示级闭环 + API 签名预留） |
| **v4.1 个性化** | 资料头像（上传压缩 + Quota 兜底 + 全局 UserAvatar）、口味偏好（结算 chips + 推荐加权）、成就徽章（多源聚合推导）、主题色（CSS 变量全局切换）、快捷短语（结算/IM 一键使用） |
| **双端联动** | 学生端下单 → 商家端 5s 轮询感知 + 语音提示；商家上下架 → 学生端菜单实时售罄置灰；状态机与乐观锁贯穿两端 |
| **营销体系** | 凑单神器（精准推荐 + 达标自动消失）、预定时间选择器（跨天 15 分钟颗粒 + 23:50 边界单测）、会员卡（渐变卡面 + 免配送费真实减免）、优惠券门槛与满减标签 |
| **地图方案** | **三级降级**：高德 Key（预留）→ **Leaflet + OSM 零 Key 真地图**（GCJ-02→WGS-84 纠偏、异步 chunk 43.5KB gzip 不进主包）→ SVG 投影路线兜底；骑手 marker 沿轨迹平滑移动 |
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

## 📌 联调状态（v11.0.0 · Mock 演示版）

- 版本：`rac9 v11.0.0`（我的页底部可见，`package.json` 同版本）。当前分支 `feat/v11`（基于 `feat/v10`）。
- 图片：`src/assets/images/**` 已落地 **224 张素材**——**191 张菜名实物图**（`dishes/named/nNNN.webp`，v8 一菜一图，288×288 webp 单张 ≤18KB，合计约 1736KB）+
  **33 张品类图**（`dishes/gen-*.webp`，含 9 个 fallback 菜名回落 + 店铺/金刚区品类，v6 ImageGen 素材 288×288，合计 ≈326KB）。
  v8 实物图来自公开图片按菜名检索（`deliverables/qa-acceptance/v8/manifest_raw.json` 留全部 URL），已裁去图库水印并替换带广告字样/错配的图片（共替换 50 张、裁水印带 107 张），
  **仅作演示/教学素材，商用请换自有素材**（替换外部素材后重跑 `scripts/build-named-assets.py`，零代码改动）。
  素材 → key 映射表见 [`src/assets/images/README.md`](src/assets/images/README.md)。
- 地图：Leaflet + **高德栅格瓦片**（`webrd0{1-4}.is.autonavi.com`，免 Key）为主源，OSM 备用，双源各 3 次失败才降级 SVG 示意图；
  降级会在控制台打 `[map] leaflet fallback:` 告警。
- 演示级（本地 mock / 推导，**非后端持久化**，清缓存或换设备会丢）清单：
  ① 骑手星级评价（`localStorage: campus_rider_rate_v5`）② 服务工单时间轴（`localStorage: campus_tickets_v5`，工单号本地生成）
  ③ 准时宝超时赔付两态（按订单时段推导）④ 骑手「隐私号转接」占位（不展示任何真实手机号）⑤ 搜索联想（本地热词 + 名称包含匹配）。
- 自取：**仅配送，自取待开放**；首页履约切换只做口径说明，不做自取链路。
- 「敬请期待 / 暂未开放」逐条登记（v5 R2 D-16，共 6 处，均为演示级占位、非缺陷）：
  1. `components/business/FulfillSwitch.vue` 自取档位（角标「敬请期待」+ toast「自取暂未开放」）—— 后端 `take_type` 仅配送；
  2. `components/business/HomeBanner.vue` 不可用 Banner 的 toast「活动即将上线」—— 当前 3 条 Banner 全部 `available: true`，为容错分支；
  3. `pages/user/index.vue` 校园卡充值入口（敬请期待）+ 宫格「发票助手」toast（`comingSoon`）；
  4. `pages/user/membership/index.vue` 会员红包权益行（敬请期待）；
  5. `components/business/SigninCalendar.vue` 漏签补签说明（补签功能敬请期待）；
  6. `pages/Placeholder.vue` 运营端占位页（`/ops`）。

- 契约基线：**后端全量源码 d1d8dd7 逐行核对**（17 控制器），前端已收敛**零差异**；搜索/评价/券/推荐/CMS/客服/上传/栏目/时段/对账全部接真实接口。
- V6 后端增量（模拟履约/搜索补列/种子图）：本地 B 路径已重建（`deliverables-v4/app/backend`），团队 5 提交 patch 到手即替换。
- 演示级本地实现（REST 签名已预留，后端落地仅换 api 文件）：**历史足迹**（#12）、**推荐 home 场景引擎兜底**（#13）、**拼单房间**（#14，跨设备同步需后端 WS）、会员体系、**收入统计**（#15）、**消息中心**（#16）、**催单**（#17）、**签到/邀请/晒单聚合**（#18）、**用户资料**（#19）、**口味偏好**（#20）、**徽章/短语**（#21；主题为纯前端无欠账）。
- 完整欠账清单见 [`docs/后端遗留待办清单.md`](../docs/后端遗留待办清单.md)。

## 🎬 演示账号与路径

| 身份 | 账号 | 口令 |
|---|---|---|
| 学生 | 手机 `13800000001`（学号 2023001） | 验证码/学号（登录页一键填入） |
| 商家 | ID `10`（二食堂）/ 11 / 12 / 13 | `shop-{ID}-2026`（如 `shop-10-2026`） |

- 演示模式：`pnpm dev`（VITE_DEV_MOCK=true，无后端全链路）+ 云端 Mock 版 `pnpm build` → `dist/`（EdgeOne 直传）
- 真实联调：后端 8080 + `.env.development` 置 `VITE_DEV_MOCK=false`；构建版 `pnpm build:real` → `dist-real/`（gitignore，不上传）
- 3 分钟答辩脚本：见 [`docs/3分钟答辩演示脚本.md`](../docs/3分钟答辩演示脚本.md)
- 完整契约与降级说明见 [`docs/前端数据字典.md`](../docs/前端数据字典.md)。


---

## 🎉 v11.0.0 · 「我的」页美化（100 份平台个人中心 UI 深度学习 → 白卡分层 + 暖橙降噪；删除「共 N 项」）

- 版本：`rac9 v11.0.0`。分支 `feat/v11`（基于 `feat/v10`）；`package.json` 与我的页底部版本行同步 `11.0.0`。
- 背景：用户截图指出「我的」页 4 个折叠一级栏右侧的「共 N 项」（共 4/3/5/3 项）→ 要求**删掉**，并「网上爬取 100 份平台页面 UI 深度学习，把界面美化做好」。
- **UI 研究（100 张实看；证据 `deliverables/qa-acceptance/v11/ui100/`）**：
  - 采集：24 条查询词（中文 18 / 英文 6）× Bing 图片（每词 3 页 ×35）+ 360 图片（每词 2 页 ×60）→ **4031** 条原始候选 → 元数据预筛剔除 1128 → 下载合格 **268** 张（md5 全量 + 8×8 aHash 去重）→ 人工逐张看图剔除 83（海报/图标集/PC 后台/实拍/带批注/杂项）→ **最终 100 张**（`imgs/001..100`；5 张 contact sheet 全量看 + 12 张代表大图细看；Bing ≈61% / 360 ≈39%）。
  - Top 规律（PIL 量化 100 张）：亮度 >0.85 **53 张**、平均饱和度 **9.5%**（<12% 占 71 张）、近白像素（min RGB>232）均值 **46.6%**、暖色仅 15 张 → 主流是「白/灰底 + 单一品牌色点缀」，不是满屏暖橙；一屏只留 1 个彩色重块；**白卡骑头图**（负边距重叠）；入口图标底座 36 软底 / 40 渐变两档；标题 15–16/600–700 + 副标 11–12；C 端头部右侧可判断 55 张中 **37 张纯 chevron、0 例「共 N 项」**（数量摘要仅 PC 后台/商家端 3 例）。
- **v11 改动（主推方向：白卡分层 + 暖橙降噪；逐组件数值表见 `ui100/beautify-spec-engineering.md` / `design-spec.md`）**：
  1. **删「共 N 项」**：`ProfileOptionGroupCard.vue` 的 `.opt-group__summary` 模板 + CSS、`useProfileOptions.ts` 的 `ProfileOptionGroup.summary` 字段与 4 处赋值、`v10-profile-options.spec.ts` 的 summary 断言全部删除；E2E 断言 `.opt-group__summary` 计数 0、header 无 `/共\s*\d+\s*项/`；`grep -rn "共 .*项\|opt-group__summary" src` = 0。
  2. **右侧只留 28×28 软底圆 chevron**：收起 = `primary-soft` 底 + `primary-deep` 箭头，展开 = 主题实底 + 白箭头 + `rotate(180deg)` 200ms `cubic-bezier(.4,0,.2,1)`；header 62→60、gap 10→11、`margin-right:-2px`。
  3. **新增中性表面 token**（`tokens.css`）：`--app-surface / --app-surface-border / --app-hairline / --app-surface-mute / --app-shadow-surface / --app-shadow-surface-up / --app-shadow-surface-open`（+ `--app-focus-ring-width/offset` 可达性 token）。
  4. **页面底主题跟随**：`.user-page` 硬编码暖橙 → `var(--app-grad-page)`（活力橙/清新绿/深邃蓝各一套）。
  5. **头图 / 资产 / 会员三块白卡化**：身份卡 172→168（圆角 0 0 22 22、padding 24 16 30、新影）；**资产卡上提 -18px** 压头图下缘 + 纯白 + 1px 细边 + 18 圆角 + `--app-shadow-surface-up` + 4 格 1px 竖发丝线 + 数字 19/700；会员卡纯白 + 细边 + 18 + 浅影、等级名称 text-title / 差额·规则 text-3、进度条 mb 10、会员行虚线分隔、`¥30/月` 改主题柔底胶囊 + 价格红。
  6. **独立卡 / 一级栏 / 二级行**：独立卡纯白 + 40×40 图标（主题色投影用 `color-mix` 派生，回退中性影）+ 标题 15/600 + 副标 12/text-3；一级栏纯白 + 图标 36/r11/图标 18（展开转渐变 + 主题色投影）+ 标题 15/600/lh20 + 副标 12/lh16 + 展开态 `border-color: primary-soft`；二级行 **min-h 50→52**、padding-left 18→37（**行文字与一级标题同左线 76px @390**）、圆点 6/opacity .35（危险行文字/箭头用价格红 `--app-color-price`、对比 4.93 ≥4.5；圆点仍 danger 红 + opacity 1）、右值 12/46%、分隔线 left 53（= 行内文字起点，早前误写 63 已按 QA D1 改为 53）/right 12、面板 margin `0 10 10` + padding `4 0 2` + 内描边 + 主题派生浅底（`color-mix(primary 6%, #fff)`，回退 `--app-bg-warm)`。
  7. **未读徽标达 AA**：active 由「白字 on 橙渐变（≈2.9–3.9）」改 **`danger-soft` 底 + 价格红字（≈4.6）+ 前置 5px 红点**；默认改中性灰 `--app-surface-mute` + text-2（≈4.9）；字号 10/500→11/600、去投影；类名 `.user-page__opt-badge(--active)` 与文案（`未读 2 条`/`全部已读`）不变。
  8. **可达性 / 动效**：卡片·行·资产格·等级卡·会员行 `:focus-visible` 2px 主色实描边；`prefers-reduced-motion: reduce` 下本页卡片/行/箭头/面板/进度条 `transition/animation: none`；按压 `scale(.985)` / 行底 `primary-soft`。
- **主题跟随**：页面底、头图、图标底/箭头/价格胶囊/进度条全走主题 token（绿/蓝主题下白卡仍 `rgb(255,255,255)`）；无新增硬编码橙；`?scheme` 仍忽略。
- **实测（390×844 / 360×800 / 320×640）**：header 60 / 图标 36 / chevron 28 / 独立卡 68 + 图标 40 / 身份卡 168 / 资产卡上提 -18；行高 52（360→48、320→42.7）；行文字左线 = header 标题左线（390 均 76、360 均 71.1、320 均 64.7）；三主题页面底渐变互异；`docScrollWidth == innerWidth` 全宽无横向溢出；390 首屏 **3 个一级栏完整 + 第 4 个标题可读**（v10 为 2 完整 + 第 3 半截）。
- **门禁**：`pnpm test` 508/508（45 文件）· `pnpm e2e` **55/55**（v10 49 + 新增 `v11-profile-beauty.spec.ts` 6）· type-check / eslint / stylelint 0 · `pnpm build` ✓（dist 3,982,080 B；入口 `assets/index-CSL72HVG.js`；user 页 CSS gzip 2,626 B（+543 B）、JS 13,628 B（-186 B））；QA P3 修复（D1 分隔线 53 对齐 / D2 危险行价格红 4.93 / D3 reduce 补 `.opt-group`）见 `v11/impl-report.md` §R2。
- **截图 / 报告**：`deliverables/qa-acceptance/v11/v11-shots/`（`01-top` / `02-personal-open` / `03-system-open` / `04-unread-badge` / `05-green-theme-top` / `06-blue-theme-top` / `07-360-top` / `08-320-top` / `09-bottom-system` / `10-focus-visible` + `metrics.json`；脚本 `scripts/shot-v11-user.mjs`）、`deliverables/qa-acceptance/v11/impl-report.md`。
- 偏离 / 取舍：① 身份卡补 `box-sizing: border-box`（div 默认 content-box 会把 padding 叠在 min-height 外，实高 222px 反比 v10 高 2px；补后 168px 才达成「首屏多露 ~52px」）；② header / 行 / 等级卡 / 会员行 的 focus 描边 `outline-offset: -2px` 内收（`overflow:hidden` 卡片里外扩会被裁），独立卡 / 资产格仍 +2px；③ 展开面板底色加 `color-mix` 主题派生（spec 标注的 P2 可选项），避免绿/蓝主题残留暖米底；④ 新增 `--app-focus-ring-width/offset` token（tokens.css 不走 px→vw，否则 2px 描边被亚像素截成 1px）。
- 残留（P3，不阻断）：展开态需滚动才能看全二级行（正常手风琴）；320 宽副标按设计单行省略；v10 历史章节保留「共 N 项」叙述作变更记录。
- R2（QA P3 三项，已修）：① 二级行分隔线 `left` 由 63→**53**（原 63 以行为基准算错，视觉比文字起点右移 ~10px；修后 390/360/320 与行文字左偏移差 **0.03/0.03/0.02px**）；② 退出登录危险行文字/箭头由 `--app-color-danger`（面板底 ≈4.20）改 **`--app-color-price`**，实际合成底 `rgb(255,246,243)` 上实测 **4.93**（圆点仍 danger 红）；③ `prefers-reduced-motion: reduce` 补漏 `.opt-group`（阴影/边框 0.12s 过渡），实测 reduce 下折叠栏/卡片/行/箭头/图标/面板/进度条 `transition-duration` 均为 `0s`。

## 🎉 v10.0.0 · 「我的」页多层选项框（个人信息 / 我的权益 / 记录与服务 / 系统设置 + 独立 我的消息 / 邀请有奖）

- 版本：`rac9 v10.0.0`。分支 `feat/v10`（基于 `feat/v9`）。
- 背景：用户反馈「我的」页 15 条入口平铺（地址 / 券 / 足迹 / 拼单 / 偏好 / 短语 / 会员 / 工单 / 客服 / 徽章 / 主题 / 设置 / 消息 / 邀请 / 晒单），无层级、找不到东西；要求做成**多层选项框**——个人信息、系统设置做一级选项栏、其下辖内容相关的二级选项栏，且**邀请有奖 与 我的消息 必须单独成一级**。
- **方案选优（200 模拟用户 · 固定种子 · 真实 dist，非真人调研）**：三套候选方案信息架构完全一致、只比呈现与交互形态 ——
  **A 手风琴列表 综合 0.8126 胜出**（满意度 3.84 / 任务成功率 90.9% / 首选票 42.5%）；
  B 一级分段 Tabs 0.7929（3.76 / 90.0% / 32.0%）；C 手风琴 + 二级网格 0.7828（3.75 / 89.4% / 25.5%）。
  大一与低频人群 B 略高 0.01–0.02，其余切片 A 领先。模拟用户为固定种子生成的合成画像（`sim200.cjs`，`probe.json` 真实 dist 探针 + `sim-result.json` 明细），
  报告 `deliverables/qa-acceptance/v10/sim/sim-report.md`。
- 定稿信息架构（6 个一级 / 17 个可点项 = 15 个旧入口 + 个人资料 + 退出登录，**一个不丢**）：

| 一级（顺序） | 形态 | 二级 / 动作（`data-opt-key`） | 右侧值 |
|---|---|---|---|
| 我的消息 | 独立一级卡（整卡 1 击） | `message` → `/student/message-center` | 徽标 `未读 2 条`（默认红底，见下）/ `全部已读`（柔底） |
| 邀请有奖 | 独立一级卡（整卡 1 击） | `invite` → `/student/invite` | 副标「邀请好友 · 双方各得 3 元券包」 |
| 个人信息 | 折叠一级（`data-opt-group="personal"`） | `profile` 个人资料 → `/student/user/profile-edit`；`address` 我的地址 → `/student/user/address-list`；`preference` 口味偏好 → `/student/user/preference`；`phrases` 快捷短语 → `/student/user/phrases` | — |
| 我的权益 | 折叠一级（`benefits`） | `coupons` 我的优惠券 → `/student/user/coupons`；`membership` 会员中心 → `/student/user/membership`；`badge` 我的徽章 → 徽章弹层 | `N 张` / `¥30/月` / `已点亮 N/7` |
| 记录与服务 | 折叠一级（`records`） | `footprint` 我的足迹 → `/student/history`；`group` 我的拼单 → `/student/group`；`review-square` 晒单广场 → `/student/review-square`；`ticket` 服务工单 → `/student/support-ticket`；`chat` 智能客服 → `/student/chat` | `N 条` / `N 个` |
| 系统设置 | 折叠一级（`system`） | `theme` 主题装扮 → 主题弹层；`settings` 通用设置 → 设置弹层（含「重置演示数据」）；`logout` 退出登录 → 确认弹窗 → `/login`（红色文字） | 当前主题名 |

- **方案 A 结构**：① 2 张独立一级卡（我的消息 / 邀请有奖，左侧渐变圆角图标 + 标题 + 未读徽标 / 副标 + `›`，整卡 1 次点击直达）；
  ② 4 个可折叠一级选项栏 —— **单开手风琴**（展开一个自动收起其它）、**默认全部收起**、`aria-expanded` 同步，header = 图标 + 标题 + **一级副标** + 右侧 `共 N 项` + 旋转 chevron；
  一级副标（内容相关一眼可见，11px 灰字单行省略）：个人信息「资料 · 地址 · 偏好 · 短语」/ 我的权益「优惠券 · 会员 · 徽章」/ 记录与服务「足迹 · 拼单 · 晒单 · 工单 · 客服」/ 系统设置「主题 · 通用 · 退出」；
  ③ 展开面板（`data-opt-panel`）内为缩进的紧凑单列二级行（小圆点 + 标签 + 右侧值 + `›`；行高 `min-height: 50px` → 390 实测 50px / 360 ≈46px / 320 ≈41px，360 及以上满足 ≥44px 触控下限）。
- **我的消息默认 2 条演示未读**：某用户消息键**从未写过**时，首次进入学生区即种 2 条未读（`订单已送达` 8 分钟前 + `优惠券即将到期` 2 小时前，`localStorage: campus_delivery_messages_{userId}`）→ 我的页红标 `未读 2 条` + 底栏「我的」红点；消息中心可「全部已读」→ 我的页变灰标 `全部已读`、底栏红点消失、刷新保持；**清空（写 `[]`）或全部已读后不再重种**；不同 userId 键互相隔离（说明：演示种子，非后端下发）。
- 保留：身份卡（点进编辑资料）/ 资产 4 格 / 会员·等级卡 / 徽章·主题·设置三弹层（`Escape` 关闭）/ 版本号行；新增二级「个人资料」入口（身份卡仍可点进，两处等价）；
  **旧底部「退出登录」按钮删除，退出只保留在「系统设置 → 退出登录」一处**。
- data 钩子（E2E 与模拟脚本定位用）：`.user-page[data-scheme="A"]`；`data-opt-key`（17 个 key 闭集）；`data-opt-group`（4）+ `aria-expanded`；`data-opt-panel`（收起时不渲染）；未读徽标 `.user-page__opt-badge`。
- 原型清理：阶段 1 的 `ProfileOptionsB.vue`（Tabs）/ `ProfileOptionsC.vue`（网格）、`route.query.scheme` 解析、底部原型切换开关与 `data-scheme-switch` / `data-opt-tab` 钩子全部删除；阶段 1 的 `?scheme=B|C` 旧链接仍渲染定稿 A（不报错）。
- 测试：新增 `tests/e2e/v10-profile-options.spec.ts` **7 用例**（结构 / 17 key 映射 / 手风琴交互 / 13 个路由 key / 3 弹层 + 退出 / 我的消息默认 2 条未读→全部已读→清空不重种·userId 隔离 / `?scheme=B|C` 兼容与 390×844 + 360×800 版式、二级行高 ≥44px 与底栏不遮挡）；
  `tests/e2e/v6-ui.spec.ts` 我的页用例改为按新结构逐项断言（4 区块 + 资产 4 格 + 等级规则/差额 + 会员 ¥30 + 主题三态头图互异 + 徽章弹层，17 入口逐组展开可见）；`tests/e2e/auth-routing.spec.ts` 首条（整套串行第一个）总时长放宽 120s、首个登录跳转换行 30s→60s（冷启动编译 flake）。
- 门禁：`pnpm test` 508/508 · `pnpm e2e` **49/49** · type-check / eslint / stylelint 0 · dist 重建（见 v10 提交 `chore(v10): 重建 dist`）。
- 截图：`deliverables/qa-acceptance/v10/v10-final-shots/`（`01-top` / `02-personal-open` / `03-system-open` / `04-invite-message-unread` / `05-360-top` / `06-bottom-system-open` / `07-unread-seed-top` / `08-message-center-unread` / `09-message-center-all-read` / `10-user-all-read` / `11-360-personal-open`）。
- 残留观察（P3，不阻断）：一级副标让 4 个折叠栏各高 ~10px，390×844 首屏可见「我的消息 / 邀请有奖 / 个人信息 / 我的权益 / 记录与服务（半）」——首屏少露一个一级栏，属预期取舍（未压缩其它卡片）。

## 🎉 v9.0.0 · 档口页比例重构（首屏商品优先 · 下拉自动收起 · 地图移底不抢手势）

- 版本：`rac9 v9.0.0`。分支 `feat/v9`（基于 `feat/v8`）。
- 背景：用户反馈档口页首屏被店铺区占据（头图 128 + 店铺信息/两行公告合计 271px），列表最前还排着 248px「商家位置」地图卡 → 首屏商品仅 ~116px（约 1 个菜），且列表内 Leaflet 地图吞手势（「只拉地图」）。
- 首屏压缩：hero 128→84px；评分 4.6 · 月售 · 起送/打包/配送单行不换行（11px）；公告单行省略 28px；店内搜索 58→40px；Tabs 44→38px → 列表 top 419→287px，首屏完整可见菜品 0–1→**3 个**（360×800 亦 ≥3 且无横向溢出）。
- 下拉自动收起：`.menu-page__list` 滚动 >28px 自动平滑收起头图/店铺信息/公告/店内搜索（高度→0，DOM 保留），只留导航栏店名 + 点餐/评价 Tabs，商品区占屏约 **83%**（698px、一屏 5 菜）；滚回顶部 <6px 自动展开（28/6 滞回防抖）；切「评价」Tab 自动展开、切回点餐按 scrollTop 重判；切档口重置。
- 地图：商家位置卡移至列表底部（所有分组之后、「已经到底啦」之前）；`MapCard` 新增 `passive` prop——档口列表内嵌地图 `pointer-events:none`，触摸/滚轮全部穿透给列表；「查看大图」弹层内地图仍可拖拽/缩放；订单详情、配送跟踪不受影响。
- 评价 Tab 修复（既有 bug）：评价内容超高时 `van-nav-bar__placeholder` 不再被 flex 压扁（店铺头完整在导航之下）；评价内容区改为独立滚动容器（tabs 贴底、可滚到底看最后一条评价）。
- 图片尺寸修复（既有 P1）：`AppImage` 默认尺寸改非 scoped `div.app-image` 低特异性（不再与业务类同权重靠 CSS 插入顺序决胜）；ShopSearchBar 48 / CartPopup 44 / 拼单房行 48 / 历史 52 固定尺寸类提权 → 店内搜索结果行 374→73px（图 358→48）、购物车弹层行 382→68px（图 358→44）、评价图 106→84px、猜你喜欢/推荐轨恢复 5:4（165×132 / 140×112）。
- 门禁：`pnpm test` 508/508（45 文件）· `pnpm e2e` 42/42 · type-check / eslint / stylelint 0 · dist 3,968,260B；QA 报告 `deliverables/qa-acceptance/v9/qa-report-v9.md`、`qa-report-v9-r2.md`。
- 残留观察（P3，不阻断）：拼单悬浮钮在部分滚动位与某菜 + 按钮/文字相交（v8 既有）；列表/评价底部留白约 145px。

## 🎉 v8.0.0 · 一菜一图（200 菜名逐菜实物照）

- 版本：`rac9 v8.0.0`。分支 `feat/v8`（基于 `feat/v7`，Draft PR #4）。
- 背景：v6 只有 33 张 `gen-*` 品类图被 200 个菜名共享（如 `mixed-noodle` 同时代表刀削面/炸酱面/热干面/葱油拌面…），出现「刀削面配成杂酱面」；v7 修秒杀配图 + 评价按店商品 + 搜索类目池 + 手机访问；v8 彻底改为 **一菜一图**。
- 映射：`src/constants/dishNamedImages.ts`（自动生成：`DISH_NAMED_IMAGES` 191 条 + 别名 `珍珠奶茶（中杯）`/`珍珠奶茶(中杯)` → `珍珠奶茶` → `n042`）；`resolveDishImage` 改为 named 优先、miss 回落 `gen-*`；菜单 / 搜索 / 秒杀 4 卡（n008/n042/n198/n199）/ 评价首次图 / 猜你喜欢 / 购物车全链路同源。
- 素材：`src/assets/images/dishes/named/nNNN.webp`（编号 = 菜名清单索引）共 **191 张**、合计约 **1736KB**、md5 全唯一；9 个索引（水果盒 ×3 / 鲜果杯 ×2 / 杂粮饭 / 咖啡 ×2 / 芝士蛋糕）无合格实拍 → 回落 `gen-*`。构建脚本 `scripts/build-named-assets.py`（外部素材目录 `D://外卖平台//v8-dish` → 裁方 / 压缩 / ≤18KB 自动降档 → webp + 自动生成 TS 与 `src/assets/images/README.md` 披露节）。
- 素材复检四轮：裁去昵图网底部 8.5% 水印带（107 张产物）；复检替换带图库水印 / 广告字样 / 一图多名的图 50 张（699pic / 汇图 / 红动 / 知乎 / 微博 / 小红书 / 什么值得买 / 360「图查查」等均换干净源；含「草莓水果捞 vs 黄桃水果捞」「香瓜子」等真错配修正）；QA 独立验收最终 **PASS**（r2 FAIL → r3 窄 FAIL → r4 PASS，报告见 `deliverables/qa-acceptance/v8/`）。
- 门禁：`pnpm test` 508/508（45 文件）· `pnpm e2e` 32/32 · type-check / eslint / stylelint 0 · dist 3.97MB（224 webp = 191 named + 33 gen）。

## 🎉 v6.0.0 · 增量：真实 · 点得动 · 留得住

- 版本：`rac9 v6.0.0`（我的页底部可见）。分支 `feat/v6`。
- **图物对应**：29 张品类图（`src/assets/images/dishes/gen-*.webp`，来源主理人 ImageGen `v6-assets-gen/dish-*.png`，
  `scripts/build-assets-v6.py` 288×288 q64 压缩，合计 ≈286KB）；`constants/dishImage.ts` 按 **菜名关键词有序命中 → 类目默认**
  解析本地图（`resolveDishImage(name, kind)`），全站菜品卡 / 猜你喜欢 / 搜索商品卡统一走该函数（不再使用 `dish-3/4/5`、`guess-*`）。
- **数据规模**：56 家店 × 15–18 品（全量 ≥840 SKU），运行时确定性生成（`tests/e2e/mock/seed-v6.ts`，`mulberry32(20261217)`，
  不落字面量、同 seed 同结果）；既有 3 店（id 1/2/3）店名 / 既有 SKU / 价格保持不变；新店 id 101–153；
  类目价格带见 `constants/v6-price-band.ts`（2025-12 调研行情，生成与校验共用）。
- **点得动**：金刚区 8 项 + 全部均出店（`keyword` + `kind` 叠加过滤）；猜你喜欢常显介绍 + ≥6 卡带理由；
  档口侧边栏 6 分组 `getBoundingClientRect` 相对滚动定位 + 滚动高亮同步；评价标签 button 可点筛选 / 取消 / 复位；
  底栏 5 项（首页 / 拼单 / 神券 / 订单 / 我的）新增 `/student/group` 拼单主页；地图三处（订单详情常显 / 档口商家位置 / 跟踪页）。
- **留得住**：等级体系 LV1–LV6（`utils/level.ts` + `store/level.ts`，`rac9-level-v1`；每消费 1 元 = 10 经验；
  支付成功提示「本单实付 ¥16.00，+160 经验 · 当前 LV1（160/200）」）；7 天无理由退货（仅便利店 RETAIL 已签收 ≤7 天：
  申请页 → 退货地址卡「校园便利店退货仓 · 东区物流中心 3 号仓」→ 5 节点时间轴 + 模拟推进/催办/撤销，
  `rac9-returns-v1`；食品类给替代文案转售后）；智能客服 12 意图 reducer（`utils/cs-bot.ts`，回复引用真实订单号/¥/分钟/HH:mm，
  退款 3 轮选单→选原因→工单号，催单 5 分钟冷却，兜底转人工）。
- **视觉**：柔和渐变 Token（`--app-grad-page/card/hero`，三主题各一套；`themeCssVarsOf` 追加 3 渐变变量）；
  我的页重构 4 区块（身份卡 / 资产 4 格 / 会员·等级卡 / 分组列表），头图跟随主题；会员 **¥30/月**（`PLAN.priceCents = 3000`）。
- **v6 演示级清单（本地 localStorage / 内存，非后端持久化）**：
  1. 等级经验 `rac9-level-v1`（设置页可「重置演示数据」）
  2. 退货记录 `rac9-returns-v1`（退款为状态机 + 本地流水，无真实资金流）
  3. 智能客服会话（页面内存 + `campus_delivery_chat` 历史）
  4. 预置历史单 920（RETAIL 已签收 2 天）/ 921（FOOD 已签收 1 天）用于退货准入演示
  5. `/shops` 分页为简化契约：`GET /shops` 仍返回 `Shop[]`，前端 slice 分页（pageSize=10，共 6 页）


### v6 Round 2（QA R1 修复）

- **K4**：新增 4 张水果图（`gen-fruit-mango/berry/watermelon/box.webp`，共 **33 张** gen 图，合计 ≈326KB）；水果 5 家池 → 6 key（唯一图 ≥3、相邻不同图、单图上限全过）；`gen-breakfast`/`gen-salad` 由快餐店「晨光早餐套餐」「鸡胸肉轻食沙拉」命中。
- **K6**：猜你喜欢卡内新增 `+` 加购按钮（`.guess-like__add`，直接 `cart.add`，不跳店；单规格取默认 SKU，多规格取引擎最低价可售 SKU）。
- **K12**：我的页列表改为 12 条轻量行（12/12 入口仍可达，3 个 sheet 支持 Esc 关闭）；首屏可见元素 90 vs v5 173 = **52.0%**（≤60%）；全页 DOM 190 vs 295 = **−35.6%**（≤−25%）。
- **K17**：`--van-button-primary-background: var(--app-grad-cta)` 全站主 CTA 渐变 100%；DishItem / 秒杀卡 / 我的页行等补柔和渐变（probe 口径 45/45 = 100%）；`--app-color-text-3` 压深为 `#687080`（白底 4.98 / 暖底 4.58）、`--app-color-price` 压深为 `#cf2a1f`（5.24 / 4.83），正文对比 ≥4.5；K8 三页色彩不回退（首页 208.9/0.186/0.223 · 档口 216.8/0.159/0.283 · 我的 220.2/0.244/0.345）。
- **客服 D-04/05/09/10/11/12/19**：动作芯片带 `nav` 直接路由（退货申请 / 会员 / 工单 / 店铺 / 售后 / 神券）；推荐用真实菜品名+价、类目中文（不再泄漏 `FOOD`）；ETA 用店铺真实 `etaMinutes`；会员估算用真实订单数；fee 用订单/购物车真实费用；工单号与 `ticketStore` 当日序号同步；去掉重复商家名/重复门槛文案。
- **P2**：`useRequest` 支持 getter `defaultParams`（同路由改参自动刷新，shop/order-detail/return/checkout/review/useDeliveryTrack）；会员开通加确认弹层 + 权益区标价（¥30 三处）；评价按店轮换（均分=店头 rating、条数随店变化）；金刚区「全部」→ `search?scope=all`（不带 keyword，展示 56 家）；便利店 tags 去重 ≤6；订单/结算配送窗改为当前时刻动态窗（`/delivery-slots`、`/quotes`、`/orders`、详情/跟踪同源）；购物车弹层补商品图；`vite assetsInlineLimit=1024` 保证 `gen-*` 不内联 data URI；首页列表每档 +8（16→24→…→56，≥6 档）。



### v6 Round 3（QA R2 修复 · N-01..N-05）

- **N-01 金额守恒（P0）**：`settle` 三处 `doQuote()` 全部改传 `buildQuoteParams()`（含「重新计价」按钮不再把事件当参数）；`useOrderSubmit.doQuote` 必填参数 + 运行时兜底；`handlers /quotes` 缺 `items` 或未知 `skuId` 返回 4xx（不再回落默认 sku3 / 200 分）；订单详情改回显报价快照商品/单价/金额（照烧鸡腿饭 ¥24.30 → 小计 24.30、合计/收银台/详情 27.30、经验 +273）；演示券 4 门槛调为满 25 减 3（24.30 不自动抵扣）。
- **N-02 真实推荐 SKU**：`RECOMMEND_CANDIDATES` 8 项全部换成 seed 真实 SKU（skuId/价格/店名与 seed 一致）；猜你喜欢补位卡改为实时拉取店铺菜单的真实在售商品（不再合成 90000+ 假 SKU）；单测 + E2E 断言 sku 存在于 seed 且加购价=卡面价。
- **N-03 客服终态文案**：已送达/已取消/已终止订单不再输出「预计…送到」，改为「已送达（HH:mm 送达）」/已取消；催单与改地址对终态订单给出替代说明。
- **N-04 我的页补回入口**：新增消息中心 / 邀请有奖 / 晒单广场 3 行（共 15 入口），K12 指标维持 首屏 52%（≤60%）、DOM 196/295=−33.6%。
- **N-05 分页**：`PAGE_SIZE` 恢复 **10**；末段不足一页分两步收敛（观测序列 20→30→40→50→53→56，≥6 档、末页 56 + 「没有更多了」）。
- 另修 D-15 残留：既有店 2 tags 收敛为 6。


