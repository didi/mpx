/** @jest-environment node */

const fs = require('fs')
const os = require('os')
const path = require('path')
const webpack = require('webpack')
const MpxWebpackPlugin = require('../../../lib')

const pluginRoot = path.resolve(__dirname, '../../..')

function compile (root, options) {
  const output = path.join(root, 'dist')
  const pluginPackage = path.join(root, 'node_modules/@mpxjs/webpack-plugin')
  fs.mkdirSync(path.dirname(pluginPackage), { recursive: true })
  fs.symlinkSync(pluginRoot, pluginPackage, 'junction')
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
    cache: false,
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
  return new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      compiler.close((closeError) => {
        if (error || closeError) return reject(error || closeError)
        if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })))
        resolve(file => fs.readFileSync(path.join(output, file), 'utf8'))
      })
    })
  })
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
