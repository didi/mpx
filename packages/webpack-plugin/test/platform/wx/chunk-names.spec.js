/** @jest-environment node */

const fs = require('fs')
const os = require('os')
const path = require('path')
const webpack = require('webpack')
const MpxWebpackPlugin = require('../../../lib')

const pluginRoot = path.resolve(__dirname, '../../..')

function run (compiler) {
  return new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      if (error) return reject(error)
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })))
      resolve(stats.compilation)
    })
  })
}

it('chooses shared chunk names for the current entries on each build', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-chunk-names-'))
  const output = path.join(root, 'dist')
  const alias = { '@mpxjs/webpack-plugin': pluginRoot }
  const compiler = webpack({
    mode: 'production',
    context: root,
    entry: { app: './app.mpx' },
    output: { path: output },
    devtool: false,
    cache: false,
    optimization: {
      minimize: false,
      splitChunks: { minSize: 0, cacheGroups: { default: false, defaultVendors: false } }
    },
    resolve: { alias, extensions: ['.mpx', '.js', '.json'] },
    resolveLoader: { alias },
    module: {
      rules: [
        { test: /\.mpx$/, use: MpxWebpackPlugin.loader() },
        { test: /\.json$/, resourceQuery: /asScript/, type: 'javascript/auto' },
        { test: /\.wxml$/, use: MpxWebpackPlugin.wxmlLoader() }
      ]
    },
    plugins: [new MpxWebpackPlugin({ mode: 'wx', srcMode: 'wx', optimizeSize: true })]
  })
  const write = (name, source) => fs.writeFileSync(path.join(root, name), source)
  const writePages = (pages) => {
    write('app.mpx', `<script>App({})</script><script name="json">module.exports = { pages: ${JSON.stringify(pages)} }</script>`)
    compiler.inputFileSystem.purge()
  }
  const pages = ['./index', './other']
  try {
    const source = '<template><view/></template><script>const shared = require("./common"); Page({ onLoad: shared })</script>'
    for (const page of ['index', 'other', 'route']) write(page + '.mpx', source)
    write('common.js', 'module.exports = function () { return "shared-fixture" }')

    writePages(pages)
    const first = await run(compiler)
    expect(first.getAsset('b.js')).toBeDefined()
    expect(first.getAsset('bundle.js')).toBeUndefined()

    writePages([...pages, { src: './route', path: 'b' }])
    const second = await run(compiler)
    expect(second.getAsset('b.wxml')).toBeDefined()
    expect(fs.readFileSync(path.join(output, 'b.js'), 'utf8')).toContain('require("./bundle")')
    expect(fs.readFileSync(path.join(output, 'bundle.js'), 'utf8')).toContain('shared-fixture')

    writePages(pages)
    const third = await run(compiler)
    expect(third.getAsset('bundle.js')).toBeUndefined()
    expect(fs.readFileSync(path.join(output, 'b.js'), 'utf8')).toContain('shared-fixture')
  } finally {
    await new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve()))
    fs.rmSync(root, { recursive: true, force: true })
  }
}, 15000)
