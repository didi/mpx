/// <reference types="jest" />

const mockKeyboardListeners: Record<string, (evt?: any) => void> = {}
const mockUseContext = jest.fn()
const mockUseEffect = jest.fn((effect: () => void) => effect())
const mockWithTiming = jest.fn((value: number) => value)
const mockDimensions = jest.fn()
let mockIOS = false

jest.mock('react-native', () => ({
  Platform: {
    get OS () { return mockIOS ? 'ios' : 'android' },
    constants: { interfaceIdiom: 'phone' }
  },
  Dimensions: { get: (name: string) => mockDimensions(name) },
  Keyboard: {
    addListener: jest.fn((event: string, listener: (evt?: any) => void) => {
      mockKeyboardListeners[event] = listener
      return { remove: jest.fn() }
    }),
    isVisible: jest.fn(() => false),
    dismiss: jest.fn()
  },
  View: 'View'
}))

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: any) => ({ value }),
  useAnimatedStyle: (factory: () => any) => factory(),
  withTiming: (value: number) => mockWithTiming(value),
  Easing: {
    ease: 'ease',
    quad: 'quad',
    inOut: (value: any) => value,
    out: (value: any) => value
  },
  cancelAnimation: jest.fn()
}))

jest.mock('react', () => {
  const actual = jest.requireActual('react')
  return Object.assign({}, actual, {
    useContext: (...args: any[]) => mockUseContext(...args),
    useEffect: (effect: () => void) => mockUseEffect(effect),
    useRef: (value: any) => ({ current: value })
  })
})

jest.mock('../../../lib/runtime/components/react/utils', () => ({
  get isAndroid () { return !mockIOS },
  get isIOS () { return mockIOS }
}))

// eslint-disable-next-line import/first
import KeyboardAvoidingView from '../../../lib/runtime/components/react/mpx-keyboard-avoiding-view'

const keyboardShowEvent = {
  endCoordinates: {
    height: 300,
    screenY: 500
  }
}

const createInput = () => ({
  blur: jest.fn(),
  isFocused: jest.fn(() => true)
})

const renderKeyboardAvoidingView = (input: ReturnType<typeof createInput>) => {
  const keyboardAvoid = {
    current: {
      cursorSpacing: 0,
      ref: { current: input },
      adjustPosition: false
    } as any
  }
  mockUseContext.mockReturnValue(keyboardAvoid)
  ;(KeyboardAvoidingView as any)({})
  return keyboardAvoid
}

describe('MpxKeyboardAvoidingView RN runtime', () => {
  beforeEach(() => {
    Object.keys(mockKeyboardListeners).forEach((event) => delete mockKeyboardListeners[event])
    mockUseContext.mockReset()
    mockUseEffect.mockClear()
    mockWithTiming.mockClear()
    mockIOS = false
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  test.each([
    ['ios', true, 400, 16, 0],
    ['ios', true, 540, 16, 12],
    ['ios', true, 600, 0, 56],
    ['ios', true, 600, 16, 72],
    ['android', true, 600, 16, 16],
    ['android', false, 600, 16, 72]
  ] as const)('ordinary phone %s with native avoidance %s, input bottom %i and spacing %i moves by %i', (os, nativeAvoidance, bottom, spacing, expected) => {
    mockIOS = os === 'ios'
    jest.useFakeTimers()
    jest.replaceProperty(global as any, '__mpx', { config: { rnConfig: { enableNativeKeyboardAvoiding: nativeAvoidance } } })
    mockDimensions.mockImplementation(name => ({ width: 390, height: name === 'screen' ? 844 : 780, scale: 3 }))
    const input = Object.assign(createInput(), {
      measure: (onMeasure: (...values: number[]) => void) => onMeasure(0, 0, 200, 40, 24, bottom - 40),
      measureInWindow: jest.fn()
    })
    const keyboardAvoid = renderKeyboardAvoidingView(input)
    keyboardAvoid.current.adjustPosition = true
    keyboardAvoid.current.cursorSpacing = spacing

    mockKeyboardListeners[mockIOS ? 'keyboardWillShow' : 'keyboardDidShow']({
      endCoordinates: { screenX: 0, screenY: 544, width: 390, height: 300 }
    })
    jest.runAllTimers()
    expect(input.measureInWindow).not.toHaveBeenCalled()
    expect(mockWithTiming).toHaveBeenLastCalledWith(expected)
    mockKeyboardListeners[mockIOS ? 'keyboardWillHide' : 'keyboardDidHide']()
    expect(mockWithTiming).toHaveBeenLastCalledWith(0)
  })

  describe('iOS keyboard overlap', () => {
    // 尺寸取自 Duo 展开竖屏真机，宿主顶部在屏幕 y=84 pt，输入框底部在页面 y=475 pt。
    const screen = { width: 669, height: 951, scale: 3 }
    const viewport = { width: 382, height: 669 }
    const docked = { screenX: 0, screenY: 584, width: 669, height: 367 }
    const scale = (screen.height - 84) / viewport.height
    const left = (screen.width - viewport.width * scale) / 2

    function focusInput (measureInWindow = jest.fn(onMeasure => onMeasure(left + 58, 84 + 435, 266, 40)), frame = docked, cursorSpacing = 0) {
      const input = Object.assign(createInput(), {
        measure: (onMeasure: (...values: number[]) => void) => onMeasure(0, 0, 266, 40, 58, 435),
        measureInWindow
      })
      const context = renderKeyboardAvoidingView(input)
      context.current.adjustPosition = true
      context.current.cursorSpacing = cursorSpacing
      mockKeyboardListeners.keyboardWillShow({ endCoordinates: frame })
      jest.runAllTimers()
      return measureInWindow
    }

    beforeEach(() => {
      mockIOS = true
      jest.useFakeTimers()
      mockDimensions.mockImplementation(name => name === 'screen' ? screen : viewport)
    })

    test.each([1, scale])('avoids a docked keyboard with window measurements at scale %f and resets on hide', measuredScale => {
      focusInput(jest.fn(onMeasure => onMeasure(left + 58 * measuredScale, 84 + 435 * measuredScale, 266 * measuredScale, 40 * measuredScale)))
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(89.19, 2)
      mockKeyboardListeners.keyboardWillHide()
      expect(mockWithTiming).toHaveBeenLastCalledWith(0)
    })

    test.each([[1.5, 89.19], [2.5, 0]])('checks horizontal centering with a residual of %f physical pixels', (residualPixels, expectedOffset) => {
      const measuredX = left + 58 + residualPixels / (2 * screen.scale)
      focusInput(jest.fn(onMeasure => onMeasure(measuredX, 84 + 435, 266, 40)))
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(expectedOffset, 2)
    })

    test('updates the total offset as the visible keyboard changes height', () => {
      let pageY = 435
      const input = Object.assign(createInput(), {
        measure: (onMeasure: (...values: number[]) => void) => onMeasure(0, 0, 266, 40, 58, pageY),
        measureInWindow: (onMeasure: (...values: number[]) => void) => onMeasure(left + 58, 84 + pageY, 266, 40)
      })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      keyboardAvoid.current.adjustPosition = true

      const frames = [[584, 89.19], [551, 114.65], [624, 58.32], [584, 89.19]]
      frames.forEach(([screenY, expectedOffset], index) => {
        mockKeyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY, width: screen.width, height: screen.height - screenY } })
        jest.runAllTimers()
        const offset = mockWithTiming.mock.calls[index][0]
        expect(offset).toBeCloseTo(expectedOffset, 2)
        // 下一次原生测量读到的是上一次位移生效后的输入框位置。
        pageY = 435 - offset
      })
      expect(mockWithTiming).toHaveBeenCalledTimes(frames.length)
    })

    test.each([12, 400])('applies cursor-spacing %i and caps it in page coordinates', spacing => {
      focusInput(undefined, docked, spacing)
      const overlap = 475 - (docked.screenY - 84) / scale
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(Math.min(overlap + spacing, docked.height / scale))
    })

    test('keeps the screen boundary for a full-width page, a floating keyboard or a different host geometry', () => {
      mockDimensions.mockImplementationOnce(() => screen).mockImplementationOnce(() => ({ width: 669, height: 830 }))
      expect(focusInput()).not.toHaveBeenCalled()
      expect(mockWithTiming).toHaveBeenLastCalledWith(0)

      expect(focusInput(undefined, { screenX: 80, screenY: 320, width: 320, height: 250 })).not.toHaveBeenCalled()
      expect(mockWithTiming).toHaveBeenLastCalledWith(155)

      focusInput(jest.fn(onMeasure => onMeasure(58, 84 + 435, 266, 40)))
      expect(mockWithTiming).toHaveBeenLastCalledWith(0)
    })

    test.each([
      { widthScale: 1.2, heightScale: 1.2 },
      { widthScale: 1.2, heightScale: 1 },
      { widthScale: 1, heightScale: scale }
    ])('keeps the screen boundary when measured scales ($widthScale, $heightScale) conflict with the host geometry', ({ widthScale, heightScale }) => {
      focusInput(jest.fn(onMeasure => onMeasure(left + 58 * heightScale, 84 + 435 * heightScale, 266 * widthScale, 40 * heightScale)))
      expect(mockWithTiming).toHaveBeenLastCalledWith(0)
    })

    test('keeps the screen boundary in landscape', () => {
      mockDimensions.mockImplementation(name => name === 'screen' ? { width: 951, height: 669, scale: 3 } : { width: 669, height: 382 })
      expect(focusInput(undefined, { screenX: 0, screenY: 419, width: 951, height: 250 })).not.toHaveBeenCalled()
      expect(mockWithTiming).toHaveBeenLastCalledWith(56)
    })

    test('ignores a window measurement returned after the keyboard hides', () => {
      const measureInWindow = focusInput(jest.fn())
      mockKeyboardListeners.keyboardWillHide()
      measureInWindow.mock.calls[0][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming.mock.calls).toEqual([[0]])
    })

    test.each([screen, viewport])('delivers pending focus at 32 ms when the keyboard starts hiding at 10 ms (window width $width)', windowSize => {
      mockDimensions.mockImplementation(name => name === 'screen' ? screen : windowSize)
      const input = Object.assign(createInput(), { measure: jest.fn() })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      const onKeyboardShow = jest.fn(() => keyboardAvoid.current.keyboardHeight)
      keyboardAvoid.current.adjustPosition = true
      keyboardAvoid.current.onKeyboardShow = onKeyboardShow

      mockKeyboardListeners.keyboardWillShow({ endCoordinates: docked })
      jest.advanceTimersByTime(10)
      mockKeyboardListeners.keyboardWillHide()
      jest.advanceTimersByTime(21)
      expect(onKeyboardShow).not.toHaveBeenCalled()
      jest.advanceTimersByTime(1)
      expect(onKeyboardShow).toHaveBeenCalledTimes(1)
      expect(onKeyboardShow).toHaveReturnedWith(docked.height)

      jest.runAllTimers()
      expect(input.measure).not.toHaveBeenCalled()
      expect(mockWithTiming).not.toHaveBeenCalled()
    })

    test('ignores a late measure on a full-width iPhone before the next show timer runs', () => {
      mockDimensions.mockReturnValue(screen)
      const input = Object.assign(createInput(), { measure: jest.fn(), measureInWindow: jest.fn() })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      keyboardAvoid.current.adjustPosition = true

      mockKeyboardListeners.keyboardWillShow({ endCoordinates: docked })
      jest.runAllTimers()
      mockKeyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY: 551, width: 669, height: 400 } })
      input.measure.mock.calls[0][0](0, 0, 266, 40, 58, 600)
      expect(mockWithTiming).not.toHaveBeenCalled()

      jest.runAllTimers()
      input.measure.mock.calls[1][0](0, 0, 266, 40, 58, 600)
      expect(mockWithTiming.mock.calls).toEqual([[89]])
      expect(input.measureInWindow).not.toHaveBeenCalled()
    })

    test('discards the previous window measurement as soon as a new keyboard frame arrives', () => {
      const measureInWindow = focusInput(jest.fn())
      mockKeyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY: 551, width: 669, height: 400 } })
      measureInWindow.mock.calls[0][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming).not.toHaveBeenCalled()

      jest.runAllTimers()
      measureInWindow.mock.calls[1][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(475 - (551 - 84) / scale)
    })
  })

  test('blurs the focused input when Android keyboard is dismissed', () => {
    const input = createInput()
    renderKeyboardAvoidingView(input)

    mockKeyboardListeners.keyboardDidShow(keyboardShowEvent)
    mockKeyboardListeners.keyboardDidHide()

    expect(input.blur).toHaveBeenCalledTimes(1)
  })

  test('does not blur the new input during the input switch guard period', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1050)
    const oldInput = createInput()
    const keyboardAvoid = renderKeyboardAvoidingView(oldInput)
    mockKeyboardListeners.keyboardDidShow(keyboardShowEvent)

    const newInput = createInput()
    keyboardAvoid.current = {
      cursorSpacing: 0,
      ref: { current: newInput },
      adjustPosition: false,
      preventBlurUntil: 1100
    }
    mockKeyboardListeners.keyboardDidHide()

    expect(newInput.blur).not.toHaveBeenCalled()
  })

  test('blurs the new input after the guard period without another keyboard show event', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1100)
    const oldInput = createInput()
    const keyboardAvoid = renderKeyboardAvoidingView(oldInput)
    mockKeyboardListeners.keyboardDidShow(keyboardShowEvent)

    const newInput = createInput()
    keyboardAvoid.current = {
      cursorSpacing: 0,
      ref: { current: newInput },
      adjustPosition: false,
      preventBlurUntil: 1100
    }
    mockKeyboardListeners.keyboardDidHide()

    expect(newInput.blur).toHaveBeenCalledTimes(1)
  })
})
