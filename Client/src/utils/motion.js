// 统一的动效判定（全站唯一口径）：
//   URL ?motion=on|off  >  prefers-reduced-motion: reduce  >  默认开启
// 星场、外壳入场、公司首页共用这一处，避免各组件各写一套判断。
export function motionMode() {
  try {
    const m = new URLSearchParams(window.location.search).get('motion')
    if (m === 'off') return 'off'
    if (m === 'on') return 'on'
  } catch { /* 无 window（构建期）/ 老浏览器 */ }
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off'
  } catch { /* 老浏览器没有 matchMedia */ }
  return 'on'
}

/** true = 应停用动效（?motion=off 或系统减动效） */
export const reducedMotion = () => motionMode() === 'off'

/** 把判定结果挂到 <html data-motion="on|off">，CSS 入场动画据此走终态 */
export function applyMotionMode() {
  if (typeof document === 'undefined') return false
  const off = reducedMotion()
  document.documentElement.setAttribute('data-motion', off ? 'off' : 'on')
  return off
}
