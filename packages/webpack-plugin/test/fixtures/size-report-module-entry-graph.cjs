const fs = require('fs')
const path = require('path')
const net = require('net')

const projectRoot = path.resolve(__dirname, '../../../..')
const webpack = require(path.join(projectRoot, 'node_modules/webpack'))
const MpxWebpackPlugin = require(path.join(projectRoot, 'packages/webpack-plugin'))
const SizeReportPlugin = require(path.join(projectRoot, 'packages/size-report'))
const options = JSON.parse(fs.readFileSync(0, 'utf8'))
const fixture = path.resolve(options.fixture)
const fixturePrefix = path.resolve(__dirname, '..', '.module-entry-graph-')
if (!fixture.startsWith(fixturePrefix)) throw new Error('Fixture must stay in the test directory')

let listenerAttempts = 0
net.Server.prototype.listen = function () {
  listenerAttempts++
  throw new Error('The size report test must not start a server')
}

async function main () {
  const source = path.join(fixture, 'src')
  fs.mkdirSync(path.join(source, 'components'), { recursive: true })
  fs.writeFileSync(path.join(source, 'app.mpx'), '<script>const tools = require("./components/tools"); App({onLaunch(){return tools.value}})</script>\n<json>{"pages":[]}</json>\n')
  const target = path.join(source, 'components/tools.js')
  fs.writeFileSync(target, 'module.exports = {value: 41}\n')
  let report
  const sizeReport = new SizeReportPlugin({
    server: { enable: false, autoOpenBrowser: false },
    needEntryPathRules: { include: ['src/components/tools.js'] },
    callback (value) { report = value }
  })
  const mpxOptions = { mode: 'wx', srcMode: 'wx' }
  if (options.optimizeSize !== undefined) mpxOptions.optimizeSize = options.optimizeSize
  const optimization = { concatenateModules: false, minimize: false }
  if (options.moduleIds) optimization.moduleIds = options.moduleIds
  const compiler = webpack({
    mode: options.mode,
    context: fixture,
    entry: { app: './src/app.mpx' },
    output: { path: path.join(fixture, 'output'), filename: '[name].js' },
    devtool: false,
    optimization,
    module: {
      rules: [
        { test: /\.mpx$/, use: MpxWebpackPlugin.loader() },
        { test: /\.json$/, resourceQuery: /asScript/, type: 'javascript/auto' }
      ]
    },
    resolve: { modules: [path.join(projectRoot, 'node_modules')], extensions: ['.mpx', '.js', '.json'] },
    resolveLoader: { modules: [path.join(projectRoot, 'node_modules')], symlinks: false },
    infrastructureLogging: { level: 'error' },
    plugins: [new MpxWebpackPlugin(mpxOptions), sizeReport]
  })
  try {
    const stats = await new Promise((resolve, reject) => {
      compiler.run((error, value) => error ? reject(error) : resolve(value))
    })
    const compilation = stats.compilation
    const targetModule = Array.from(compilation.modules).find(module => module.resource && path.resolve(module.resource.split('?')[0]) === target)
    const targetId = targetModule && compilation.chunkGraph.getModuleId(targetModule)
    process.stdout.write(JSON.stringify({
      errors: compilation.errors.map(error => error.message),
      targetId,
      targetIdType: typeof targetId,
      effectiveModuleIds: compiler.options.optimization.moduleIds,
      realMpxCompilation: Boolean(compilation.__mpx__),
      serverEnabled: sizeReport.options.server.enable,
      listenerAttempts,
      report
    }))
    if (compilation.errors.length) process.exitCode = 1
  } finally {
    await new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve()))
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
