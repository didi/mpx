import React from 'react'
import { act, create, ReactTestRenderer } from 'react-test-renderer'
import { useHover } from '../../../lib/runtime/components/react/utils'
import MpxSectionList from '../../../lib/runtime/components/react/mpx-section-list'

jest.mock('react-native', () => ({
  SectionList: 'SectionList',
  StyleSheet: { create: (styles: any) => styles }
}))
jest.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }))
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  Gesture: {
    Native: () => ({ withRef: jest.fn().mockReturnThis() }),
    Pan: () => ({
      onTouchesDown: jest.fn().mockReturnThis(),
      onTouchesUp: jest.fn().mockReturnThis(),
      runOnJS: jest.fn().mockReturnThis()
    })
  }
}))

function Hover ({ enabled, disabled }: { enabled: boolean, disabled?: boolean }) {
  return React.createElement('Hover', useHover({ enableHover: enabled, hoverStartTime: 10, hoverStayTime: 20, disabled }))
}

describe('first-render options', () => {
  let tree: ReactTestRenderer
  let error: jest.SpyInstance

  beforeEach(() => {
    error = jest.spyOn(global.__mpx.config, 'errorHandler')
  })

  afterEach(() => {
    act(() => tree.unmount())
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('keeps the original gesture tracking presses while hover feedback is off', () => {
    jest.useFakeTimers()
    act(() => { tree = create(<Hover enabled />) })
    const hover = () => tree.root.findByType('Hover').props
    const gesture = hover().gesture
    act(() => {
      gesture.onTouchesDown.mock.calls[0][0]()
      jest.advanceTimersByTime(10)
    })
    expect(hover().isHover).toBe(true)
    act(() => tree.update(<Hover enabled={false} />))
    expect(hover().isHover).toBe(false)
    expect(hover().gesture).toBe(gesture)
    act(() => tree.update(<Hover enabled />))
    expect(hover().isHover).toBe(true)
    act(() => tree.update(<Hover enabled={false} disabled />))
    act(() => {
      gesture.onTouchesUp.mock.calls[0][0]()
      jest.advanceTimersByTime(20)
    })
    act(() => tree.update(<Hover enabled />))
    expect(hover().gesture).toBe(gesture)
    expect(hover().isHover).toBe(false)
    expect(error).not.toHaveBeenCalled()
  })

  it('enables exposure from the first listener and keeps the native callback pair stable', () => {
    const onExposure = jest.fn()
    const onResume = jest.fn()
    const data = [{ title: 'first' }, { title: 'second' }]
    const list = (listener?: jest.Mock) => (
      <MpxSectionList list-data={data} item-exposure-threshold={50} binditemexposure={listener} />
    )
    act(() => { tree = create(list(onExposure)) })
    const pairs = () => tree.root.findByType('SectionList').props.viewabilityConfigCallbackPairs
    const initial = pairs()
    expect(initial[0].viewabilityConfig.itemVisiblePercentThreshold).toBe(50)
    const visibility = (index: number, isViewable: boolean) => initial[0].onViewableItemsChanged({
      changed: [{ index, item: data[index - 1], isViewable }]
    })
    visibility(1, true)
    expect(onExposure.mock.calls[0][0].detail.items).toMatchObject([{ index: 0, itemData: data[0], threshold: 50 }])
    act(() => tree.update(list()))
    expect(pairs()).toBe(initial)
    visibility(2, true)
    expect(onExposure).toHaveBeenCalledTimes(1)
    act(() => tree.update(list(onResume)))
    visibility(1, true)
    expect(onResume).not.toHaveBeenCalled()
    act(() => tree.update(list()))
    visibility(1, false)
    act(() => tree.update(list(onResume)))
    visibility(1, true)
    expect(onResume).toHaveBeenCalledTimes(1)
    expect(onExposure).toHaveBeenCalledTimes(1)
    expect(error).not.toHaveBeenCalled()
  })

  it.each([true, false])('ignores the legacy exposure flag (%p) and filters it from native props', (flag) => {
    const listener = flag ? undefined : jest.fn()
    act(() => { tree = create(<MpxSectionList enable-item-exposure={flag} binditemexposure={listener} />) })
    const props = tree.root.findByType('SectionList').props
    expect(props).not.toHaveProperty('enable-item-exposure')
    expect(!!props.viewabilityConfigCallbackPairs).toBe(!!listener)
  })

  it('rejects late activation of hover and exposure', () => {
    const onExposure = jest.fn()
    const content = (enabled: boolean) => (
      <>
        <Hover enabled={enabled} />
        <MpxSectionList binditemexposure={enabled ? onExposure : undefined} />
      </>
    )
    act(() => { tree = create(content(false)) })
    act(() => tree.update(content(true)))
    expect(error.mock.calls.map(([msg]) => msg)).toEqual([
      expect.stringContaining('hover-class must be enabled'),
      expect.stringContaining('[binditemexposure] must be bound')
    ])
    expect(tree.root.findByType('Hover').props.gesture).toBeUndefined()
    expect(tree.root.findByType('SectionList').props.viewabilityConfigCallbackPairs).toBeUndefined()
  })
})
