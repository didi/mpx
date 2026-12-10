global.__mpx_mode__ = 'wx'

const transferOptions = require('../../src/core/transferOptions').default

afterEach(() => {
  delete global._id
  delete global._i
  delete global.currentModuleId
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

it('reports a version mismatch for legacy compiler output', () => {
  global.currentModuleId = 'legacy-component'

  expect(() => transferOptions({}, 'component')).toThrow(
    'Align the versions of @mpxjs/webpack-plugin and @mpxjs/core and rebuild.'
  )
})

it('preserves registration without compiler globals', () => {
  const localMethod = jest.fn()

  const result = transferOptions({ methods: { localMethod } }, 'component')

  expect(result.currentInject).toEqual({ id: undefined })
  expect(result.rawOptions.methods.localMethod).toBe(localMethod)
})

it('uses current compiler output when a legacy module ID is also present', () => {
  global.currentModuleId = 'legacy-component'
  global._id = 'current-component'
  global._i = { id: global._id }

  expect(transferOptions({}, 'component').currentInject).toBe(global._i)
})
