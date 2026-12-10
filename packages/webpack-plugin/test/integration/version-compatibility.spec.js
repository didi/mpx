const os = require('node:os')
const path = require('node:path')
const webpack = require('webpack')
const VirtualModulesPlugin = require('webpack-virtual-modules')
const MpxWebpackPlugin = require('../../lib')
const { MPX_PROCESSED_FLAG } = require('../../lib/utils/const')
const { version } = require('../../package.json')

global.setImmediate = require('node:timers').setImmediate

let fixtureIndex = 0
async function compile ({ source, coreVersion, pageScript }) {
  const root = path.join(__dirname, `.virtual-version-compatibility-${++fixtureIndex}`)
  const entry = path.join(root, 'entry.js')
  const corePath = path.join(root, 'aliased-core')
  const coreManifest = path.join(corePath, 'package.json')
  const pagePath = path.join(root, 'page.js')
  const files = { [entry]: source }
  if (coreVersion) {
    files[coreManifest] = JSON.stringify({ name: '@mpxjs/core', version: coreVersion })
    files[path.join(corePath, 'index.js')] = 'module.exports = 1'
    files[path.join(corePath, 'other.js')] = 'module.exports = 2'
  }
  if (pageScript) files[pagePath] = pageScript

  const compiler = webpack({
    mode: 'development',
    context: root,
    target: 'node',
    entry,
    output: { path: path.join(os.tmpdir(), 'mpx-version-compatibility-test') },
    resolve: { alias: { '@mpxjs/core': corePath } },
    plugins: [
      new VirtualModulesPlugin(files),
      new MpxWebpackPlugin({ mode: 'ios', srcMode: 'wx', projectRoot: root }),
      { apply (compiler) { compiler.hooks.shouldEmit.tap('NoEmit', () => false) } }
    ]
  })

  const stats = await new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      compiler.close((closeError) => error || closeError ? reject(error || closeError) : resolve(stats))
    })
  })
  return { errors: stats.compilation.errors, coreManifest, entry, pagePath }
}

describe('compiler package version compatibility', () => {
  const source = 'require("@mpxjs/core"); require("@mpxjs/core/other.js")'

  it('checks the actual aliased Core version only once per resolved package', async () => {
    const differentVersion = `${version}-test.1`
    const { errors, coreManifest, entry } = await compile({ source, coreVersion: differentVersion })

    expect(errors).toHaveLength(1)
    expect(errors[0].message).toContain(`requires @mpxjs/core@${version}`)
    expect(errors[0].message).toContain(`Webpack resolved @mpxjs/core@${differentVersion} from ${coreManifest}`)
    expect(errors[0].message).toContain(`Imported by ${entry}`)
  })

  it('allows the matching Core version', async () => {
    const { errors } = await compile({ source, coreVersion: version })

    expect(errors).toHaveLength(0)
  })

  it('reports a legacy page events assignment in an Mpx script with its issuer', async () => {
    const { errors, entry, pagePath } = await compile({
      source: `require("./page.js?mpx=${MPX_PROCESSED_FLAG}&type=script")`,
      pageScript: 'global.currentInject.pageEvents = { onShareAppMessage () {} }'
    })

    expect(errors).toHaveLength(1)
    expect(errors[0].message).toContain(`legacy global.currentInject.pageEvents assignment in ${pagePath}`)
    expect(errors[0].message).toContain(`@mpxjs/babel-plugin-inject-page-events@${version}`)
    expect(errors[0].message).toContain(`Imported by ${entry}`)
    expect(errors[0].loc.start.line).toBe(1)
  })

  it('allows standalone scripts and unrelated uses in an Mpx script', async () => {
    const { errors } = await compile({
      source: `
        global.currentInject.pageEvents = {};
        require("./page.js?mpx=${MPX_PROCESSED_FLAG}&type=script");
      `,
      pageScript: `
        const events = global.currentInject.pageEvents;
        const text = "global.currentInject.pageEvents = {}";
        function assign (global) { global.currentInject.pageEvents = events; }
        global._i.e = {};
      `
    })

    expect(errors).toHaveLength(0)
  })
})
