/** @jest-environment node */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const cases = [
  ['development default named IDs', { mode: 'development' }, 'string'],
  ['development natural IDs', { mode: 'development', moduleIds: 'natural' }, 'number'],
  ['production named IDs', { mode: 'production', moduleIds: 'named', optimizeSize: false }, 'string'],
  ['production default numeric IDs', { mode: 'production' }, 'number']
]

function removeFixture (fixture, prefix) {
  if (!path.resolve(fixture).startsWith(prefix)) throw new Error('Refusing to remove a directory outside the test fixture')
  fs.rmSync(fixture, { recursive: true, force: true })
}

describe('size report module entry graph', () => {
  test.each(cases)('preserves configured module relations with %s', (name, options, idType) => {
    const prefix = path.resolve(__dirname, '.module-entry-graph-')
    const fixture = fs.mkdtempSync(prefix)
    try {
      // A real Node compiler process keeps the plugins independent of the RN
      // mocks used by this Jest project. No emitted application is executed.
      const result = spawnSync(process.execPath, [path.join(__dirname, 'fixtures/size-report-module-entry-graph.cjs')], {
        input: JSON.stringify(Object.assign({ fixture }, options)),
        encoding: 'utf8',
        timeout: 45000
      })
      expect(result.error).toBeUndefined()
      const actual = JSON.parse(result.stdout)
      if (process.env.MPX_GRAPH_REPORT_DIR) {
        fs.mkdirSync(process.env.MPX_GRAPH_REPORT_DIR, { recursive: true })
        fs.writeFileSync(path.join(process.env.MPX_GRAPH_REPORT_DIR, name.replace(/ /g, '-') + '.json'), JSON.stringify(actual, null, 2) + '\n', { flag: 'wx' })
      }
      expect(result.status).toBe(0)
      expect(actual.errors).toEqual([])
      expect(actual.realMpxCompilation).toBe(true)
      expect(actual.targetIdType).toBe(idType)
      expect(actual.serverEnabled).toBe(false)
      expect(actual.listenerAttempts).toBe(0)
      expect(actual.report.sizeSummary).toBeDefined()
      const graph = actual.report.moduleEntryGraph
      expect(graph).toBeDefined()
      const target = graph[String(actual.targetId)]
      expect(target.target).toBe(true)
      expect(target.parents.length).toBeGreaterThan(0)
      target.parents.forEach(parent => {
        expect(graph[String(parent)].children).toContain(actual.targetId)
      })
    } finally {
      removeFixture(fixture, prefix)
    }
  }, 60000)
})
