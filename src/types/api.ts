/**
 * 请求层通用类型。
 * 注意：后端成功响应无包络（2xx 直接是业务数据），
 * 因此 api 函数的返回类型 T 即「已拆包」的业务数据类型。
 */
import type { AxiosRequestConfig } from 'axios'

/** 透传给 api 函数的请求选项（signal 由 useRequest 注入） */
export interface RequestOptions {
  signal?: AbortSignal
}

/** 扩展 axios 配置：silent 静默不弹 Toast；raw 跳过 camelize */
export interface RequestConfig<D = unknown> extends AxiosRequestConfig<D> {
  /** 失败时不弹全局 Toast（如轮询、静默校验类请求） */
  silent?: boolean
  /** 跳过响应 camelize 转换（默认 false） */
  raw?: boolean
}
