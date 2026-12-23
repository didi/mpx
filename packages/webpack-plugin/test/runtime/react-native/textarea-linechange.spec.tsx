import React from 'react'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import Textarea from '../../../lib/runtime/components/react/mpx-textarea'
import SimpleView from '../../../lib/runtime/components/react/mpx-simple-view'

jest.mock('react-native', () => ({
  TextInput: 'TextInput',
  View: 'View',
  StyleSheet: { create: (styles: any) => styles },
  PixelRatio: { get: () => 2.625, getFontScale: () => 1.5 }
}))
jest.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }))
jest.mock('react-native-gesture-handler', () => ({}))
jest.mock('@mpxjs/perf', () => ({}))

describe('textarea linechange', () => {
  let tree: ReactTestRenderer | undefined
  const change = jest.fn()
  const input = () => tree!.root.findByType('TextInput')
  const counts = () => change.mock.calls.map(([event]) => event.detail.lineCount)

  function render (value: string, style = {}, props = {}) {
    const element = <Textarea auto-height value={value} style={style} bindlinechange={change} {...props} />
    act(() => {
      if (tree) tree.update(element)
      else tree = create(element)
    })
  }

  function renderAndroid (style: object, props: object) {
    // utils 在模块初始化时读取目标平台，隔离加载时复用渲染器的 React 实例。
    jest.replaceProperty(global, '__mpx_mode__', 'android')
    jest.isolateModules(() => {
      jest.doMock('react', () => React)
      const AndroidTextarea = jest.requireActual('../../../lib/runtime/components/react/mpx-textarea').default
      act(() => {
        tree = create(<AndroidTextarea auto-height value="long text" style={style} bindlinechange={change} {...props} />)
      })
    })
  }

  function measure (height: number) {
    input().props.onContentSizeChange({ nativeEvent: { contentSize: { width: 180, height } } })
  }

  afterEach(() => {
    act(() => tree?.unmount())
    tree = undefined
    jest.restoreAllMocks()
    change.mockClear()
  })

  it('uses native content height for bulk edits and ignores placeholder height when empty', () => {
    const frame = jest.spyOn(global, 'requestAnimationFrame')
    render('a\r\nb\rc', { lineHeight: 20 }, { id: 'field', placeholder: 'first\nsecond\nthird' })
    expect(input().props.onLayout).toBeUndefined()
    measure(60)
    expect(change.mock.calls[0][0]).toMatchObject({
      type: 'linechange', target: { id: 'field' }, detail: { height: 60, lineCount: 3, lineHeight: 20 }
    })
    act(() => input().props.onChange({ nativeEvent: { text: 'a\nb\nc\n\n' } }))
    expect(counts()).toEqual([3])
    measure(100)
    act(() => input().props.onChange({ nativeEvent: { text: '' } }))
    measure(60)
    expect(counts()).toEqual([3, 5, 1])
    expect(frame).not.toHaveBeenCalled()
  })

  it.each([
    [{}, 191],
    [{ fontSize: 20 }, 239],
    [{ fontSize: 16, paddingVertical: 8 }, 207]
  ])('estimates initial soft wraps from font size without calibration for %p', (style, height) => {
    render('a'.repeat(100), style)
    measure(height)
    expect(counts()).toEqual([10])
  })

  it('reports soft wraps and deletions when the first character replaces an equal-height placeholder', () => {
    render('', { padding: 8 }, { placeholder: 'Type here' })
    measure(35.33)
    act(() => input().props.onChange({ nativeEvent: { text: 'a' } }))
    const edits = [[16, 55], [30, 74], [19, 55], [4, 36]]
    edits.forEach(([length, height]) => {
      act(() => input().props.onChange({ nativeEvent: { text: 'a'.repeat(length) } }))
      measure(height)
    })
    expect(counts()).toEqual([1, 2, 3, 2, 1])
  })

  it('uses the latest inherited line height and deduplicates unchanged counts', () => {
    const field = (fontSize: number) => (
      <SimpleView style={{ fontSize, lineHeight: '150%' }}>
        <Textarea auto-height value="some words" bindlinechange={change} style={{ paddingVertical: 8 }} />
      </SimpleView>
    )
    act(() => { tree = create(field(20)) })
    measure(106)
    act(() => tree!.update(field(16)))
    measure(88)
    measure(64)
    expect(counts()).toEqual([3, 2])
  })

  it('subtracts vertical padding from Fabric content height', () => {
    render('long text', { lineHeight: 24, padding: 8 })
    measure(88)
    expect(counts()).toEqual([3])
  })

  it('accounts for Android density, font scaling and padding', () => {
    renderAndroid({ lineHeight: 20, paddingTop: 8, paddingBottom: 12 }, { allowFontScaling: true })
    // 扣除内边距后为 75，按物理像素向上取整后行高略大于 30。
    measure(95)
    measure(110.29)
    expect(counts()).toEqual([2, 3])
  })

  it('skips line measurement for fixed-height textareas on Android too', () => {
    renderAndroid({ height: 64 }, { 'auto-height': false })
    expect(input().props.onContentSizeChange).toBeUndefined()
    expect(input().props.style.height).toBe(64)
  })

  it.each([
    { bindlinechange: undefined },
    { 'auto-height': false }
  ])('skips measurement when initially disabled by %p and rejects late activation', (props) => {
    const error = jest.spyOn(global.__mpx.config, 'errorHandler')
    const frame = jest.spyOn(global, 'requestAnimationFrame')
    render('', {}, props)
    const node = input()
    act(() => node.props.onChange({ nativeEvent: { text: 'a\nb' } }))
    expect(node.props.onContentSizeChange).toBeUndefined()
    expect(node.props.onLayout).toBeUndefined()
    expect(error).not.toHaveBeenCalled()

    render('a\nb')
    expect(error.mock.calls[0][0]).toContain('textarea linechange requires')
    expect(input()).toBe(node)
    expect(node.props.onContentSizeChange).toBeUndefined()
    expect(node.props.onLayout).toBeUndefined()
    expect(frame).not.toHaveBeenCalled()
  })

  it.each([
    { bindlinechange: undefined },
    { 'auto-height': false }
  ])('allows disabling linechange via %p after initial activation', (props) => {
    const error = jest.spyOn(global.__mpx.config, 'errorHandler')
    render('text')
    measure(20)
    render('text', {}, props)
    expect(input().props.onContentSizeChange).toBeUndefined()
    render('text')
    measure(40)
    expect(error).not.toHaveBeenCalled()
    expect(counts()).toEqual([1, 2])
  })
})
