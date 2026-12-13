/**
 * 新订单提示音（Web Audio API 合成三连音，零音频文件依赖）。
 * - 浏览器自动播放策略：AudioContext 需用户手势解锁——商家端首次点击「开启接单提醒」时调 enable()
 * - play() 在未解锁时静默返回（不抛错）
 * - 模块级单例：多组件共享同一个 AudioContext
 */
let audioContext: AudioContext | null = null
let unlocked = false

/** 用户手势解锁（按钮点击调用） */
export function enableAlertSound(): void {
  if (!audioContext) {
    audioContext = new AudioContext()
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume()
  }
  unlocked = true
}

export function isAlertSoundEnabled(): boolean {
  return unlocked
}

/** 单个音：正弦波 + 指数包络衰减 */
function playTone(frequency: number, startAt: number, duration = 0.15): void {
  if (!audioContext) return
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  const t0 = audioContext.currentTime + startAt
  // 包络：快起快落（Attack 5ms / Decay 至结束）
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(t0)
  oscillator.stop(t0 + duration + 0.02)
}

/** 播放三连音（叮-咚-叮：880 → 1175 → 1568 Hz，间隔 120ms） */
export function playAlertSound(): void {
  if (!unlocked) return
  playTone(880, 0)
  playTone(1175, 0.18)
  playTone(1568, 0.36)
}
