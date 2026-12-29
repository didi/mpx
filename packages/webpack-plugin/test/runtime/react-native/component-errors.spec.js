import { runInNewContext } from 'vm'
import { createElement } from 'react'
import { act, create } from 'react-test-renderer'
import { buildPagesMap, buildComponentsMap } from '../../../lib/react/script-helper'
import { getComponent, getAsyncSuspense } from '../../../lib/runtime/optionProcessorReact'

jest.mock('react-native', () => ({ StyleSheet: { create: styles => styles } }))
jest.mock('@mpxjs/webpack-plugin/lib/runtime/components/react/dist/mpx-async-suspense',
  () => require('../../../lib/runtime/components/react/mpx-async-suspense'), { virtual: true })

const options = {
  loaderContext: {
    context: '/src/components',
    resourcePath: '/src/components/list.mpx',
    getMpx: () => ({ projectRoot: '/src', getModuleId: resource => resource })
  },
  rnConfig: { supportSubpackage: true },
  jsonConfig: {}
}

async function renderAsync (code, load) {
  // 用可控的加载结果替代 webpack 动态导入。
  const Wrapped = runInNewContext(code.replace('import(', 'load('), {
    load,
    getAsyncSuspense: props => getAsyncSuspense(Object.assign(props, {
      getLoading: () => () => null,
      getFallback: () => () => null
    }))
  })
  let tree
  await act(async () => { tree = create(createElement(Wrapped)) })
  act(() => tree.unmount())
}

afterEach(() => {
  delete global.__mpx.config.rnConfig
  delete global.__mpxAppCbs
  jest.restoreAllMocks()
})

test('reports the page route and the original invalid export', async () => {
  const report = jest.spyOn(global.__mpx.config, 'errorHandler')
  const onLazyLoadPageError = jest.fn()
  global.__mpx.config.rnConfig = { onLazyLoadPageError }
  const route = 'order/pages/detail'
  const localPagesMap = { [route]: { resource: '/src/detail.mpx?isPage', async: 'order' } }
  const { pagesMap } = buildPagesMap(Object.assign({ localPagesMap }, options))
  await renderAsync(pagesMap[route], async () => ({ __esModule: true, default: {} }))
  const [event] = onLazyLoadPageError.mock.calls[0]
  expect(event).toStrictEqual({ type: 'subpackage', subpackage: ['order'], errMsg: expect.any(String) })
  expect(report.mock.calls[0][0]).toMatch(/^getComponent: page \[order\/pages\/detail\]: TypeError/)
  expect(event.errMsg).toMatch(/^loadSubpackage: fail\. Failed to load page \[order\/pages\/detail\].*TypeError.*getComponent.*Object/)
  expect(event.errMsg).not.toMatch(/host|\.mpx/)
})

test.each(['invalid export', 'timeout'])('reports the host and target for async components on %s', async failure => {
  const report = jest.spyOn(global.__mpx.config, 'errorHandler')
  const onLazyLoadError = jest.fn()
  global.__mpxAppCbs = { lazyLoad: [onLazyLoadError] }
  const components = buildComponentsMap(Object.assign({}, options, {
    jsonConfig: { componentPlaceholder: { card: 'placeholder' } },
    localComponentsMap: {
      card: { resource: '/src/card.mpx', async: 'order' },
      placeholder: { resource: '/src/placeholder.mpx' }
    }
  }))
  await renderAsync(components.card, async () => {
    if (failure === 'invalid export') return {}
    throw Object.assign(new Error('request timed out'), { name: 'ChunkLoadError', type: 'timeout' })
  })
  const [event] = onLazyLoadError.mock.calls[0]
  expect(event).toStrictEqual({ type: 'subpackage', subpackage: ['order'], errMsg: expect.any(String) })
  expect(event.errMsg).not.toContain('card.mpx')
  expect(event.errMsg).toContain('component [card] in host [components/list.mpx]')
  if (failure === 'invalid export') {
    expect(event.errMsg).toMatch(/^loadSubpackage: fail\. Failed to load component .*TypeError.*Object/)
    expect(report.mock.calls[0][0]).toMatch(/^getComponent: component \[card\] in host \[components\/list\.mpx\]/)
  } else {
    expect(event.errMsg).toMatch(/^loadSubpackage: timeout\. Failed to load component .*ChunkLoadError.*request timed out/)
  }
})

test('includes the host only for synchronous components', () => {
  const report = jest.spyOn(global.__mpx.config, 'errorHandler')
  const localComponentsMap = { card: { resource: '/src/card.mpx' } }
  const localPagesMap = { home: { resource: '/src/home.mpx?isPage' } }
  const { card } = buildComponentsMap(Object.assign({ localComponentsMap }, options))
  const { pagesMap } = buildPagesMap(Object.assign({ localPagesMap }, options))
  const context = { getComponent, require: () => ({}) }
  runInNewContext(`(${card})()`, context)
  runInNewContext(`(${pagesMap.home})()`, context)
  expect(report.mock.calls[0][0]).toMatch(/^getComponent: component \[card\] in host \[components\/list\.mpx\]/)
  expect(report.mock.calls[1][0]).toMatch(/^getComponent: page \[home\]: TypeError/)
})

test('identifies an empty string export without rejecting a native view name', () => {
  const report = jest.spyOn(global.__mpx.config, 'errorHandler')
  const options = { displayName: 'native-view' }
  expect(getComponent('RCTView', options)).toBe('RCTView')
  expect(getComponent('', options)).toBeNull()
  expect(report.mock.calls[0][0]).toMatch(/getComponent.*component \[native-view\].*empty string/)
})
