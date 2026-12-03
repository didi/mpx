const fs = require('fs')
const path = require('path')
const vm = require('vm')
const ts = require('typescript')

const componentPath = path.resolve(__dirname, '../../../lib/runtime/components/react/mpx-keyboard-avoiding-view.tsx')
const compiled = ts.transpileModule(fs.readFileSync(componentPath, 'utf8'), {
  compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2018 }
}).outputText

const keyboardListeners = {}
const mockWithTiming = jest.fn(value => value)
const getDimensions = jest.fn()
let isIOS = false

const keyboardShowEvent = {
  endCoordinates: { height: 300, screenY: 500 }
}

const createInput = () => ({
  blur: jest.fn(),
  isFocused: jest.fn(() => true)
})

function renderKeyboardAvoidingView (input, enableNativeKeyboardAvoiding) {
  const keyboardAvoid = {
    current: { cursorSpacing: 0, ref: { current: input }, adjustPosition: false }
  }
  const react = {
    createElement: () => null,
    useContext: () => keyboardAvoid,
    useRef: current => ({ current }),
    useEffect: effect => effect()
  }
  const easing = value => value
  const modules = {
    react: Object.assign({ default: react }, react),
    'react-native': {
      Platform: { OS: isIOS ? 'ios' : 'android', constants: { interfaceIdiom: 'phone' } },
      Dimensions: { get: getDimensions },
      Keyboard: {
        addListener (event, listener) {
          keyboardListeners[event] = listener
          return { remove: jest.fn() }
        }
      },
      View: 'View'
    },
    'react-native-reanimated': {
      default: { View: 'AnimatedView' },
      useSharedValue: value => ({ value }),
      useAnimatedStyle: factory => factory(),
      withTiming: value => mockWithTiming(value),
      Easing: { ease: 'ease', quad: 'quad', inOut: easing, out: easing },
      cancelAnimation: jest.fn()
    },
    './context': { KeyboardAvoidContext: {} },
    './utils': { isIOS, isAndroid: !isIOS }
  }
  const runtime = {
    exports: {},
    require: name => modules[name],
    mpxGlobal: { __mpx: { config: { rnConfig: { enableNativeKeyboardAvoiding } } } },
    setTimeout,
    clearTimeout
  }
  vm.runInNewContext(compiled, runtime, { filename: componentPath })
  runtime.exports.default({})
  return keyboardAvoid
}

describe('MpxKeyboardAvoidingView RN runtime', () => {
  beforeEach(() => {
    Object.keys(keyboardListeners).forEach(event => delete keyboardListeners[event])
    mockWithTiming.mockClear()
    getDimensions.mockReset()
    isIOS = false
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
  })

  test.each([
    ['ios', true, 400, 16, 0],
    ['ios', true, 540, 16, 12],
    ['ios', true, 600, 0, 56],
    ['ios', true, 600, 16, 72],
    ['android', true, 600, 16, 16],
    ['android', false, 600, 16, 72]
  ])('ordinary phone %s with native avoidance %s, input bottom %i and spacing %i moves by %i', (os, nativeAvoidance, bottom, spacing, expected) => {
    isIOS = os === 'ios'

    getDimensions.mockImplementation(name => ({ width: 390, height: name === 'screen' ? 844 : 780, scale: 3 }))
    const input = Object.assign(createInput(), {
      measure: onMeasure => onMeasure(0, 0, 200, 40, 24, bottom - 40),
      measureInWindow: jest.fn()
    })
    const keyboardAvoid = renderKeyboardAvoidingView(input, nativeAvoidance)
    keyboardAvoid.current.adjustPosition = true
    keyboardAvoid.current.cursorSpacing = spacing

    keyboardListeners[isIOS ? 'keyboardWillShow' : 'keyboardDidShow']({
      endCoordinates: { screenX: 0, screenY: 544, width: 390, height: 300 }
    })
    jest.runAllTimers()
    expect(input.measureInWindow).not.toHaveBeenCalled()
    expect(mockWithTiming).toHaveBeenLastCalledWith(expected)
    keyboardListeners[isIOS ? 'keyboardWillHide' : 'keyboardDidHide']()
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
        measure: onMeasure => onMeasure(0, 0, 266, 40, 58, 435),
        measureInWindow
      })
      const context = renderKeyboardAvoidingView(input)
      context.current.adjustPosition = true
      context.current.cursorSpacing = cursorSpacing
      keyboardListeners.keyboardWillShow({ endCoordinates: frame })
      jest.runAllTimers()
      return measureInWindow
    }

    beforeEach(() => {
      isIOS = true
      getDimensions.mockImplementation(name => name === 'screen' ? screen : viewport)
    })

    test.each([1, scale])('avoids a docked keyboard with window measurements at scale %f and resets on hide', measuredScale => {
      focusInput(jest.fn(onMeasure => onMeasure(left + 58 * measuredScale, 84 + 435 * measuredScale, 266 * measuredScale, 40 * measuredScale)))
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(89.19, 2)
      keyboardListeners.keyboardWillHide()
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
        measure: onMeasure => onMeasure(0, 0, 266, 40, 58, pageY),
        measureInWindow: onMeasure => onMeasure(left + 58, 84 + pageY, 266, 40)
      })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      keyboardAvoid.current.adjustPosition = true

      const frames = [[584, 89.19], [551, 114.65], [624, 58.32], [584, 89.19]]
      frames.forEach(([screenY, expectedOffset], index) => {
        keyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY, width: screen.width, height: screen.height - screenY } })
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
      getDimensions.mockImplementationOnce(() => screen).mockImplementationOnce(() => ({ width: 669, height: 830 }))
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
      getDimensions.mockImplementation(name => name === 'screen' ? { width: 951, height: 669, scale: 3 } : { width: 669, height: 382 })
      expect(focusInput(undefined, { screenX: 0, screenY: 419, width: 951, height: 250 })).not.toHaveBeenCalled()
      expect(mockWithTiming).toHaveBeenLastCalledWith(56)
    })

    test('ignores a window measurement returned after the keyboard hides', () => {
      const measureInWindow = focusInput(jest.fn())
      keyboardListeners.keyboardWillHide()
      measureInWindow.mock.calls[0][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming.mock.calls).toEqual([[0]])
    })

    test.each([screen, viewport])('delivers pending focus at 32 ms when the keyboard starts hiding at 10 ms (window width $width)', windowSize => {
      getDimensions.mockImplementation(name => name === 'screen' ? screen : windowSize)
      const input = Object.assign(createInput(), { measure: jest.fn() })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      const onKeyboardShow = jest.fn(() => keyboardAvoid.current.keyboardHeight)
      keyboardAvoid.current.adjustPosition = true
      keyboardAvoid.current.onKeyboardShow = onKeyboardShow

      keyboardListeners.keyboardWillShow({ endCoordinates: docked })
      jest.advanceTimersByTime(10)
      keyboardListeners.keyboardWillHide()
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
      getDimensions.mockReturnValue(screen)
      const input = Object.assign(createInput(), { measure: jest.fn(), measureInWindow: jest.fn() })
      const keyboardAvoid = renderKeyboardAvoidingView(input)
      keyboardAvoid.current.adjustPosition = true

      keyboardListeners.keyboardWillShow({ endCoordinates: docked })
      jest.runAllTimers()
      keyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY: 551, width: 669, height: 400 } })
      input.measure.mock.calls[0][0](0, 0, 266, 40, 58, 600)
      expect(mockWithTiming).not.toHaveBeenCalled()

      jest.runAllTimers()
      input.measure.mock.calls[1][0](0, 0, 266, 40, 58, 600)
      expect(mockWithTiming.mock.calls).toEqual([[89]])
      expect(input.measureInWindow).not.toHaveBeenCalled()
    })

    test('discards the previous window measurement as soon as a new keyboard frame arrives', () => {
      const measureInWindow = focusInput(jest.fn())
      keyboardListeners.keyboardWillShow({ endCoordinates: { screenX: 0, screenY: 551, width: 669, height: 400 } })
      measureInWindow.mock.calls[0][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming).not.toHaveBeenCalled()

      jest.runAllTimers()
      measureInWindow.mock.calls[1][0](left + 58, 84 + 435, 266, 40)
      expect(mockWithTiming.mock.calls[0][0]).toBeCloseTo(475 - (551 - 84) / scale)
    })
  })

  test('keeps the new Android input focused until its keyboard is shown', () => {
    const keyboardAvoid = renderKeyboardAvoidingView(createInput())
    keyboardListeners.keyboardDidShow(keyboardShowEvent)

    const newInput = createInput()
    keyboardAvoid.current = {
      ref: { current: newInput },
      readyToShow: true,
      onKeyboardShow: () => { keyboardAvoid.current.onKeyboardShow = undefined }
    }
    keyboardListeners.keyboardDidHide()
    expect(newInput.blur).not.toHaveBeenCalled()

    keyboardListeners.keyboardDidShow(keyboardShowEvent)
    keyboardListeners.keyboardDidHide()
    expect(newInput.blur).toHaveBeenCalledTimes(1)
  })
})
