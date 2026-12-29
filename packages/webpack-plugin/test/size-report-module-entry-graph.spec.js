/** @jest-environment node */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')
const webpack = require('webpack')
const VirtualModulesPlugin = require('webpack-virtual-modules')
const MpxWebpackPlugin = require('../lib')
const SizeReportPlugin = require('@mpxjs/size-report')

const compile = promisify(webpack)

describe('size report module entry graph', () => {
  test.each([
    ['development', undefined, 'string'],
    ['development', 'natural', 'number'],
    ['production', 'named', 'string'],
    ['production', undefined, 'number']
  ])('preserves module relations in %s with moduleIds=%s', async (mode, moduleIds, idType) => {
    const root = path.join(__dirname, '.virtual-module-entry-graph')
    const app = path.join(root, 'app.mpx')
    const target = path.join(root, 'tools.js')
    const output = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-size-report-'))
    try {
      const { compilation } = await compile({
        mode,
        context: root,
        entry: { app },
        output: { path: output },
        optimization: { moduleIds },
        module: {
          rules: [
            { test: /\.mpx$/, use: MpxWebpackPlugin.loader() },
            { test: /\.json$/, resourceQuery: /asScript/, type: 'javascript/auto' }
          ]
        },
        plugins: [
          new VirtualModulesPlugin({
            [app]: '<script>App({ tools: require("./tools") })</script>\n<json>{"pages":[]}</json>',
            [target]: 'module.exports = { value: 41 }'
          }),
          new MpxWebpackPlugin({ mode: 'wx' }),
          new SizeReportPlugin({ server: { enable: false }, needEntryPathRules: { include: target } })
        ]
      })
      expect(compilation.errors.map(error => error.message)).toEqual([])
      if (mode === 'production') {
        expect(compilation.getAsset('app.js').info.minimized).toBe(true)
      }
      const targetModule = Array.from(compilation.modules).find(module => module.resource === target)
      const id = compilation.chunkGraph.getModuleId(targetModule)
      expect(typeof id).toBe(idType)
      const { moduleEntryGraph: graph } = JSON.parse(fs.readFileSync(path.join(output, 'report.json'), 'utf8'))
      expect(graph[id].target).toBe(true)
      expect(graph[id].parents.length).toBeGreaterThan(0)
      graph[id].parents.forEach(parent => {
        expect(graph[parent].children).toContain(id)
      })
    } finally {
      fs.rmSync(output, { recursive: true, force: true })
    }
  })
})
