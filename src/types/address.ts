/**
 * 地址簿类型。
 * ⚠️ 后端暂无用户地址簿接口（数据字典 §7 问题清单），本模块为前端本地实现：
 * - id 为本地 uuid（字符串）；后端补接口（BIGINT 自增）后需做一次本地数据迁移，
 *   api 层函数签名保持不变，页面层无感知。
 * - campusId 对齐后端 delivery_point.campus_id（当前 seed 恒为 1）。
 */

/**
 * 地址簿类型（V3 后端已提供真实接口，字段对齐后端契约）：
 * 后端字段：contact_name / contact_phone / campus_id / delivery_point_id / detail / is_default。
 * 本地实现阶段（旧版）为：contactName / phone / campusId / campusName / detail / tag ——已按后端契约全局替换，
 * tag 字段后端不支持，已整体移除。
 */

export interface Address {
  /** 后端自增 id（number）；本地实现阶段为 uuid 字符串（过渡期数据，切换后由后端重新录入） */
  id: number
  /** 联系人姓名 */
  contactName: string
  /** 联系电话（11 位，后端字段 contact_phone） */
  contactPhone: string
  /** 校区 id */
  campusId: number
  /** 交付点 id（可空） */
  deliveryPointId?: number | null
  /** 楼栋/教室等详细地址 */
  detail: string
  /** 是否默认地址（全局唯一） */
  isDefault: boolean
}

/** 新建/编辑入参（isDefault 在列表页通过「设为默认」动作维护） */
export interface AddressInput {
  contactName: string
  contactPhone: string
  campusId: number
  deliveryPointId?: number | null
  detail: string
}
