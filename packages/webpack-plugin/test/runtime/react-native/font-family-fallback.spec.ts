/// <reference types="jest" />

import type { TextStyle } from 'react-native'

let mockTextContext: TextStyle | null

jest.mock('react-native', () => {
  const emitter = {
    emit: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() }))
  }
  return {
    Text: 'Text',
    TextInput: 'TextInput',
    View: 'View',
    PixelRatio: { getFontScale: () => 1, get: () => 2 },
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
// eslint-disable-next-line import/first
import MpxInput from '../../../lib/runtime/components/react/mpx-input'
// eslint-disable-next-line import/first
import MpxTextarea from '../../../lib/runtime/components/react/mpx-textarea'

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

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('applies fallback properties without overwriting explicit values and handles fontFamily replacement/removal', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold', fontStyle: 'italic' },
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

  test('filters only the matched entry in development and reads in-place changes without modifying the config', () => {
    const fallback = {
      fontSize: 18,
      lineHeight: 24,
      letterSpacing: -1,
      fontStyle: 'italic',
      includeFontPadding: false,
      fontWeight: 600,
      color: 'red',
      width: 100,
      transform: 'scale(2)',
      textAlign: 'right'
    }
    setFallbackConfig({ A: fallback })
    const render = () => (MpxText as any)({ style: { fontFamily: 'A' }, children: 'text' }, null).props.style
    expect(render()).toStrictEqual({ fontFamily: 'A', fontSize: 18, fontStyle: 'italic', fontWeight: '600' })
    expect(fallback).toMatchObject({ fontWeight: 600, width: 100 })

    fallback.fontWeight = 400
    expect(render()).toMatchObject({ fontWeight: '400' })
  })

  test('skips reading the node font family when no fallback map is configured', () => {
    const getFontFamily = jest.fn(() => 'A')
    resolveFontFamilyFallback(Object.defineProperty({}, 'fontFamily', { get: getFontFamily }))
    expect(getFontFamily).not.toHaveBeenCalled()
  })

  test.each(['development', 'production'])('only filters and warns about unsupported keys outside production (%s)', (env) => {
    const warnHandler = jest.fn()
    jest.replaceProperty(process.env, 'NODE_ENV', env)
    jest.replaceProperty((global as any).__mpx, 'config', { warnHandler })
    const fallback = { position: 'fixed', constructor: 'invalid', fontWeight: 'medium' }
    setFallbackConfig({ A: fallback, B: fallback, Unused: { padding: 8 } })
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { resolveFontFamilyFallback } = require('../../../lib/runtime/components/react/utils')
      ;['A', 'A', 'B'].forEach(fontFamily => {
        const style = { fontFamily }
        resolveFontFamilyFallback(style)
        expect(style).toStrictEqual(env === 'production'
          ? { fontFamily, fontWeight: 'medium', position: 'fixed' }
          : { fontFamily, fontWeight: 'medium' })
      })
    })
    expect(warnHandler.mock.calls.map(([msg]) => msg)).toEqual(env === 'production'
      ? []
      : [
          expect.stringContaining('[position] in rnConfig.fontFamilyFallback["A"]'),
          expect.stringContaining('[constructor] in rnConfig.fontFamilyFallback["A"]')
        ])
  })

  test('only matches exact own keys with valid fallback styles', () => {
    const unconfigured = { fontFamily: 'X' }
    resolveFontFamilyFallback(unconfigured)
    expect(unconfigured).toEqual({ fontFamily: 'X' })

    setFallbackConfig(Object.assign(Object.create({ Inherited: { fontWeight: 'bold' } }), {
      X: { fontWeight: 'normal' },
      BadString: 'invalid',
      BadNull: null,
      BadArray: ['bold']
    }))

    expect(() => resolveFontFamilyFallback()).not.toThrow()
    const noFamily = { fontSize: 16 }
    resolveFontFamilyFallback(noFamily)
    expect(noFamily).toEqual({ fontSize: 16 })

    ;['Unmatched', "'X'", 'X, serif', 'Inherited', 'BadString', 'BadNull', 'BadArray'].forEach((fontFamily) => {
      const style = { fontFamily }
      resolveFontFamilyFallback(style)
      expect(style).toStrictEqual({ fontFamily })
    })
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
    expect(provider.props.value).toEqual({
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

    mockTextContext = { fontFamily: 'PingFangSC-Semibold', fontWeight: 'normal' }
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
    expect(mockTextContext).toStrictEqual({ fontFamily: 'Large' })
    const child = (MpxText as any)({ style: { fontSize: '50%' }, children: 'child' }, null)
    expect(child.props.style).toEqual({ fontFamily: 'Large', fontSize: 8, fontWeight: 'bold' })
  })

  test('MpxSimpleText and MpxInlineText apply fallback without mutating inputs', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' },
      NumericWeight: { fontWeight: 600 }
    })

    const simpleStyle = { fontFamily: 'PingFangSC-Semibold', fontSize: 18 }
    const simpleResult = (MpxSimpleText as any)({
      style: simpleStyle,
      children: createElement('View', null)
    })
    expect(simpleResult.props.style).toEqual({ fontFamily: 'PingFangSC-Semibold', fontSize: 18, fontWeight: 'bold' })
    expect(simpleStyle).toEqual({ fontFamily: 'PingFangSC-Semibold', fontSize: 18 })
    expect(simpleResult.children[0].props.value).toEqual(simpleStyle)

    const inheritedStyle = { fontFamily: 'PingFangSC-Semibold', color: '#333' }
    mockTextContext = inheritedStyle
    const inlineResult = (MpxInlineText as any)({ children: 'inline' })
    expect(inlineResult.props.style).toEqual({ fontFamily: 'PingFangSC-Semibold', color: '#333', fontWeight: 'bold' })
    expect(inheritedStyle).toEqual({ fontFamily: 'PingFangSC-Semibold', color: '#333' })

    mockTextContext = { fontFamily: 'NumericWeight' }
    const numericWeightResult = (MpxInlineText as any)({ children: 'numeric' })
    expect(numericWeightResult.props.style).toEqual({ fontFamily: 'NumericWeight', fontWeight: '600' })
  })

  describe.each([
    { name: 'MpxInput', Component: MpxInput, defaults: { padding: 0, backgroundColor: '#fff' } },
    { name: 'MpxTextarea', Component: MpxTextarea, defaults: { width: 300, height: 150 } }
  ])('$name', ({ Component, defaults }) => {
    const fontFamily = 'PingFangSC-Semibold'

    function renderStyle (style?: TextStyle) {
      const element = (Component as any)({ style }, null)
      const input = Component === MpxTextarea ? element.type(element.props, null) : element
      return input.props.style
    }

    test('applies the local font fallback without changing props or overriding built-in styles', () => {
      setFallbackConfig({
        [fontFamily]: { fontWeight: 'bold', padding: 8, backgroundColor: 'red', width: 100, height: 50 }
      })
      const style = { fontFamily }
      const result = renderStyle(style)
      expect(result).toMatchObject({ fontFamily, fontWeight: 'bold' })
      expect(result).toMatchObject(defaults)
      expect(style).toStrictEqual({ fontFamily })
    })

    test('stringifies the fallback weight for an inherited family without mutating context', () => {
      setFallbackConfig({ [fontFamily]: { fontWeight: 600 } })
      const inheritedStyle = { fontFamily }
      mockTextContext = inheritedStyle
      expect(renderStyle()).toMatchObject({ fontFamily, fontWeight: '600' })
      expect(inheritedStyle).toStrictEqual({ fontFamily })
    })

    test('preserves explicit local and inherited weights', () => {
      setFallbackConfig({ [fontFamily]: { fontWeight: 'bold' } })
      expect(renderStyle({ fontFamily, fontWeight: 'normal' }).fontWeight).toBe('normal')
      mockTextContext = { fontFamily, fontWeight: 'normal' }
      expect(renderStyle().fontWeight).toBe('normal')
    })
  })

  test('MpxInput keeps local and inherited spacing while resolving line height against the fallback font size', () => {
    mockTextContext = { letterSpacing: 2, includeFontPadding: false }
    setFallbackConfig({ Large: { fontSize: 24, lineHeight: 20, letterSpacing: 1, includeFontPadding: true } })
    const input = (MpxInput as any)({ style: { fontFamily: 'Large', lineHeight: '150%' } }, null)
    expect(input.props.style).toMatchObject({ fontSize: 24, lineHeight: 36, letterSpacing: 2, includeFontPadding: false })
  })
})
