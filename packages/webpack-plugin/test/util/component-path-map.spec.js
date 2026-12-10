const fs = require('fs')
const os = require('os')
const path = require('path')
const { createHash } = require('crypto')
const ComponentPathMap = require('../../lib/utils/component-path-map')

describe('component path map', () => {
  let directory

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mpx-component-path-map-'))
  })

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true })
  })

  it('reuses reservations across compilers with a different discovery order', () => {
    const first = new ComponentPathMap(directory)
    const second = new ComponentPathMap(directory)

    expect(second.generation).toBe(first.generation)
    expect(first.get('c', 'src/a.mpx')).toBe('a')
    expect(second.get('c', 'src/b.mpx')).toBe('b')
    expect(first.get('c', 'src/c.mpx')).toBe('c')
    expect(second.get('c', 'src/c.mpx')).toBe('c')
    expect(second.get('c', 'src/a.mpx')).toBe('a')
    expect(first.get('c', 'src/b.mpx')).toBe('b')
  })

  it('starts each actual output directory at a', () => {
    const first = new ComponentPathMap(directory)

    expect(first.get('c', 'src/shared.mpx')).toBe('a')
    expect(first.get('nested/alpha/c', 'src/alpha.mpx')).toBe('a')
    expect(first.get('nested/alpha/c', 'src/shared.mpx')).toBe('b')
    expect(first.get('beta/c', 'src/shared.mpx')).toBe('a')

    const second = new ComponentPathMap(directory)
    expect(second.get('nested/alpha/c', 'src/shared.mpx')).toBe('b')
    expect(second.get('beta/c', 'src/shared.mpx')).toBe('a')
    expect(second.get('c', 'src/shared.mpx')).toBe('a')
  })

  it('rejects a missing registered directory before the old cache can be used', () => {
    const scope = 'nested/alpha/c'
    const first = new ComponentPathMap(directory)
    first.get(scope, 'src/a.mpx')
    const key = createHash('sha256').update(scope).digest('hex')
    fs.rmSync(path.join(directory, key), { recursive: true })

    expect(() => first.checkGeneration()).toThrow(scope)
    expect(() => new ComponentPathMap(directory)).toThrow(scope)
  })

  it.each(['a', 'b'])('rejects missing published alias %s before the old cache can be used', (alias) => {
    const first = new ComponentPathMap(directory)
    expect(first.get('c', 'src/a.mpx')).toBe('a')
    expect(first.get('c', 'src/b.mpx')).toBe('b')
    const key = createHash('sha256').update('c').digest('hex')
    fs.unlinkSync(path.join(directory, key, alias))

    expect(() => first.checkGeneration()).toThrow(`Missing component path map entry ${alias} for c`)
    expect(() => new ComponentPathMap(directory)).toThrow(`Missing component path map entry ${alias} for c`)
  })

  it('imports existing aliases when upgrading the dictionary', () => {
    const first = new ComponentPathMap(directory)
    first.get('c', 'src/a.mpx')
    first.get('c', 'src/b.mpx')
    fs.rmSync(path.join(directory, 'reservations'), { recursive: true })

    const upgraded = new ComponentPathMap(directory)
    expect(upgraded.generation).not.toBe(first.generation)
    expect(upgraded.get('c', 'src/b.mpx')).toBe('b')
    expect(upgraded.get('c', 'src/a.mpx')).toBe('a')
    expect(upgraded.get('c', 'src/c.mpx')).toBe('c')
    expect(new ComponentPathMap(directory).generation).toBe(upgraded.generation)
  })

  it('changes the cache generation when the mapping is recreated', () => {
    const first = new ComponentPathMap(directory)
    first.get('c', 'src/a.mpx')
    fs.rmSync(directory, { recursive: true })

    const second = new ComponentPathMap(directory)
    expect(second.generation).not.toBe(first.generation)
    expect(second.get('c', 'src/b.mpx')).toBe('a')
  })
})
