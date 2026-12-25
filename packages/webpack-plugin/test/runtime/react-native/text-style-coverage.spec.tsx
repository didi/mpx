import React, { useContext, useEffect } from 'react'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import { TextPassThroughContext } from '../../../lib/runtime/components/react/context'
import * as runtimeUtils from '../../../lib/runtime/components/react/utils'
import MpxText from '../../../lib/runtime/components/react/mpx-text'
import InlineText from '../../../lib/runtime/components/react/mpx-inline-text'
import SimpleText from '../../../lib/runtime/components/react/mpx-simple-text'
import SimpleView from '../../../lib/runtime/components/react/mpx-simple-view'
import Input from '../../../lib/runtime/components/react/mpx-input'
import Textarea from '../../../lib/runtime/components/react/mpx-textarea'
import CheckboxGroup from '../../../lib/runtime/components/react/mpx-checkbox-group'
import RadioGroup from '../../../lib/runtime/components/react/mpx-radio-group'
import MovableArea from '../../../lib/runtime/components/react/mpx-movable-area'
import ScrollView from '../../../lib/runtime/components/react/mpx-scroll-view'

jest.mock('react-native', () => ({
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
  StyleSheet: { create: (styles: any) => styles },
  Animated: { Value: jest.fn(), event: jest.fn(), createAnimatedComponent: (view: any) => view }
}))
jest.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }))
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: 'ScrollView',
  GestureDetector: 'GestureDetector',
  Gesture: {
    Pan: () => ({
      activeOffsetY: jest.fn().mockReturnThis(),
      failOffsetX: jest.fn().mockReturnThis(),
      onUpdate: jest.fn().mockReturnThis(),
      onEnd: jest.fn().mockReturnThis(),
      simultaneousWithExternalGesture: jest.fn().mockReturnThis()
    })
  }
}))
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: any) => ({ value }),
  useAnimatedStyle: (factory: () => any) => factory(),
  withTiming: (value: any) => value
}))
jest.mock('@mpxjs/perf', () => ({}))

describe('RN text style consumers and boundaries', () => {
  let tree: ReactTestRenderer
  function render (element: React.ReactElement) {
    act(() => { tree = create(element) })
  }

  afterEach(() => {
    jest.restoreAllMocks()
    act(() => tree.unmount())
  })

  it('resolves input and textarea styles without migrating truncation props', () => {
    const ref = React.createRef<any>()
    const style = { fontSize: '50%', lineHeight: '150%' }
    render(
      <SimpleView style={{ color: 'red', fontSize: 20 }}>
        <Input ref={ref} style={style} placeholder-style={{ color: 'gray' }} />
        <Textarea numberOfLines={4} style={{ fontSize: '50%', color: 'blue', lineHeight: 24 }} />
      </SimpleView>
    )
    const [input, area] = tree.root.findAllByType('TextInput')
    expect(input.props.style).toMatchObject({ fontSize: 10, lineHeight: 15, color: 'red' })
    expect(input.props.style).toBe(ref.current.getNodeInstance().instance.style)
    expect(input.props.placeholderTextColor).toBe('gray')
    expect(input.props.numberOfLines).toBeUndefined()
    expect(area.props.ellipsizeMode).toBeUndefined()
    expect(area.props).toMatchObject({ multiline: true, numberOfLines: 4, style: { fontSize: 10, lineHeight: 24, color: 'blue', width: 300 } })
    act(() => {
      input.props.onChange({ nativeEvent: { text: 'x' } })
      input.props.onSelectionChange({ nativeEvent: { selection: { start: 1, end: 1 } } })
    })
    expect(input.props.style).toBe(ref.current.getNodeInstance().instance.style)
    expect(style).toEqual({ fontSize: '50%', lineHeight: '150%' })
    act(() => tree.update(<Input style={style} />))
    expect(tree.root.findByType('TextInput').props.style).toMatchObject({ fontSize: 8, lineHeight: 12 })
  })

  it('resolves inherited line height per input and keeps centered inputs single-line on iOS', () => {
    render(
      <SimpleView style={{ fontSize: 20, lineHeight: '150%', textAlign: 'center' }}>
        <Input placeholder="name" style={{ fontSize: '50%' }} />
        <Textarea numberOfLines={3} />
      </SimpleView>
    )
    const [input, area] = tree.root.findAllByType('TextInput')
    expect(input.props.style).toMatchObject({ fontSize: 10, lineHeight: 15, textAlign: 'center' })
    expect(input.props.multiline).not.toBe(true)
    expect(input.props.numberOfLines).toBeUndefined()
    expect(area.props).toMatchObject({ numberOfLines: 3, style: { fontSize: 20, lineHeight: 30 } })
  })

  it('applies the Android centered placeholder workaround only to non-password inputs', () => {
    jest.replaceProperty(runtimeUtils, 'isAndroid', true)
    render(
      <SimpleView style={{ textAlign: 'center' }}>
        <Input placeholder="name" />
        <Input placeholder="password" password />
      </SimpleView>
    )
    const [input, password] = tree.root.findAllByType('TextInput')
    expect(input.props).toMatchObject({ multiline: true, numberOfLines: 1 })
    expect(password.props.secureTextEntry).toBe(true)
    expect(password.props.multiline).not.toBe(true)
    expect(password.props.numberOfLines).toBeUndefined()
  })

  it.each([
    ['checkbox-group', CheckboxGroup],
    ['radio-group', RadioGroup],
    ['movable-area', MovableArea]
  ])('passes text through %s without leaking it to View', (_, Container) => {
    render(
      <Container name="group" style={{ width: 50, color: 'red', fontSize: 20 }}>
        <MpxText style={{ color: 'blue' }}>label</MpxText>
      </Container>
    )
    const view = tree.root.findByType('View')
    expect(view.props.style.width).toBe(50)
    expect(view.props.style.color).toBeUndefined()
    expect(view.props.numberOfLines).toBeUndefined()
    expect(tree.root.findByType('Text').props).toMatchObject({ style: { fontSize: 20, color: 'blue' } })
  })

  it('shares text styles and CSS variables between the custom refresher and body', () => {
    render(
      <ScrollView refresher-enabled style={{ '--ink': 'red', fontSize: 20 }}>
        <MpxText slot="refresher" style={{ color: 'var(--ink)' }}>refresh</MpxText>
        <MpxText style={{ color: 'var(--ink)' }}>body</MpxText>
      </ScrollView>
    )
    const labels = tree.root.findAllByType('Text')
    expect(labels).toHaveLength(2)
    labels.forEach(label => expect(label.props).toMatchObject({ style: { color: 'red', fontSize: 20 } }))
  })

  it('keeps truncation local without remounting nested text or subscribing siblings', () => {
    const observe = jest.fn()
    const unmount = jest.fn()
    function Probe () {
      useEffect(() => () => { unmount() }, [])
      observe(useContext(TextPassThroughContext))
      return <SimpleText>nested</SimpleText>
    }
    const nested = <Probe />
    const content = (lines?: number, color = 'red') => (
      <SimpleView style={{ color }}>
        <InlineText numberOfLines={lines} ellipsizeMode="tail">raw</InlineText>
        <MpxText numberOfLines={2}>{nested}</MpxText>
        <SimpleText>sibling</SimpleText>
      </SimpleView>
    )
    render(content())
    const updates = [1, 2, undefined]
    updates.forEach(lines => {
      act(() => tree.update(content(lines)))
      const [raw, outer, inner, sibling] = tree.root.findAllByType('Text')
      expect(raw.props.numberOfLines).toBe(lines)
      expect(raw.props.ellipsizeMode).toBe('tail')
      expect(outer.props.numberOfLines).toBe(2)
      expect(inner.props.numberOfLines).toBeUndefined()
      expect(sibling.props.ellipsizeMode).toBeUndefined()
      expect(inner.props.style.color).toBe('red')
    })
    expect(unmount).not.toHaveBeenCalled()
    expect(observe.mock.calls).toEqual([[{ color: 'red' }]])
    act(() => tree.update(content(1, 'blue')))
    expect(tree.root.findAllByType('Text')[2].props.style.color).toBe('blue')
  })

  it('keeps the style provider mounted when dynamic styles are added and removed', () => {
    const unmount = jest.fn()
    function Probe () {
      useEffect(() => () => { unmount() }, [])
      return <MpxText>child</MpxText>
    }
    const content = (color?: string) => (
      <SimpleView style={{ color: 'red' }}>
        <SimpleView enable-text-pass-through style={color ? { color } : undefined}>
          <Probe />
        </SimpleView>
      </SimpleView>
    )
    render(content())
    act(() => tree.update(content('blue')))
    expect(tree.root.findByType('Text').props.style.color).toBe('blue')
    act(() => tree.update(content()))
    expect(tree.root.findByType('Text').props.style.color).toBe('red')
    expect(unmount).not.toHaveBeenCalled()
  })
})
