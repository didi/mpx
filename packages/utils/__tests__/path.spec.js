// Mpx normally supplies this compile-time constant for the selected platform.
const previousMode = global.__mpx_mode__
global.__mpx_mode__ = 'web'
const { getByPath, doGetByPath, setByPath, mergeData } = require('../src')
const { getByPath: directGetByPath } = require('../src/path')
global.__mpx_mode__ = previousMode

describe('public path lookup through falsy values', () => {
  test.each([0, false, ''])('uses the default for a missing property after %p', (value) => {
    expect(getByPath({ value }, 'value.missing', 'fallback')).toBe('fallback')
  })

  test.each([0, false, ''])('uses the default for an array path after %p', (value) => {
    expect(getByPath({ value }, ['value', 'missing'], 'fallback')).toBe('fallback')
  })

  test.each([0, false, ''])('preserves the missing-path tip after %p', (value) => {
    expect(getByPath({ value }, 'value.missing', 'fallback', '__NOTFOUND__')).toBe('__NOTFOUND__')
  })

  test('reads the length of an empty string', () => {
    expect(getByPath({ text: '' }, 'text.length', 'fallback')).toBe(0)
  })

  test('reads inherited properties of a false boolean', () => {
    expect(getByPath({ flag: false }, 'flag.valueOf')).toBe(Boolean.prototype.valueOf)
  })

  test('adds to a zero-valued computed array index', () => {
    const data = { items: ['first', 'next', 'last'], index: 0 }
    expect(getByPath(data, 'items[index+1]')).toBe('next')
  })

  test('adds to a zero literal in a computed array index', () => {
    expect(getByPath({ items: ['first', 'next'] }, 'items[0+1]')).toBe('next')
  })

  test('concatenates after an empty quoted computed key', () => {
    const data = { values: { label: 'value' }, suffix: 'label' }
    expect(getByPath(data, 'values[""+suffix]')).toBe('value')
  })

  test.each([0, false, '', NaN])('keeps a direct falsy leaf %p', (value) => {
    expect(getByPath({ value }, 'value', 'fallback')).toBe(value)
  })

  test.each([
    [null, null],
    [undefined, 'fallback']
  ])('keeps the existing nullish short circuit for %p', (value, expected) => {
    expect(getByPath({ value }, 'value.missing', 'fallback')).toBe(expected)
  })

  test('keeps ordinary missing-key defaults', () => {
    expect(getByPath({ child: {} }, 'child.missing.value', 'fallback')).toBe('fallback')
  })

  test('returns the original data for an empty path', () => {
    const data = { value: 0 }
    expect(getByPath(data, '')).toBe(data)
  })

  test('keeps explicit transfer stop after a falsy result', () => {
    const data = { value: 0 }
    const transfer = jest.fn((current, key, meta) => {
      meta.stop = true
      return current[key]
    })
    expect(doGetByPath(data, 'value.missing', transfer)).toBe(0)
    expect(transfer).toHaveBeenCalledTimes(1)
  })

  test('keeps ordinary nested object and array lookup', () => {
    const data = { child: { value: 'nested' }, items: ['first', 'next'] }
    expect(getByPath(data, 'child.value')).toBe('nested')
    expect(getByPath(data, ['items', 1])).toBe('next')
  })

  test('keeps addition to nonzero computed indices', () => {
    const data = { items: ['first', 'next', 'last'], index: 1 }
    expect(getByPath(data, 'items[index+1]')).toBe('last')
  })

  test('uses the actual public package re-export', () => {
    expect(getByPath).toBe(directGetByPath)
  })

  test('keeps an empty missing-path tip before string length', () => {
    expect(getByPath({ child: {} }, 'child.missing.length', 'fallback', '')).toBe('')
  })

  test('keeps an empty missing-path tip in an array path', () => {
    expect(getByPath({ child: {} }, ['child', 'missing', 'length'], 'fallback', '')).toBe('')
  })

  test('keeps a zero missing-path tip before a number property', () => {
    expect(getByPath({ child: {} }, 'child.missing.toString', 'fallback', 0)).toBe(0)
  })

  test('keeps a false missing-path tip before a boolean property', () => {
    expect(getByPath({ child: {} }, 'child.missing.valueOf', 'fallback', false)).toBe(false)
  })

  test.each([0, false, ''])('returns the missing-path tip after a nested falsy value %p', (value) => {
    expect(getByPath({ child: { value } }, 'child.value.missing.length', 'fallback', '')).toBe('')
  })

  test('returns a string missing-path tip before its length property', () => {
    expect(getByPath({ child: {} }, 'child.missing.length', 'fallback', '__NOTFOUND__')).toBe('__NOTFOUND__')
  })

  test('returns a string missing-path tip before its length in an array path', () => {
    expect(getByPath({ child: {} }, ['child', 'missing', 'length'], 'fallback', '__NOTFOUND__')).toBe('__NOTFOUND__')
  })
})

describe('setter compatibility and shared computed traversal', () => {
  let previousHostDescriptor
  let warn

  beforeAll(() => {
    previousHostDescriptor = Object.getOwnPropertyDescriptor(global, 'mpxGlobal')
    // Use the same real host-global module supplied by Mpx's ProvidePlugin.
    global.mpxGlobal = require('../../webpack-plugin/lib/runtime/mpxGlobal')
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  beforeEach(() => {
    warn.mockClear()
  })

  afterAll(() => {
    warn.mockRestore()
    if (previousHostDescriptor) {
      Object.defineProperty(global, 'mpxGlobal', previousHostDescriptor)
    } else {
      delete global.mpxGlobal
    }
  })

  test.each([0, false, '', NaN])('keeps a falsy setter root as a no-op for %p', (value) => {
    expect(setByPath(value, 'b', 1)).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[Mpx utils warn]: Can not find "global.__mpx", "setByPath" may encounter some potential problems!')
  })

  test.each([0, false, '', NaN])('keeps a falsy matching parent in mergeData for %p', (value) => {
    const target = { a: value }
    expect(mergeData(target, { 'a.b': 1 })).toBe(target)
    expect(target.a).toBe(value)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test('keeps an ordinary nested object setter', () => {
    const target = { child: {} }
    setByPath(target, 'child.b', 1)
    expect(target).toEqual({ child: { b: 1 } })
  })

  test('keeps an ordinary nested object merge', () => {
    const target = { a: {} }
    expect(mergeData(target, { 'a.b': 1 })).toBe(target)
    expect(target).toEqual({ a: { b: 1 } })
  })

  test('keeps the setter zero-literal computed-path short circuit', () => {
    const target = { items: ['first', 'next'] }
    setByPath(target, 'items[0+1]', 'changed')
    expect(target).toEqual({ items: ['changed', 'next'] })
  })

  test('keeps the setter empty-string computed-path short circuit', () => {
    const target = { values: { '': 'empty', label: 'named' }, suffix: 'label' }
    setByPath(target, 'values[""+suffix]', 'changed')
    expect(target).toEqual({ values: { '': 'changed', label: 'named' }, suffix: 'label' })
  })

  test('keeps the setter short circuit in a computed addition right-hand path', () => {
    const target = { items: ['first', 'second', 'third'] }
    setByPath(target, 'items[1+0+1]', 'changed')
    expect(target).toEqual({ items: ['first', 'changed', 'third'] })
  })

  test('continues getter addition through a zero-valued right-hand path', () => {
    const target = { items: ['first', 'second', 'third'] }
    expect(getByPath(target, 'items[1+0+1]')).toBe('third')
  })

  test('continues an ordinary doGetByPath read through an empty string', () => {
    expect(doGetByPath({ text: '' }, 'text.length')).toBe(0)
  })
})
