/** @jest-environment node */

const fs = require('fs')
const os = require('os')
const path = require('path')
const webpack = require('webpack')
const MpxWebpackPlugin = require('../../../lib')

const pluginRoot = path.resolve(__dirname, '../../..')

async function compile (root, options, rebuild) {
  const output = path.join(root, 'dist')
  const pluginPackage = path.join(root, 'node_modules/@mpxjs/webpack-plugin')
  fs.mkdirSync(path.dirname(pluginPackage), { recursive: true })
  if (!fs.existsSync(pluginPackage)) fs.symlinkSync(pluginRoot, pluginPackage, 'junction')
  const aliases = {
    '@mpxjs/webpack-plugin': pluginRoot,
    '@mpxjs/template-engine': path.dirname(require.resolve('@mpxjs/template-engine/package.json')),
    '@mpxjs/core': path.dirname(require.resolve('@mpxjs/core/package.json'))
  }
  const compiler = webpack({
    mode: 'production',
    context: root,
    entry: { app: './app.mpx' },
    output: { path: output },
    cache: rebuild ? { type: 'memory' } : false,
    optimization: { minimize: false },
    resolve: { alias: aliases, extensions: ['.mpx', '.js', '.json'] },
    // Keep the installed loader name so Mpx inserts its template compiler in the loader chain.
    resolveLoader: { alias: { '@mpxjs/webpack-plugin': pluginPackage }, symlinks: false },
    module: {
      rules: [
        { test: /\.mpx$/, use: MpxWebpackPlugin.loader() },
        { test: /\.json$/, resourceQuery: /asScript/, type: 'javascript/auto' },
        { test: /\.wxml$/, use: MpxWebpackPlugin.wxmlLoader() }
      ]
    },
    plugins: [new MpxWebpackPlugin({ mode: 'wx', srcMode: 'wx', optimizeSize: true, projectRoot: root, ...options })]
  })
  const run = () => new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      if (error) return reject(error)
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })))
      resolve()
    })
  })
  const read = file => fs.readFileSync(path.join(output, file), 'utf8')
  try {
    await run()
    if (rebuild) {
      rebuild(read)
      compiler.inputFileSystem.purge()
      await run()
    }
    return read
  } finally {
    await new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve()))
  }
}

describe('wx component names', () => {
  let root

  function writeMpx (file, template, ctor, json = {}) {
    fs.writeFileSync(path.join(root, file), `
      <template>${template}</template>
      <script>${ctor}({})</script>
      <script name="json">module.exports = ${JSON.stringify(json)}</script>
    `)
  }

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-component-names-'))
    writeMpx('app.mpx', '', 'App', { pages: ['./index'] })
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it('reserves the native ad tag and an existing one-letter component name', async () => {
    const usingComponents = {}
    for (let index = 1; index <= 40; index++) {
      usingComponents[`local-card-${index}`] = './ordinary-card'
    }
    usingComponents.a = './short-name'
    writeMpx('index.mpx', '<view><ad unit-id="adunit-demo"/><a/><local-card-40/></view>', 'Page', { usingComponents })
    writeMpx('short-name.mpx', '<view>short name</view>', 'Component')
    writeMpx('ordinary-card.mpx', '<view>ordinary card</view>', 'Component')

    const read = await compile(root)
    const page = JSON.parse(read('index.json'))
    const template = read('index.wxml')
    expect(page.usingComponents.ad).toBeUndefined()
    expect(read(`${page.usingComponents.a}.wxml`)).toContain('short name')
    expect(template).toContain('<ad unit-id="adunit-demo"/>')
    expect(template).toContain('<a/>')
    expect(template).not.toContain('<local-card-40')
  }, 15000)

  it('preserves app registrations while shortening page-local names only with optimizeSize', async () => {
    writeMpx('app.mpx', '', 'App', { pages: ['./index'], usingComponents: { a: './global-card', 'global-card': './global-card' } })
    writeMpx('index.mpx', '<view><a/><global-card/><local-card/></view>', 'Page', { usingComponents: { 'local-card': './local-card' } })
    writeMpx('global-card.mpx', '<view>global card</view>', 'Component')
    writeMpx('local-card.mpx', '<view>local card</view>', 'Component')

    const readDefault = await compile(root, { optimizeSize: false })
    const defaultApp = JSON.parse(readDefault('app.json'))
    const defaultPage = JSON.parse(readDefault('index.json'))
    expect(readDefault('index.wxml')).toContain('<a/><global-card/><local-card/>')

    const read = await compile(root)
    expect(JSON.parse(read('app.json')).usingComponents).toEqual(defaultApp.usingComponents)
    expect(JSON.parse(read('index.json')).usingComponents).toEqual({ b: defaultPage.usingComponents['local-card'] })
    expect(read('index.wxml')).toContain('<a/><global-card/><b/>')
  }, 15000)

  it('uses the same generic fallback in local and global dynamic branches', async () => {
    writeMpx('app.mpx', '', 'App', { pages: ['./index'], usingComponents: { 'global-card': './global-card' } })
    writeMpx('index.mpx', '<view><component is="{{kind}}" range="local-card,global-card"><generic-card generic:item="long-fallback"/></component></view>', 'Page', {
      usingComponents: { 'long-fallback': './long-fallback', 'local-card': './local-card', 'generic-card': './generic-card', a: './other-card' }
    })
    writeMpx('local-card.mpx', '<view><slot/></view>', 'Component')
    writeMpx('global-card.mpx', '<view><slot/></view>', 'Component')
    writeMpx('generic-card.mpx', '<view><item/></view>', 'Component', { componentGenerics: { item: true } })
    writeMpx('long-fallback.mpx', '<view>intended fallback</view>', 'Component')
    writeMpx('other-card.mpx', '<view>different fallback</view>', 'Component')

    const read = await compile(root)
    const template = read('index.wxml')
    const { usingComponents } = JSON.parse(read('index.json'))
    expect(template).toContain('<global-card wx:if=')
    expect(template).toContain('local-card')
    expect(template).not.toContain('<local-card')
    const fallbacks = [...template.matchAll(/generic:item="([^"]+)"/g)].map(match => match[1])
    expect(fallbacks).toHaveLength(2)
    expect(new Set(fallbacks).size).toBe(1)
    expect(fallbacks[0]).not.toBe('long-fallback')
    const fallbackPath = usingComponents[fallbacks[0]]
    expect(fallbackPath).toMatch(/^\/?components\/long-fallback[^/]+\/index$/)
    expect(read(`${fallbackPath}.wxml`)).toContain('intended fallback')
  }, 15000)

  it('reallocates cached local aliases when a global name claims the same slot', async () => {
    writeMpx('index.mpx', '<local-card/>', 'Page', { usingComponents: { 'local-card': './local-card' } })
    writeMpx('local-card.mpx', '<view>local card</view>', 'Component')
    writeMpx('global-card.mpx', '<view>global card</view>', 'Component')

    const read = await compile(root, {}, (readFirst) => {
      expect(Object.keys(JSON.parse(readFirst('index.json')).usingComponents)).toEqual(['a'])
      expect(readFirst('index.wxml')).toContain('<a/>')
      writeMpx('app.mpx', '', 'App', { pages: ['./index'], usingComponents: { a: './global-card' } })
    })
    const { usingComponents } = JSON.parse(read('index.json'))
    expect(Object.keys(usingComponents)).toEqual(['b'])
    expect(read('index.wxml')).toContain('<b/>')
    expect(read(`${usingComponents.b}.wxml`)).toContain('local card')
    expect(JSON.parse(read('app.json')).usingComponents.a).toBeDefined()
  }, 15000)

  it('joins runtime template and JSON metadata using the original component name', async () => {
    writeMpx('index.mpx', '<dynamic-card/>', 'Page', { usingComponents: { 'dynamic-card': './dynamic' } })
    writeMpx('dynamic.mpx', '<inner-card value="inner"/>', 'Component', { usingComponents: { 'inner-card': './inner' } })
    writeMpx('inner.mpx', '<view/>', 'Component')

    const read = await compile(root, { dynamicRuntime: true, dynamicComponentRules: { include: /dynamic\.mpx$/ } })
    const entry = JSON.parse(read('index.json')).usingComponents.a
    const { usingComponents } = JSON.parse(read(`${entry}.json`))
    const name = Object.keys(usingComponents).find(name => /^m[0-9a-f]{8}$/.test(name))
    expect(name).toBeDefined()
    const runtimeTemplate = read('mpx-custom-element-main.wxml')
    expect(runtimeTemplate).toContain(`<${name} value=`)
    expect(runtimeTemplate).not.toContain('<undefined')
  }, 15000)

  it('keeps an async component and its configured placeholder in different name slots', async () => {
    writeMpx('app.mpx', '', 'App', { pages: ['./index'], subPackages: [{ root: 'feature', pages: ['./index'] }] })
    fs.mkdirSync(path.join(root, 'feature'))
    writeMpx('feature/index.mpx', '<view/>', 'Page')
    writeMpx('index.mpx', '<async-card/>', 'Page', { usingComponents: { 'async-card': './target' } })
    writeMpx('target.mpx', '<view>target</view>', 'Component')
    writeMpx('fallback.mpx', '<view>fallback</view>', 'Component')

    const read = await compile(root, {
      asyncSubpackageRules: [{ include: /target\.mpx$/, root: 'feature', placeholder: { name: 'a', resource: './fallback' } }]
    })
    const { usingComponents, componentPlaceholder } = JSON.parse(read('index.json'))
    expect(componentPlaceholder).toEqual({ b: 'a' })
    expect(read(`${usingComponents.a}.wxml`)).toContain('fallback')
    expect(read(`${usingComponents.b}.wxml`)).toContain('target')
    expect(read('index.wxml')).toContain('<b/>')
  }, 15000)

  it('allocates local aliases around declared generic names', async () => {
    writeMpx('index.mpx', '<host-card generic:a="default-card"/>', 'Page', {
      usingComponents: { 'host-card': './host', 'default-card': './child' }
    })
    writeMpx('host.mpx', '<view><local-card/><a/></view>', 'Component', {
      usingComponents: { 'local-card': './child' },
      componentGenerics: { a: true }
    })
    writeMpx('child.mpx', '<view/>', 'Component')

    const read = await compile(root)
    const host = JSON.parse(read('index.json')).usingComponents.a
    const { usingComponents, componentGenerics } = JSON.parse(read(`${host}.json`))
    expect(componentGenerics).toEqual({ a: true })
    expect(Object.keys(usingComponents)).toEqual(['b'])
    expect(read(`${host}.wxml`)).toContain('<b/><a/>')
  }, 15000)
})
