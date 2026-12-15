/// <reference types="jest" />

let mockTextContext: any

jest.mock('react-native', () => {
  const emitter = {
    emit: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() }))
  }
  return {
    Text: 'Text',
    View: 'View',
    DeviceEventEmitter: emitter,
    NativeEventEmitter: jest.fn(() => emitter),
    StyleSheet: {
      hairlineWidth: 1 / 3,
      create: (style: any) => style
    },
    Image: class Image {}
  }
})

jest.mock('react-native-gesture-handler', () => ({
  Gesture: { Tap: () => ({}), Pan: () => ({}), LongPress: () => ({}) }
}))

jest.mock('react-native-safe-area-context', () => ({
  initialWindowMetrics: { insets: { top: 0, right: 0, bottom: 0, left: 0 } }
}))

jest.mock('@mpxjs/perf', () => ({
  scopeStart: jest.fn(() => -1),
  scopeEnd: jest.fn()
}))

jest.mock('react', () => {
  const actual = jest.requireActual('react')
  return Object.assign({}, actual, {
    forwardRef: (render: any) => render,
    createElement: jest.fn((type: any, props: any, ...children: any[]) => ({ type, props, children })),
    useState: (init: any) => [typeof init === 'function' ? init() : init, () => undefined],
    useRef: (init: any) => ({ current: init }),
    useContext: jest.fn(),
    useEffect: () => undefined,
    useMemo: (factory: any) => factory(),
    useImperativeHandle: () => undefined,
    useCallback: (fn: any) => fn
  })
})

// eslint-disable-next-line import/first
import { createElement, useContext } from 'react'
// eslint-disable-next-line import/first
import { TextPassThroughContext } from '../../../lib/runtime/components/react/context'
// eslint-disable-next-line import/first
import { resolveFontFamilyFallback } from '../../../lib/runtime/components/react/utils'
// eslint-disable-next-line import/first
import MpxText from '../../../lib/runtime/components/react/mpx-text'
// eslint-disable-next-line import/first
import MpxSimpleText from '../../../lib/runtime/components/react/mpx-simple-text'
// eslint-disable-next-line import/first
import MpxInlineText from '../../../lib/runtime/components/react/mpx-inline-text'

;(useContext as jest.Mock).mockImplementation((ctx: any) => (
  ctx === TextPassThroughContext ? mockTextContext : null
))

const setFallbackConfig = (fontFamilyFallback?: Record<string, any>) => {
  (global as any).__mpx.config.rnConfig = fontFamilyFallback ? { fontFamilyFallback } : {}
}

describe('fontFamilyFallback', () => {
  beforeEach(() => {
    mockTextContext = null
    setFallbackConfig()
  })

  afterAll(() => {
    mockTextContext = null
    setFallbackConfig()
  })

  test('applies fallback properties without overwriting explicit values and handles fontFamily replacement/removal', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold', fontStyle: 'italic', includeFontPadding: true, letterSpacing: 2 },
      'DINAlternate-Bold': { fontFamily: 'din_alternate_bold', fontWeight: 600 },
      ClearEmpty: { fontFamily: '', fontWeight: '600' }
    })

    const style = { fontFamily: 'PingFangSC-Semibold', fontStyle: 'normal', includeFontPadding: false, letterSpacing: 0 }
    resolveFontFamilyFallback(style)
    expect(style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'bold',
      fontStyle: 'normal',
      includeFontPadding: false,
      letterSpacing: 0
    })

    const alias = { fontFamily: 'DINAlternate-Bold' }
    resolveFontFamilyFallback(alias)
    expect(alias).toEqual({ fontFamily: 'din_alternate_bold', fontWeight: '600' })

    const cleared = { fontFamily: 'ClearEmpty' }
    resolveFontFamilyFallback(cleared)
    expect(cleared).toStrictEqual({ fontWeight: '600' })
  })

  test('ignores undefined and other non-string fontFamily values while applying other properties', () => {
    [undefined, null, 123, false].forEach((fontFamily) => {
      setFallbackConfig({ Original: { fontFamily, fontWeight: 'bold', fontStyle: undefined } })
      const style = { fontFamily: 'Original' }
      resolveFontFamilyFallback(style)
      expect(style).toStrictEqual({ fontFamily: 'Original', fontWeight: 'bold' })
    })
  })

  test('skips missing config and invalid mappings and matches only own keys before and after normalization', () => {
    const unconfigured = { fontFamily: '"X", serif' }
    resolveFontFamilyFallback(unconfigured)
    expect(unconfigured).toEqual({ fontFamily: '"X", serif' })

    setFallbackConfig(Object.assign(Object.create({ Inherited: { fontWeight: 'bold' } }), {
      X: { fontWeight: 'normal' },
      '"X", serif': { fontWeight: 'bold' },
      BadString: 'invalid',
      BadNull: null,
      BadArray: ['bold']
    }))

    expect(() => resolveFontFamilyFallback()).not.toThrow()
    const noFamily = { fontSize: 16 }
    resolveFontFamilyFallback(noFamily)
    expect(noFamily).toEqual({ fontSize: 16 })

    ;['Unmatched', 'Inherited', 'BadString', 'BadNull', 'BadArray'].forEach((fontFamily) => {
      const style = { fontFamily }
      resolveFontFamilyFallback(style)
      expect(style).toStrictEqual({ fontFamily })
    })

    const exactMatch = { fontFamily: '"X", serif' }
    resolveFontFamilyFallback(exactMatch)
    expect(exactMatch).toEqual({ fontFamily: '"X", serif', fontWeight: 'bold' })

    const inherited = { fontFamily: '"Inherited", serif' }
    resolveFontFamilyFallback(inherited)
    expect(inherited).not.toHaveProperty('fontWeight')
  })

  test('MpxText applies fallback on local and inherited fontFamily without polluting child pass-through', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' },
      'PingFangSC-Regular': { fontWeight: 'normal' }
    })

    const parentResult = (MpxText as any)({
      style: { fontFamily: 'PingFangSC-Semibold', fontSize: 16 },
      children: createElement('View', null)
    }, null)
    const provider = parentResult.children[0]

    expect(parentResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16,
      fontWeight: 'bold'
    })
    expect(provider.props.value.textStyle).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16
    })

    mockTextContext = provider.props.value
    const childResult = (MpxText as any)({
      style: { fontFamily: 'PingFangSC-Regular' },
      children: 'child'
    }, null)
    expect(childResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Regular',
      fontSize: 16,
      fontWeight: 'normal'
    })

    mockTextContext = { textStyle: { fontFamily: 'PingFangSC-Semibold', fontWeight: 'normal' } }
    const inheritedWeightResult = (MpxText as any)({ children: 'inherited' }, null)
    expect(inheritedWeightResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'normal'
    })
  })

  test('MpxText matches an inherited family without using the fallback fontSize as the child percentage base', () => {
    setFallbackConfig({ Large: { fontSize: 32, fontWeight: 'bold' } })
    const parent = (MpxText as any)({
      style: { fontFamily: 'Large' },
      children: createElement('View', null)
    }, null)
    expect(parent.props.style.fontSize).toBe(32)

    mockTextContext = parent.children[0].props.value
    expect(mockTextContext.textStyle).toStrictEqual({ fontFamily: 'Large' })
    const child = (MpxText as any)({ style: { fontSize: '50%' }, children: 'child' }, null)
    expect(child.props.style).toEqual({ fontFamily: 'Large', fontSize: 8, fontWeight: 'bold' })
  })

  test('MpxSimpleText and MpxInlineText normalize quoted and comma-separated families without mutating inputs', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' },
      NumericWeight: { fontWeight: 600 }
    })

    const simpleStyle = { fontFamily: "'PingFangSC-Semibold'", fontSize: 18 }
    const simpleResult = (MpxSimpleText as any)({
      style: simpleStyle,
      children: createElement('View', null)
    })
    expect(simpleResult.props.style).toEqual({ fontFamily: 'PingFangSC-Semibold', fontSize: 18, fontWeight: 'bold' })
    expect(simpleStyle).toEqual({ fontFamily: "'PingFangSC-Semibold'", fontSize: 18 })
    expect(simpleResult.children[0].props.value.textStyle).toEqual(simpleStyle)

    const inheritedStyle = { fontFamily: 'PingFangSC-Semibold, sans-serif', color: '#333' }
    mockTextContext = { textStyle: inheritedStyle }
    const inlineResult = (MpxInlineText as any)({ children: 'inline' })
    expect(inlineResult.props.style).toEqual({ fontFamily: 'PingFangSC-Semibold', color: '#333', fontWeight: 'bold' })
    expect(inheritedStyle).toEqual({ fontFamily: 'PingFangSC-Semibold, sans-serif', color: '#333' })

    mockTextContext = { textStyle: { fontFamily: 'NumericWeight' } }
    const numericWeightResult = (MpxInlineText as any)({ children: 'numeric' })
    expect(numericWeightResult.props.style).toEqual({ fontFamily: 'NumericWeight', fontWeight: '600' })
  })
})
