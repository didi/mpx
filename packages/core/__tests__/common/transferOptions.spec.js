global.__mpx_mode__ = 'wx'

const transferOptions = require('../../src/core/transferOptions').default

afterEach(() => {
  delete global._id
  delete global._i
})

it('only applies compiler injection for the current module', () => {
  const injectedMethod = jest.fn()
  global._i = { id: 'component-a', m: { injectedMethod } }
  global._id = 'component-a'

  const matching = transferOptions({}, 'component')
  expect(matching.currentInject).toBe(global._i)
  expect(matching.rawOptions.methods.injectedMethod).toBe(injectedMethod)

  global._id = 'component-b'

  const different = transferOptions({}, 'component')
  expect(different.currentInject).toEqual({ id: 'component-b' })
  expect(different.rawOptions).not.toHaveProperty('methods.injectedMethod')
})
