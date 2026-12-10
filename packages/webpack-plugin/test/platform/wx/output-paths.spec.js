/** @jest-environment node */

const fs = require('fs')
const os = require('os')
const path = require('path')
const webpack = require('webpack')
const MpxWebpackPlugin = require('../../../lib')

const pluginRoot = path.resolve(__dirname, '../../..')

function createCompiler (root, mode, { cache = false, clean = true, optimizeSize = true } = {}) {
  const output = path.join(root, mode)
  const aliases = { '@mpxjs/webpack-plugin': pluginRoot }
  return webpack({
    mode,
    context: root,
    entry: { app: './app.mpx' },
    output: { path: output, clean },
    devtool: false,
    cache,
    optimization: { minimize: false },
    resolve: { alias: aliases, extensions: ['.mpx', '.js', '.json'] },
    resolveLoader: { alias: aliases },
    module: {
      rules: [
        { test: /\.mpx$/, use: MpxWebpackPlugin.loader() },
        { test: /\.json$/, resourceQuery: /asScript/, type: 'javascript/auto' },
        { test: /\.wxml$/, use: MpxWebpackPlugin.wxmlLoader() },
        { test: /\.wxss$/, use: MpxWebpackPlugin.wxssLoader() }
      ]
    },
    plugins: [new MpxWebpackPlugin({ mode: 'wx', srcMode: 'wx', optimizeSize })]
  })
}

function run (compiler) {
  return new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      if (error) return reject(error)
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })))
      resolve({
        compilation: stats.compilation,
        read: file => fs.readFileSync(path.join(compiler.options.output.path, file), 'utf8')
      })
    })
  })
}

function close (compiler) {
  return new Promise((resolve, reject) => {
    compiler.close(error => error ? reject(error) : resolve())
  })
}

async function compile (root, mode, options) {
  const compiler = createCompiler(root, mode, options)
  try {
    return (await run(compiler)).read
  } finally {
    await close(compiler)
  }
}

function writeAppConfig (root, { featurePage = './index' } = {}) {
  fs.writeFileSync(path.join(root, 'app.mpx'), `
    <script>App({})</script>
    <script name="json">
      module.exports = {
        pages: ['./index'],
        subPackages: [{ root: 'feature', pages: [${JSON.stringify(featurePage)}] }],
        usingComponents: { 'main-card': './main-card' },
        plugins: { demo: { provider: 'wx1234567890abcdef', version: '1.0.0', export: './plugin-api.js' } }
      }
    </script>
  `)
}

function writeApp (root, routes) {
  fs.mkdirSync(path.join(root, 'feature'))
  writeAppConfig(root, routes)
  fs.writeFileSync(path.join(root, 'plugin-api.js'), 'module.exports = { api: "explicit-plugin-api" }')
  fs.writeFileSync(path.join(root, 'feature', 'load.js'), 'module.exports = { api: "implicit-async-api" }')
  for (const file of ['main-card.mpx', 'feature/feature-card.mpx']) {
    fs.writeFileSync(path.join(root, file), '<template><view>card marker</view></template><script>Component({})</script>')
  }

  for (const [folder, marker] of [['', 'main'], ['feature', 'feature']]) {
    const script = folder
      ? 'Page({})'
      : "Page({ onLoad () { require.async('./feature/load.js?root=feature').then(function () {}) } })"
    fs.writeFileSync(path.join(root, folder, 'index.mpx'), `
      <template><wxs module="helper" src="./helper.wxs"/><view>{{helper.marker}}<include src="./fragment.wxml"/></view></template>
      <style src="./shared.wxss"/>
      <script>${script}</script>
      ${folder ? '<script name="json">module.exports = { usingComponents: { "main-card": "../main-card", "feature-card": "./feature-card" } }</script>' : ''}
    `)
    fs.writeFileSync(path.join(root, folder, 'helper.wxs'), `module.exports = { marker: "fixture-${marker}" }`)
    fs.writeFileSync(path.join(root, folder, 'shared.wxss'), `.fixture-${marker} { color: red }`)
    fs.writeFileSync(path.join(root, folder, 'fragment.wxml'), `<view>template-${marker}</view>`)
  }
}

describe('wx output paths', () => {
  let root

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-output-paths-'))
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it('compresses generated WXS, style and async paths in production', async () => {
    writeApp(root)
    const read = await compile(root, 'production')
    for (const [folder, marker] of [['', 'main'], ['feature/', 'feature']]) {
      expect(read(folder + 'index.wxml')).toContain('src="w/a.wxs"')
      expect(read(folder + 'w/a.wxs')).toContain('fixture-' + marker)
      expect(read(folder + 'index.wxml')).toContain('src="t/a.wxml"')
      expect(read(folder + 't/a.wxml')).toContain('template-' + marker)
      expect(read(folder + 'index.wxss')).toContain('@import "s/a.wxss"')
      expect(read(folder + 's/a.wxss')).toContain('.fixture-' + marker)
    }
    expect(read('index.js')).toContain('require.async("./feature/e/a")')
    expect(read('feature/e/a.js')).toContain('implicit-async-api')
    expect(read('index.js')).toContain('require("./bundle")')
    expect(read('bundle.js')).toContain('module.exports')
    expect(JSON.parse(read('feature/index.json')).usingComponents).toEqual({
      'main-card': '/c/a/i',
      'feature-card': './c/a/i'
    })
    expect(JSON.parse(read('app.json')).plugins.demo.export).toBe('plugin-api.js')
    expect(read('plugin-api.js')).toContain('explicit-plugin-api')

    const readDevelopment = await compile(root, 'development')
    expect(readDevelopment('index.wxml')).toMatch(/src="\.\/wxs\/helper[^/]+\.wxs"/)
    expect(readDevelopment('index.wxss')).toMatch(/@import "\.\/styles\/shared[^/]+\.wxss"/)
    expect(readDevelopment('index.js')).toMatch(/require\.async\("\.\/feature\/export\/load[^/]+\.js"\)/)
    expect(readDevelopment('index.js')).toContain('require("./bundle.js")')

    const readUnoptimized = await compile(root, 'production', { optimizeSize: false })
    expect(readUnoptimized('index.wxml')).toBe(readDevelopment('index.wxml'))
    expect(readUnoptimized('index.wxss')).toBe(readDevelopment('index.wxss'))
    expect(readUnoptimized('index.js')).toContain('require("./bundle.js")')
    expect(readUnoptimized('index.js')).toMatch(/require\.async\("\.\/feature\/export\/load[^/]+\.js"\)/)
  }, 15000)

  it('keeps a page path when a generated async entry would otherwise occupy it', async () => {
    writeApp(root, { featurePage: { src: './index', path: 'e/a' } })
    const read = await compile(root, 'production')
    const entry = read('index.js').match(/require\.async\("(\.\/feature\/export\/load\w+)"\)/)[1]
    expect(read(`${entry}.js`)).toContain('implicit-async-api')
    expect(read('feature/e/a.wxml')).toContain('helper.marker')
    expect(JSON.parse(read('app.json')).subPackages[0].pages).toEqual(['e/a'])
  }, 15000)

  it('moves cached component assets and references when a page claims the short path', async () => {
    writeApp(root)
    const compiler = createCompiler(root, 'production', { cache: { type: 'memory' }, clean: false })
    try {
      const shortPath = 'feature/c/a/i'
      const { read: readCold } = await run(compiler)
      expect(readCold(`${shortPath}.wxml`)).toContain('card marker')

      const cachedTemplate = fs.realpathSync(path.join(root, 'feature', 'feature-card.mpx')) + '?'
      const { compilation: { modules, builtModules } } = await run(compiler)
      expect([...modules].some(module =>
        module.resource?.startsWith(cachedTemplate) && module.resource.includes('type=template') && !builtModules.has(module)
      )).toBe(true)

      writeAppConfig(root, { featurePage: { src: './index', path: 'c/a/i' } })
      compiler.inputFileSystem.purge()
      const { read: readWarm } = await run(compiler)
      expect(JSON.parse(readWarm('app.json')).subPackages[0].pages).toEqual(['c/a/i'])
      expect(readWarm(`${shortPath}.wxml`)).toContain('helper.marker')
      const reference = JSON.parse(readWarm(`${shortPath}.json`)).usingComponents['feature-card']
      const componentPath = path.posix.resolve('/feature/c/a', reference).slice(1)
      expect(componentPath).toMatch(/^feature\/components\/feature-card\w+\/index$/)
      expect(readWarm(`${componentPath}.wxml`)).toContain('card marker')
      expect(readWarm('c/a/i.wxml')).toContain('card marker')

      writeAppConfig(root)
      compiler.inputFileSystem.purge()
      const { compilation: restored, read: readRestored } = await run(compiler)
      expect(restored.getAsset(`${componentPath}.wxml`)).toBeUndefined()
      expect(restored.getAsset('feature/index.json')).toBeDefined()
      expect(JSON.parse(readRestored('app.json')).subPackages[0].pages).toEqual(['index'])
      expect(JSON.parse(readRestored('feature/index.json')).usingComponents['feature-card']).toBe('./c/a/i')
      expect(readRestored(`${shortPath}.wxml`)).toContain('card marker')
    } finally {
      await close(compiler)
    }
  }, 30000)
})
