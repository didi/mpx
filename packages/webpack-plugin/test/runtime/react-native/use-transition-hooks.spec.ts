/// <reference types="jest" />

import { createElement } from 'react'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import { cancelAnimation, withDelay, withTiming } from 'react-native-reanimated'
import { error, warn } from '@mpxjs/utils'
import useTransitionHooks from '../../../lib/runtime/components/react/animationHooks/useTransitionHooks'
import useAnimationAPIHooks from '../../../lib/runtime/components/react/animationHooks/useAnimationAPIHooks'
import { easingKey } from '../../../lib/runtime/components/react/animationHooks/utils'

let mockReadStyle: () => Record<string, any>

jest.mock('react-native-reanimated', () => {
  const identity = (value: any) => value
  // 为不同缓动曲线保留独立的函数引用，便于断言时序切换。
  const makeEasing = () => jest.fn()
  return {
    Easing: { linear: identity, ease: identity, quad: identity, in: makeEasing, out: makeEasing, inOut: makeEasing, poly: makeEasing },
    makeMutable: (value: any) => ({ value }),
    useSharedValue: (value: any) => jest.requireActual('react').useRef({ value }).current,
    // 保留真实 React 生命周期，按需读取 worklet 的最新输出。
    useAnimatedStyle: (updater: () => Record<string, any>) => { mockReadStyle = updater; return {} },
    withTiming: jest.fn((value: any) => value),
    withDelay: jest.fn((delay: number, value: any) => value),
    cancelAnimation: jest.fn(),
    runOnJS: identity
  }
})

jest.mock('@mpxjs/utils', () => Object.assign({}, jest.requireActual('@mpxjs/utils'), {
  error: jest.fn(),
  warn: jest.fn()
}))

jest.mock('../../../lib/runtime/components/react/utils', () => ({
  // 本组只使用简单 transition 声明，不测试括号内分隔符解析。
  parseValues: (value: string, separator = ' ') => value === '' ? [] : value.split(separator).map(item => item.trim()),
  useRunOnJSCallback: (ref: { current: Record<string, (...args: any[]) => void> }) => {
    return (name: string, ...args: any[]) => ref.current[name](...args)
  }
}))

const constraintKeys = ['maxHeight', 'maxWidth', 'minHeight', 'minWidth', 'top', 'right', 'bottom', 'left']
let renderer: ReactTestRenderer

type TransitionProps = { style: Record<string, any>, transitionend?: (...args: any[]) => void }

function Transition (props: TransitionProps) {
  useTransitionHooks(props)
  return null
}

function renderStyle (style: Record<string, any>, transitionend?: TransitionProps['transitionend']) {
  act(() => {
    if (renderer) renderer.update(createElement(Transition, { style, transitionend }))
    else renderer = create(createElement(Transition, { style, transitionend }))
  })
  return mockReadStyle()
}

afterEach(() => {
  if (renderer) act(() => renderer.unmount())
  renderer = undefined as any
  jest.clearAllMocks()
})

describe('transition 声明解析', () => {
  test('首次仅声明过渡属性，首次过渡和上次结束后分别使用最新时序', () => {
    const transitionend = jest.fn()
    const transitionProperty = 'opacity'
    renderStyle({ transitionProperty, opacity: 0 }, transitionend)
    renderStyle({
      transitionProperty,
      opacity: 1,
      transitionDuration: '300ms',
      transitionDelay: '100ms',
      transitionTimingFunction: 'linear'
    }, transitionend)
    expect(withTiming).toHaveBeenCalledWith(1, { duration: 300, easing: easingKey.linear }, expect.any(Function))
    expect(withDelay).toHaveBeenCalledWith(100, 1)
    const complete = (withTiming as jest.Mock).mock.calls[0][2]
    complete(true, 1)
    expect(transitionend).toHaveBeenCalledWith(true, 1, 300)

    renderStyle({
      transitionProperty,
      opacity: 0,
      transitionDuration: '500ms',
      transitionDelay: '50ms',
      transitionTimingFunction: 'ease-in'
    }, transitionend)
    expect(withTiming).toHaveBeenCalledTimes(2)
    expect(withTiming).toHaveBeenLastCalledWith(0, { duration: 500, easing: easingKey['ease-in'] }, expect.any(Function))
    expect(withDelay).toHaveBeenLastCalledWith(50, 0)
  })

  test('仅修改时序不创建动画，下一次目标变化时应用新配置', () => {
    const transitionend = jest.fn()
    const transition = 'opacity 300ms ease-out 100ms'
    renderStyle({ transition: 'opacity 0s', opacity: 1 }, transitionend)
    renderStyle({ transition, opacity: 1 }, transitionend)
    expect(withTiming).not.toHaveBeenCalled()
    expect(withDelay).not.toHaveBeenCalled()
    expect(transitionend).not.toHaveBeenCalled()

    renderStyle({ transition, opacity: 0 }, transitionend)
    expect(withTiming).toHaveBeenCalledWith(0, { duration: 300, easing: easingKey['ease-out'] }, expect.any(Function))
    expect(withDelay).toHaveBeenCalledWith(100, 0)
  })

  test.each([
    { prop: 'transitionDuration', value: '500ms', empty: undefined },
    { prop: 'transitionDelay', value: '200ms', empty: null },
    { prop: 'transitionTimingFunction', value: 'ease-in', empty: undefined }
  ])('$prop 动态清空时沿用简写', ({ prop, value, empty }) => {
    const transition = 'opacity 300ms linear 100ms'
    renderStyle({ transition, [prop]: value, opacity: 0 })
    renderStyle({ transition, [prop]: empty, opacity: 1 })
    expect(withTiming).toHaveBeenCalledWith(1, { duration: 300, easing: easingKey.linear })
    expect(withDelay).toHaveBeenCalledWith(100, 1)
    expect(error).not.toHaveBeenCalled()
  })

  test('数值 0 仍能覆盖简写的时长和延迟', () => {
    const transition = 'opacity 300ms linear 100ms'
    renderStyle({ transition, opacity: 0 })
    expect(renderStyle({ transition, transitionDuration: 0, transitionDelay: 0, opacity: 1 }).opacity).toBe(1)
    expect(withTiming).not.toHaveBeenCalled()
    expect(withDelay).not.toHaveBeenCalled()
  })

  test.each([{ transitionProperty: 'translateX' }, { transition: 'translateX 0s' }])('忽略独立声明的变换子函数 %p', style => {
    renderStyle(Object.assign({ transform: [{ translateX: 0 }] }, style))
    expect(renderStyle(Object.assign({ transform: [{ translateX: 50 }] }, style))).toEqual({})
    expect(withTiming).not.toHaveBeenCalled()
  })

  test('忽略变换子函数时保留其他属性的时序索引', () => {
    const style = { transitionProperty: 'translateX, opacity', transitionDuration: '100ms, 500ms' }
    renderStyle(Object.assign({ opacity: 0, transform: [{ translateX: 0 }] }, style))
    const result = renderStyle(Object.assign({ opacity: 1, transform: [{ translateX: 50 }] }, style))
    expect(result).toEqual({ opacity: 1 })
    expect(withTiming).toHaveBeenCalledTimes(1)
    expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 500 }))
  })
})

describe('transition 缺省约束', () => {
  test('零时长的长属性沿用简写，显式值和轴向简写优先', () => {
    const transition = 'margin-top 0s, padding-left 0s, border-top-width 0s, border-top-left-radius 0s, border-left-color 0s'
    const style = { transition, margin: 20, padding: 16, borderWidth: 2, borderRadius: 8, borderColor: 'red' }
    const expected = { marginTop: 20, paddingLeft: 16, borderTopWidth: 2, borderTopLeftRadius: 8, borderLeftColor: 'red' }
    expect(renderStyle(style)).toEqual(expected)
    const override = Object.assign({}, style, { marginVertical: 12, paddingHorizontal: 6, borderTopWidth: 0 })
    expect(renderStyle(override)).toMatchObject({ marginTop: 12, paddingLeft: 6, borderTopWidth: 0 })
    expect(renderStyle(style)).toEqual(expected)
    expect(withTiming).not.toHaveBeenCalled()
  })

  test('边框色从缺省设置或撤销时直接更新，仅在两端均有颜色时插值', () => {
    const transition = 'border-color 300ms'
    renderStyle({ transition })
    expect(renderStyle({ transition, borderColor: 'red' }).borderColor).toBe('red')
    expect(withTiming).not.toHaveBeenCalled()
    renderStyle({ transition, borderColor: 'blue' })
    expect(withTiming).toHaveBeenCalledWith('blue', expect.objectContaining({ duration: 300 }))
    expect(renderStyle({ transition })).toHaveProperty('borderColor', undefined)
    expect(withTiming).toHaveBeenCalledTimes(1)
  })

  test.each(constraintKeys)('%s 保留追踪且不会在首帧补零', (key) => {
    const result = renderStyle({ transitionProperty: key, transitionDuration: '0s' })
    expect(result).toHaveProperty(key, undefined)
    expect(withTiming).not.toHaveBeenCalled()
  })

  test.each(constraintKeys)('%s 从缺省直接设置，再过渡到新值，最后清除约束', (key) => {
    const transition = { transitionProperty: key, transitionDuration: '300ms' }
    renderStyle(transition)
    expect(renderStyle(Object.assign({}, transition, { [key]: 120 }))[key]).toBe(120)
    expect(withTiming).not.toHaveBeenCalled()

    expect(renderStyle(Object.assign({}, transition, { [key]: 240 }))[key]).toBe(240)
    expect(withTiming).toHaveBeenCalledWith(240, expect.objectContaining({ duration: 300 }))
    jest.clearAllMocks()

    expect(renderStyle(Object.assign({}, transition))).toHaveProperty(key, undefined)
    expect(cancelAnimation).toHaveBeenCalledTimes(1)
    expect(withTiming).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  test('百分比与缺省之间直接切换', () => {
    const style = { transition: 'max-height 300ms' }
    renderStyle(style)
    expect(renderStyle(Object.assign({}, style, { maxHeight: '50%' })).maxHeight).toBe('50%')
    expect(renderStyle(Object.assign({}, style))).toHaveProperty('maxHeight', undefined)
    expect(withTiming).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  test.each([120, '50%'])('auto 与 %s 之间直接切换，不触发类型警告', (value) => {
    const style = { transition: 'width 300ms' }
    expect(renderStyle(style).width).toBe('auto')
    expect(renderStyle(Object.assign({}, style, { width: value })).width).toBe(value)
    expect(renderStyle(Object.assign({}, style)).width).toBe('auto')
    expect(withTiming).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  test('零时长与正时长切换仍追踪同一属性，并保留 delay', () => {
    renderStyle({ transition: 'max-height 0s', maxHeight: 120 })
    renderStyle({ transition: 'max-height 300ms 100ms', maxHeight: 240 })
    expect(withTiming).toHaveBeenLastCalledWith(240, expect.objectContaining({ duration: 300 }))
    expect(withDelay).toHaveBeenLastCalledWith(100, 240)
    jest.clearAllMocks()
    expect(renderStyle({ transition: 'max-height 0s', maxHeight: 360 }).maxHeight).toBe(360)
    expect(withTiming).not.toHaveBeenCalled()
    expect(withDelay).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  test('其他属性仍使用有效默认值', () => {
    expect(renderStyle({ transition: 'opacity 300ms' }).opacity).toBe(1)
    renderStyle({ transition: 'opacity 300ms', opacity: 0.5 })
    expect(withTiming).toHaveBeenCalledWith(0.5, expect.objectContaining({ duration: 300 }))
  })

  test.each(['left', 'right', 'top', 'bottom'])('动画 API 未声明 %s 时仍从零执行动画', (key) => {
    function Animation () {
      useAnimationAPIHooks({
        style: {},
        animation: {
          id: 1,
          actions: [{
            animatedOption: { duration: 300 },
            rules: new Map([[key, 120]]),
            transform: new Map()
          }]
        }
      })
      return null
    }
    (withTiming as jest.Mock).mockImplementationOnce((value: number) => {
      expect(mockReadStyle()[key]).toBe(0)
      return value
    })
    act(() => { renderer = create(createElement(Animation)) })
    expect(withTiming).toHaveBeenCalledWith(120, expect.objectContaining({ duration: 300 }), expect.any(Function))
    expect(mockReadStyle()[key]).toBe(120)
    expect(error).not.toHaveBeenCalled()
  })
})

describe('transition 完成事件', () => {
  test.each(['2s linear', '0s linear', '1s ease-in', '1s linear 100ms'])('运行中仅修改时序为 %s 时保留原过渡', (timing) => {
    const transitionend = jest.fn()
    const transition = 'opacity 1s linear'
    renderStyle({ transition, opacity: 0 }, transitionend)
    // 模拟动画停留在中间帧，当前值与目标值不同。
    ;(withTiming as jest.Mock).mockReturnValueOnce(0.25)
    renderStyle({ transition, opacity: 1 }, transitionend)
    const result = renderStyle({ transition: `opacity ${timing}`, opacity: 1 }, transitionend)
    expect(result.opacity).toBe(0.25)
    expect(withTiming).toHaveBeenCalledTimes(1)
    expect(withDelay).not.toHaveBeenCalled()
    expect(cancelAnimation).not.toHaveBeenCalled()
    const onComplete = (withTiming as jest.Mock).mock.calls[0][2]
    onComplete(true, 1)
    expect(transitionend).toHaveBeenCalledTimes(1)
    expect(transitionend).toHaveBeenCalledWith(true, 1, 1000)
  })

  test('延迟中修改 delay 保留原过渡，撤回到当前值时仅取消旧动画', () => {
    const transitionend = jest.fn()
    const transition = 'opacity 300ms linear 100ms'
    renderStyle({ transition, opacity: 0 }, transitionend)
    ;(withDelay as jest.Mock).mockReturnValueOnce(0)
    renderStyle({ transition, opacity: 1 }, transitionend)
    renderStyle({ transition, transitionDelay: '200ms', opacity: 1 }, transitionend)
    expect(cancelAnimation).not.toHaveBeenCalled()
    renderStyle({ transition, transitionDelay: '200ms', opacity: 0 }, transitionend)
    expect(cancelAnimation).toHaveBeenCalledTimes(1)
    expect(withTiming).toHaveBeenCalledTimes(1)
    expect(withDelay).toHaveBeenCalledTimes(1)
    expect(transitionend).not.toHaveBeenCalled()
  })

  test('多个属性共用新时序时只对目标变化的属性创建过渡', () => {
    const transitionProperty = 'opacity, width'
    renderStyle({ transitionProperty, transitionDuration: '1s', opacity: 0, width: 10 })
    ;(withTiming as jest.Mock).mockReturnValueOnce(0.25)
    renderStyle({ transitionProperty, transitionDuration: '1s', opacity: 1, width: 10 })
    const style = { transitionProperty, transitionDuration: '300ms', transitionDelay: '100ms', opacity: 1, width: 20 }
    expect(renderStyle(style).opacity).toBe(0.25)
    expect(withTiming).toHaveBeenCalledTimes(2)
    expect(withTiming).toHaveBeenLastCalledWith(20, expect.objectContaining({ duration: 300 }))
    expect(withDelay).toHaveBeenCalledWith(100, 20)
    expect(cancelAnimation).not.toHaveBeenCalled()
  })

  test.each([
    ['opacity', 1, 0.5],
    ['transform', [{ translateX: 0 }, { scaleX: 1 }], [{ translateX: 120 }, { scaleX: 2 }]]
  ])('%s 零时长且无延迟时直接更新，不触发完成事件', (property, initial, target) => {
    const key = property as string
    const transitionend = jest.fn()
    renderStyle({ transition: `${key} 0s`, [key]: initial }, transitionend)
    const result = renderStyle({ transition: `${key} 0s`, [key]: target }, transitionend)
    expect(result[key]).toEqual(target)
    expect(withTiming).not.toHaveBeenCalled()
    expect(withDelay).not.toHaveBeenCalled()
    expect(transitionend).not.toHaveBeenCalled()
  })

  test('零时长直接应用原始单位，不进行插值单位转换', () => {
    renderStyle({ transition: 'width 0s', width: '50%' })
    expect(renderStyle({ transition: 'width 0s', width: 120 }).width).toBe(120)
    expect(withTiming).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  test.each([0, 300])('时长 %sms 且有延迟时保留动画和完成回调', (duration) => {
    const transitionend = jest.fn()
    const transition = `opacity ${duration}ms 100ms`
    renderStyle({ transition, opacity: 1 }, transitionend)
    renderStyle({ transition, opacity: 0.5 }, transitionend)
    expect(withTiming).toHaveBeenCalledWith(0.5, expect.objectContaining({ duration }), expect.any(Function))
    expect(withDelay).toHaveBeenCalledWith(100, 0.5)
    expect(transitionend).not.toHaveBeenCalled()
    const onComplete = (withTiming as jest.Mock).mock.calls[0][2]
    onComplete(true, 0.5)
    expect(transitionend).toHaveBeenCalledTimes(1)
    expect(transitionend).toHaveBeenCalledWith(true, 0.5, duration)
  })

  test('运行中同时改变目标和关闭过渡会取消旧动画，不派发完成事件', () => {
    const transitionend = jest.fn()
    renderStyle({ transition: 'opacity 300ms', opacity: 1 }, transitionend)
    renderStyle({ transition: 'opacity 300ms', opacity: 0.5 }, transitionend)
    const onComplete = (withTiming as jest.Mock).mock.calls[0][2]
    jest.clearAllMocks()
    // 模拟 Reanimated 取消动画时返回 finished: false。
    ;(cancelAnimation as jest.Mock).mockImplementationOnce(() => onComplete(false, 0.8))
    expect(renderStyle({ transition: 'opacity 0s', opacity: 0 }, transitionend).opacity).toBe(0)
    expect(cancelAnimation).toHaveBeenCalledTimes(1)
    expect(withTiming).not.toHaveBeenCalled()
    expect(transitionend).not.toHaveBeenCalled()
  })
})

describe('transition transform 属性追踪', () => {
  const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 20, 0, 1]

  test('首个轴不变时，完成回调绑定到实际变化的轴', () => {
    const transitionend = jest.fn()
    const transition = 'transform 300ms'
    renderStyle({ transition, transform: [{ translateX: 0 }, { rotateZ: '0deg' }] }, transitionend)
    renderStyle({ transition, transform: [{ translateX: 0 }, { rotateZ: '90deg' }] }, transitionend)
    expect(withTiming).toHaveBeenCalledTimes(1)
    expect(withTiming).toHaveBeenCalledWith('90deg', expect.objectContaining({ duration: 300 }), expect.any(Function))
    expect(transitionend).not.toHaveBeenCalled()
    const complete = (withTiming as jest.Mock).mock.calls[0][2]
    complete(true, '90deg')
    expect(transitionend).toHaveBeenCalledWith(true, '90deg', 300)
  })

  test.each([0, 300])('时长 %sms 时不覆盖仅包含 perspective/matrix 的原始样式', (duration) => {
    const transitionend = jest.fn()
    const transition = `transform ${duration}ms`
    expect(renderStyle({ transition, transform: [{ perspective: 500 }, { matrix }] }, transitionend)).not.toHaveProperty('transform')
    expect(renderStyle({ transition, transform: [{ perspective: 800 }] }, transitionend)).not.toHaveProperty('transform')
    expect(renderStyle({ transition, transform: [] }, transitionend)).not.toHaveProperty('transform')
    expect(withTiming).not.toHaveBeenCalled()
    expect(transitionend).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  test.each([0, 300])('时长 %sms 时混合属性保留顺序、原始值和支持的动画', (duration) => {
    const transitionend = jest.fn()
    const transition = `transform ${duration}ms`
    const initial = [{ perspective: 500 }, { rotateY: '0deg' }, { matrix }, { scaleX: 1 }]
    expect(renderStyle({ transition, transform: initial }, transitionend).transform).toEqual(initial)
    const target = [{ perspective: 800 }, { rotateY: '45deg' }, { matrix }, { scaleX: 2 }]
    expect(renderStyle({ transition, transform: target }, transitionend).transform).toEqual(target)
    if (duration) {
      expect(withTiming).toHaveBeenCalledTimes(2)
      expect(withTiming).toHaveBeenNthCalledWith(1, '45deg', expect.objectContaining({ duration }), expect.any(Function))
      expect(withTiming).toHaveBeenNthCalledWith(2, 2, expect.objectContaining({ duration }))
      const onComplete = (withTiming as jest.Mock).mock.calls[0][2]
      onComplete(true, '45deg')
      expect(transitionend).toHaveBeenCalledTimes(1)
    } else {
      expect(withTiming).not.toHaveBeenCalled()
      expect(transitionend).not.toHaveBeenCalled()
    }
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  test('混合属性更新时透传新增属性，并移除已撤销的 perspective/matrix', () => {
    const transition = 'transform 300ms'
    renderStyle({ transition, transform: [{ perspective: 500 }, { rotateY: '45deg' }] })
    const target = [{ matrix }, { rotateY: '90deg' }]
    expect(renderStyle({ transition, transform: target }).transform).toEqual(target)
    expect(renderStyle({ transition, transform: [] }).transform).toEqual([{ rotateY: '0deg' }])
    expect(withTiming).toHaveBeenLastCalledWith('0deg', expect.objectContaining({ duration: 300 }))
  })

  test('初始未声明 transform 时仍追踪已有默认属性，后续 perspective 直接透传', () => {
    const transition = 'transform 300ms'
    renderStyle({ transition })
    const result = renderStyle({ transition, transform: [{ perspective: 500 }, { rotateY: '45deg' }] })
    expect(result.transform[0]).toEqual({ perspective: 500 })
    expect(result.transform).toContainEqual({ rotateY: '45deg' })
    expect((withTiming as jest.Mock).mock.calls.some(([value]) => value === 500)).toBe(false)
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })
})

describe('过渡时序列表按属性数量截断', () => {
  test.each([
    { transitionProperty: 'opacity', transitionDuration: '300ms, 0s' },
    { transitionDuration: '300ms, 0s', transitionProperty: 'opacity' },
    { transition: 'opacity 100ms linear', transitionDuration: '300ms, 0s' },
    { transition: 'opacity 300ms linear', transitionProperty: '' },
    { transitionProperty: 'width, opacity', transitionDuration: '1s, 300ms, 0s' },
    { transitionProperty: 'unknown, opacity', transitionDuration: '1s, 300ms, 0s' },
    { transition: '300ms linear, 0s', transitionProperty: 'opacity' }
  ])('保留有效的过渡时长 %p', style => {
    renderStyle(Object.assign({ opacity: 1 }, style))
    renderStyle(Object.assign({ opacity: 0 }, style))
    expect(withTiming).toHaveBeenCalledTimes(1)
    expect(withTiming).toHaveBeenCalledWith(0, expect.objectContaining({ duration: 300 }))
  })

  test.each([
    { transitionProperty: 'opacity', transitionDuration: '0s, 300ms' },
    { transitionProperty: 'opacity, opacity', transitionDuration: '300ms, 0s' },
    { transition: 'opacity 300ms, opacity 0s' }
  ])('保留有效的零时长和重复声明 %p', style => {
    renderStyle(Object.assign({ opacity: 1 }, style))
    expect(renderStyle(Object.assign({ opacity: 0 }, style)).opacity).toBe(0)
    expect(withTiming).not.toHaveBeenCalled()
  })

  test('动态追加多余的时长、延迟后仅应用首个配置', () => {
    const transitionProperty = 'opacity'
    renderStyle({ transitionProperty, transitionDuration: '100ms', opacity: 1 })
    renderStyle({ transitionProperty, transitionDuration: '300ms, 0s', transitionDelay: '50ms, 200ms', opacity: 0 })
    expect(withTiming).toHaveBeenCalledWith(0, expect.objectContaining({ duration: 300 }))
    expect(withDelay).toHaveBeenCalledWith(50, 0)
    expect(error).not.toHaveBeenCalled()
  })

  test('简写按索引合并时保留已声明的其他属性', () => {
    const style = { transitionProperty: 'opacity, width', transitionDuration: '200ms, 300ms, 0s', transition: 'opacity 100ms' }
    renderStyle(Object.assign({ width: 10 }, style))
    renderStyle(Object.assign({ width: 70 }, style))
    expect(withTiming).toHaveBeenCalledWith(70, expect.objectContaining({ duration: 300 }))
  })
})
