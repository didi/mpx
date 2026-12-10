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

it('rebuilds shared chunks when pages move between the main package and a subpackage', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-chunk-names-'))
  const output = path.join(root, 'dist')
  const alias = { '@mpxjs/webpack-plugin': pluginRoot }
  const compiler = webpack({
    mode: 'production',
    context: root,
    entry: { app: './app.mpx' },
    output: { path: output, clean: true },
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
    plugins: [new MpxWebpackPlugin({ mode: 'wx', srcMode: 'wx', optimizeSize: true, writeMode: 'full' })]
  })
  const write = (name, source) => fs.writeFileSync(path.join(root, name), source)
  const writePages = (inSubpackage) => {
    const pages = ['./index']
    const options = inSubpackage
      ? { pages, subPackages: [{ root: 'feature', pages: ['./index', './other'] }] }
      : { pages: [...pages, './feature/index', './feature/other'] }
    write('app.mpx', `<script>App({})</script><script name="json">module.exports = ${JSON.stringify(options)}</script>`)
    compiler.inputFileSystem.purge()
  }
  try {
    fs.mkdirSync(path.join(root, 'feature'))
    write('index.mpx', '<template><view/></template><script>Page({})</script>')
    const source = '<template><view/></template><script>const shared = require("./common"); Page({ onLoad: shared })</script>'
    for (const page of ['feature/index', 'feature/other']) write(page + '.mpx', source)
    write('feature/common.js', 'module.exports = function () { return "shared-fixture" }')

    writePages(true)
    const first = await run(compiler)
    expect(first.getAsset('feature/bundle.js')).toBeDefined()
    expect(fs.readFileSync(path.join(output, 'feature/bundle.js'), 'utf8')).toContain('shared-fixture')

    writePages(false)
    const second = await run(compiler)
    expect(second.getAsset('feature/bundle.js')).toBeUndefined()
    expect(fs.readFileSync(path.join(output, 'bundle.js'), 'utf8')).toContain('shared-fixture')

    writePages(true)
    const third = await run(compiler)
    expect(third.getAsset('feature/bundle.js')).toBeDefined()
    expect(fs.readFileSync(path.join(output, 'feature/bundle.js'), 'utf8')).toContain('shared-fixture')
  } finally {
    await new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve()))
    fs.rmSync(root, { recursive: true, force: true })
  }
}, 15000)
