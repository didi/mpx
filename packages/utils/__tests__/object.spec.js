import { shallowEqual, deepDiff, diffAndCloneA } from '../src/object'

describe('shallowEqual', () => {
  it('compares own keys and values by strict equality', () => {
    const nested = { x: 1 }
    expect(shallowEqual({ nested }, { nested })).toBe(true)
    expect(shallowEqual({ nested }, { nested: { x: 1 } })).toBe(false)
    expect(shallowEqual({ a: undefined }, { b: undefined })).toBe(false)
    expect(shallowEqual({}, { a: undefined })).toBe(false)
    expect(shallowEqual(null, null)).toBe(true)
    expect(shallowEqual(null, undefined)).toBe(false)
  })
})

describe('deepDiff', () => {
  it.each([
    [null, undefined],
    [NaN, NaN],
    [{ color: 'red', fontSize: 16 }, { fontSize: 16, color: 'red' }],
    [{ a: undefined }, { b: undefined }],
    [
      { fontVariant: ['small-caps'], textShadowOffset: { width: 1, height: 2 } },
      { fontVariant: ['small-caps'], textShadowOffset: { width: 1, height: 2 } }
    ],
    [[{ x: 1 }], [{ x: 2 }]],
    [[1], [1, undefined]],
    [[], {}],
    [new Date(1), new Date(1)],
    [new Date(1), new Date(2)],
    [/foo/i, /foo/i],
    [/foo/i, /foo/g]
  ])('matches diffAndCloneA for %p and %p', (a, b) => {
    expect(deepDiff(a, b)).toBe(diffAndCloneA(a, b).diff)
    expect(deepDiff(b, a)).toBe(diffAndCloneA(b, a).diff)
  })

  it('skips identical references and stops at the first difference', () => {
    const read = jest.fn()
    const value = { first: 1, get last () { return read() } }
    expect(deepDiff(value, value)).toBe(false)
    expect(deepDiff(value, { first: 2, last: 0 })).toBe(true)
    expect(read).not.toHaveBeenCalled()
  })
})
