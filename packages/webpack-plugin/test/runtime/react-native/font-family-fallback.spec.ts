/// <reference types="jest" />

let mockTextContext: any

const mockGlobal = global as any
mockGlobal.__mpx_perf__ = false
mockGlobal.__mpx_perf_framework__ = false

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
    useContext: jest.fn(() => mockTextContext),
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

const mockedUseContext = useContext as jest.Mock
const mockedCreateElement = createElement as jest.Mock

const setFallbackConfig = (fontFamilyFallback?: Record<string, any>) => {
  mockGlobal.__mpx = {
    config: {
      ignoreWarning: true,
      errorHandler: () => undefined,
      rnConfig: fontFamilyFallback ? { fontFamilyFallback } : {}
    }
  }
}

describe('fontFamilyFallback', () => {
  beforeEach(() => {
    mockTextContext = null
    setFallbackConfig()
    mockedUseContext.mockImplementation((ctx: any) => (
      ctx === TextPassThroughContext ? mockTextContext : null
    ))
    mockedUseContext.mockClear()
    mockedCreateElement.mockClear()
  })

  afterEach(() => {
    setFallbackConfig()
    mockTextContext = null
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
      BadNull: null
    })

    expect(resolveFontFamilyFallback({ fontFamily: 'PingFangSC-Regular' })).toEqual({
      fontFamily: 'PingFangSC-Regular'
    })
    expect(resolveFontFamilyFallback({ fontFamily: 'toString' })).toEqual({
      fontFamily: 'toString'
    })
    expect(resolveFontFamilyFallback({ fontFamily: 'BadString' })).toEqual({
      fontFamily: 'BadString'
    })
    expect(resolveFontFamilyFallback({ fontFamily: 'BadNull' })).toEqual({
      fontFamily: 'BadNull'
    })
  })

  test('applies fallback fontWeight when missing and preserves explicit fontWeight', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' }
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16
    })).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 16,
      fontWeight: 'bold'
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: '400'
    })).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: '400'
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'normal'
    })).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'normal'
    })
  })

  test('supports replacing or clearing fontFamily and preserves when fontFamily key is omitted', () => {
    setFallbackConfig({
      'DINAlternate-Bold': { fontFamily: 'din_alternate_bold', fontWeight: 'bold' },
      'PingFangSC-Semibold': { fontFamily: undefined, fontWeight: 'bold' },
      LegacyFont: { fontFamily: '', fontWeight: '600' },
      KeepFont: { fontWeight: 'bold' }
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'DINAlternate-Bold'
    })).toEqual({
      fontFamily: 'din_alternate_bold',
      fontWeight: 'bold'
    })

    const clearedUndefined = resolveFontFamilyFallback({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 14
    })
    expect(clearedUndefined).toEqual({
      fontSize: 14,
      fontWeight: 'bold'
    })
    expect('fontFamily' in (clearedUndefined as Record<string, any>)).toBe(false)

    const clearedEmpty = resolveFontFamilyFallback({
      fontFamily: 'LegacyFont'
    })
    expect(clearedEmpty).toEqual({
      fontWeight: '600'
    })
    expect('fontFamily' in (clearedEmpty as Record<string, any>)).toBe(false)

    expect(resolveFontFamilyFallback({
      fontFamily: 'KeepFont'
    })).toEqual({
      fontFamily: 'KeepFont',
      fontWeight: 'bold'
    })
  })

  test('applies multiple fallback TextStyle properties without overwriting explicit user values', () => {
    setFallbackConfig({
      CustomItalic: {
        fontWeight: 'bold',
        fontStyle: 'italic',
        includeFontPadding: false,
        letterSpacing: 1.5
      }
    })

    expect(resolveFontFamilyFallback({
      fontFamily: 'CustomItalic',
      fontStyle: 'normal',
      includeFontPadding: true
    })).toEqual({
      fontFamily: 'CustomItalic',
      fontWeight: 'bold',
      fontStyle: 'normal',
      includeFontPadding: true,
      letterSpacing: 1.5
    })
  })

  test('MpxText applies fallback on local and inherited fontFamily without polluting child pass-through', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' },
      'PingFangSC-Regular': { fontWeight: 'normal' }
    })

    const childNode = createElement('View', null)
    const parentResult = (MpxText as any)({
      style: {
        fontFamily: 'PingFangSC-Semibold',
        fontSize: 16
      },
      children: childNode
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

    // 子节点覆盖为 PingFangSC-Regular 时不应被父级兜底出来的 bold 污染
    mockTextContext = provider.props.value
    const childResult = (MpxText as any)({
      style: {
        fontFamily: 'PingFangSC-Regular'
      },
      children: 'child'
    }, null)

    expect(childResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Regular',
      fontSize: 16,
      fontWeight: 'normal'
    })

    // 继承或显式设置了 fontWeight 时优先保留用户值
    mockTextContext = {
      textStyle: {
        fontFamily: 'PingFangSC-Semibold',
        fontWeight: 'normal'
      }
    }
    const inheritedWeightResult = (MpxText as any)({
      children: 'inherited'
    }, null)
    expect(inheritedWeightResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'normal'
    })

    mockTextContext = {
      textStyle: {
        fontFamily: 'PingFangSC-Semibold'
      }
    }
    const inheritedFamilyResult = (MpxText as any)({
      children: 'inherited-family'
    }, null)
    expect(inheritedFamilyResult.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'bold'
    })
  })

  test('MpxSimpleText applies fallback without mutating props.style or child pass-through', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' }
    })

    const propsStyle = { fontFamily: 'PingFangSC-Semibold', fontSize: 18 }
    const childNode = createElement('View', null)
    const result = (MpxSimpleText as any)({
      style: propsStyle,
      children: childNode
    })
    const provider = result.children[0]

    expect(result.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 18,
      fontWeight: 'bold'
    })
    expect(propsStyle).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 18
    })
    expect(provider.props.value.textStyle).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      fontSize: 18
    })
  })

  test('MpxInlineText applies fallback on inherited fontFamily without mutating context', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' }
    })

    const inheritedStyle = { fontFamily: 'PingFangSC-Semibold', color: '#333' }
    mockTextContext = {
      textStyle: inheritedStyle
    }

    const result = (MpxInlineText as any)({
      children: 'inline text'
    })

    expect(result.props.style).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      color: '#333',
      fontWeight: 'bold'
    })
    expect(inheritedStyle).toEqual({
      fontFamily: 'PingFangSC-Semibold',
      color: '#333'
    })
  })

  test('MpxInput applies fallback and preserves explicit fontWeight', () => {
    setFallbackConfig({
      'PingFangSC-Semibold': { fontWeight: 'bold' }
    })

    const fallbackResult = (MpxInput as any)({
      style: {
        fontFamily: 'PingFangSC-Semibold'
      }
    }, null)

    expect(fallbackResult.props.style).toEqual({
      padding: 0,
      backgroundColor: '#fff',
      boxSizing: 'content-box',
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'bold'
    })

    const explicitResult = (MpxInput as any)({
      style: {
        fontFamily: 'PingFangSC-Semibold',
        fontWeight: 'normal'
      }
    }, null)

    expect(explicitResult.props.style).toEqual({
      padding: 0,
      backgroundColor: '#fff',
      boxSizing: 'content-box',
      fontFamily: 'PingFangSC-Semibold',
      fontWeight: 'normal'
    })
  })
})
