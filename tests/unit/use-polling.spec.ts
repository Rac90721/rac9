import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { usePolling } from '@/hooks/usePolling'

/**
 * usePolling 启动契约（V6 QA P1 回归：轮询必须真正运行）。
 * 历史上调用方只创建未 start()，轮询从未执行（死代码）——以契约单测固化。
 * 注意：tick 为 async（in-flight 节流），推进假定时器须用 advanceTimersByTimeAsync 排空微任务。
 */
describe('usePolling 启动契约', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('autoStart 默认开启：创建后立即按周期执行（P1 核心回归）', async () => {
    const scope = effectScope()
    let calls = 0
    scope.run(() => {
      usePolling(() => {
        calls += 1
      }, { intervalMs: 100 })
    })

    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toBe(1)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls).toBe(3)
    scope.stop()
  })

  it('immediate: true 首次立即执行一次', async () => {
    const scope = effectScope()
    let calls = 0
    scope.run(() => {
      usePolling(() => {
        calls += 1
      }, { intervalMs: 100, immediate: true })
    })

    expect(calls).toBe(1)
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toBe(2)
    scope.stop()
  })

  it('autoStart: false 保持手动语义：未 start 不执行，start 后按周期执行', async () => {
    const scope = effectScope()
    let calls = 0
    let polling!: ReturnType<typeof usePolling>
    scope.run(() => {
      polling = usePolling(
        () => {
          calls += 1
        },
        { intervalMs: 100, autoStart: false },
      )
    })

    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toBe(0)

    polling.start()
    await vi.advanceTimersByTimeAsync(300)
    expect(calls).toBe(3)
    scope.stop()
  })

  it('in-flight 节流：上次任务未完成时跳过本次触发', async () => {
    const scope = effectScope()
    let calls = 0
    let resolveFirst!: () => void
    scope.run(() => {
      usePolling(
        () => {
          calls += 1
          return new Promise<void>((resolve) => {
            resolveFirst = resolve
          })
        },
        { intervalMs: 100, immediate: true },
      )
    })

    expect(calls).toBe(1)
    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toBe(1) // 首次未完成 → 后续触发全部跳过

    resolveFirst()
    await vi.advanceTimersByTimeAsync(0) // 让首次任务完成
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toBe(2)
    scope.stop()
  })

  it('enabled=false 时暂停触发，恢复后继续', async () => {
    const scope = effectScope()
    let calls = 0
    const enabled = ref(true)
    scope.run(() => {
      usePolling(
        () => {
          calls += 1
        },
        { intervalMs: 100, enabled },
      )
    })

    await vi.advanceTimersByTimeAsync(250)
    expect(calls).toBe(2)

    enabled.value = false
    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toBe(2)

    enabled.value = true
    await vi.advanceTimersByTimeAsync(200)
    expect(calls).toBe(4)
    scope.stop()
  })

  it('stop 后停止轮询', async () => {
    const scope = effectScope()
    let calls = 0
    let polling!: ReturnType<typeof usePolling>
    scope.run(() => {
      polling = usePolling(
        () => {
          calls += 1
        },
        { intervalMs: 100 },
      )
    })

    await vi.advanceTimersByTimeAsync(150)
    expect(calls).toBe(1)

    polling.stop()
    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toBe(1)
    scope.stop()
  })

  it('stop 后再次 start 可重启', async () => {
    const scope = effectScope()
    let calls = 0
    let polling!: ReturnType<typeof usePolling>
    scope.run(() => {
      polling = usePolling(
        () => {
          calls += 1
        },
        { intervalMs: 100 },
      )
    })

    await vi.advanceTimersByTimeAsync(150)
    expect(calls).toBe(1)

    polling.stop()
    polling.start()
    await vi.advanceTimersByTimeAsync(250)
    expect(calls).toBe(3) // 重启后 100/200ms 两跳
    scope.stop()
  })
})
