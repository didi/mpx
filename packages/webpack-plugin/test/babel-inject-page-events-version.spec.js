/** @jest-environment node */

const fs = require('fs')
const os = require('os')
const path = require('path')
const { transformSync } = require('@babel/core')
const injectPageEvents = require('../../babel-plugin-inject-page-events')
const { name, version } = require('../../babel-plugin-inject-page-events/package.json')

const pageWithHook = 'createPage({}); onShareAppMessage(() => null);'
const differentVersion = `${version}-different`

let projectDir

beforeEach(() => {
  projectDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-page-events-version-')))
})

afterEach(() => {
  fs.rmSync(projectDir, { recursive: true, force: true })
})

function addWebpackPlugin (directory, version) {
  const manifest = path.join(directory, 'node_modules', '@mpxjs', 'webpack-plugin', 'package.json')
  fs.mkdirSync(path.dirname(manifest), { recursive: true })
  fs.writeFileSync(manifest, JSON.stringify({ name: '@mpxjs/webpack-plugin', version }))
  return manifest
}

function transform (code, options = {}) {
  return transformSync(code, Object.assign({
    cwd: projectDir,
    babelrc: false,
    configFile: false,
    plugins: [injectPageEvents]
  }, options)).code
}

it('checks the nearest webpack plugin separately for each workspace', () => {
  const workspace = path.join(projectDir, 'packages', 'app')
  addWebpackPlugin(projectDir, version)
  const incompatibleManifest = addWebpackPlugin(workspace, differentVersion)

  expect(transform(pageWithHook, { filename: path.join(projectDir, 'src', 'page.mpx.js') }))
    .toContain('global._i.e')
  expect(() => transform(pageWithHook, { filename: path.join(workspace, 'src', 'page.mpx.js') }))
    .toThrow(`${name}@${version} 与 @mpxjs/webpack-plugin@${differentVersion}（${incompatibleManifest}）版本不一致`)
})

it('checks the webpack plugin from the Babel root for sources without a filename', () => {
  const workspace = path.join(projectDir, 'packages', 'app')
  const incompatibleManifest = addWebpackPlugin(workspace, differentVersion)

  expect(() => transform(pageWithHook, { root: workspace })).toThrow(incompatibleManifest)
})

it('leaves ordinary Babel transforms alone when no page hooks are injected', () => {
  addWebpackPlugin(projectDir, differentVersion)

  expect(transform('createPage({})')).not.toContain('global._i.e')
  expect(transform('onShareAppMessage(() => null)')).not.toContain('global._i.e')
  expect(transform(pageWithHook, { plugins: [] })).not.toContain('global._i.e')
})
