/// <reference types="jest" />

let mockTextContext: any

jest.mock('react-native', () => {
  const emitter = {
    emit: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() }))
  }
  return {
    Text: 'Text',
    TextInput: 'TextInput',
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
// eslint-disable-next-line import/first
import MpxInput from '../../../lib/runtime/components/react/mpx-input'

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
      'PingFangSC-Semibold': { fontWeight: 'bold', fontStyle: 'italic' },
      'DINAlternate-Bold': { fontFamily: 'din_alternate_bold', fontWeight: 'bold' },
      ClearUndefined: { fontFamily: undefined, fontWeight: 'bold' },
      ClearEmpty: { fontFamily: '', fontWeight: '600' },
      NumericWeight: { fontWeight: 600 },
      InvalidFontNumber: { fontFamily: 123, fontWeight: 'bold' },
      InvalidFontBoolean: { fontFamily: false, fontWeight: 600 }
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16,
      fontStyle: 'normal'
    })).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16,
      fontWeight: 'bold',
      fontStyle: 'normal'
    })

    expect(resolveFontFamilyFallback({ fontFamily: 'DINAlternate-Bold' })).toEqual({
      fontFamily: 'din_alternate_bold',
      fontWeight: 'bold'
    })

    const clearedUndefined = resolveFontFamilyFallback({ fontFamily: 'ClearUndefined', fontSize: 14 })
    expect(clearedUndefined).toEqual({ fontSize: 14, fontWeight: 'bold' })
    expect('fontFamily' in (clearedUndefined as Record<string, any>)).toBe(false)

    const clearedEmpty = resolveFontFamilyFallback({ fontFamily: 'ClearEmpty' })
    expect(clearedEmpty).toEqual({ fontWeight: '600' })
    expect('fontFamily' in (clearedEmpty as Record<string, any>)).toBe(false)

    expect(resolveFontFamilyFallback({ fontFamily: 'NumericWeight' })).toEqual({
      fontFamily: 'NumericWeight',
      fontWeight: '600'
    })
    expect(resolveFontFamilyFallback({ fontFamily: 'InvalidFontNumber' })).toEqual({
      fontFamily: 'InvalidFontNumber',
      fontWeight: 'bold'
    })
    expect(resolveFontFamilyFallback({ fontFamily: 'InvalidFontBoolean' })).toEqual({
      fontFamily: 'InvalidFontBoolean',
      fontWeight: '600'
    })
  })

  test('keeps style unchanged when config is missing, unmatched, prototype key, or invalid fallback', () => {
    expect(resolveFontFamilyFallback(undefined)).toBeUndefined()
    expect(resolveFontFamilyFallback({ fontSize: 16 })).toEqual({ fontSize: 16 })
    expect(resolveFontFamilyFallback({ fontFamily: 'PingFangSC-Semibold' })).toEqual({
      fontFamily: 'PingFangSC-Semibold'
    })

    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' },
      BadString: 'invalid',
      BadNull: null,
      BadArray: ['bold']
    })

    expect(resolveFontFamilyFallback({ fontFamily: 'PingFangSC-Regular' })).toEqual({ fontFamily: 'PingFangSC-Regular' })
    expect(resolveFontFamilyFallback({ fontFamily: 'toString' })).toEqual({ fontFamily: 'toString' })
    expect(resolveFontFamilyFallback({ fontFamily: 'BadString' })).toEqual({ fontFamily: 'BadString' })
    expect(resolveFontFamilyFallback({ fontFamily: 'BadNull' })).toEqual({ fontFamily: 'BadNull' })
    expect(resolveFontFamilyFallback({ fontFamily: 'BadArray' })).toEqual({ fontFamily: 'BadArray' })
  })

  test('clones object and array fallback values to avoid mutating or freezing global config', () => {
    const fontVariant = ['tabular-nums']
    const textShadowOffset = { width: 1, height: 2 }
    setFallbackConfig({
      RichFont: { fontVariant, textShadowOffset }
    })

    const resolved = resolveFontFamilyFallback({ fontFamily: 'RichFont' }) as Record<string, any>
    expect(resolved.fontVariant).toEqual(['tabular-nums'])
    expect(resolved.textShadowOffset).toEqual({ width: 1, height: 2 })
    expect(resolved.fontVariant).not.toBe(fontVariant)
    expect(resolved.textShadowOffset).not.toBe(textShadowOffset)

    Object.freeze(resolved.fontVariant)
    Object.freeze(resolved.textShadowOffset)
    expect(Object.isFrozen(fontVariant)).toBe(false)
    expect(Object.isFrozen(textShadowOffset)).toBe(false)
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

  test('MpxSimpleText, MpxInlineText, and MpxInput apply fallback without mutating inputs', () => {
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
    expect(simpleResult.children[0].props.value.textStyle).toEqual({ fontFamily: 'PingFangSC-Semibold', fontSize: 18 })

    const inheritedStyle = { fontFamily: 'PingFangSC-Semibold', color: '#333' }
    mockTextContext = { textStyle: inheritedStyle }
    const inlineResult = (MpxInlineText as any)({ children: 'inline' })
    expect(inlineResult.props.style).toEqual({ fontFamily: 'PingFangSC-Semibold', color: '#333', fontWeight: 'bold' })
    expect(inheritedStyle).toEqual({ fontFamily: 'PingFangSC-Semibold', color: '#333' })

    const inputResult = (MpxInput as any)({ style: { fontFamily: 'PingFangSC-Semibold' } }, null)
    expect(inputResult.props.style).toEqual(expect.objectContaining({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'bold'
    }))

    const numericWeightInputResult = (MpxInput as any)({ style: { fontFamily: 'NumericWeight' } }, null)
    expect(numericWeightInputResult.props.style).toEqual(expect.objectContaining({
      fontFamily: 'NumericWeight',
      fontWeight: '600'
    }))
  })
})
