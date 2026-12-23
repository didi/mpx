const fs = require('fs')
const path = require('path')
const { createHash, randomBytes } = require('crypto')
const { CompressName } = require('./optimize-compress')

function readEntry (filename) {
  try {
    return fs.readFileSync(filename, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function createEntry (filename, content) {
  const tempFile = path.join(path.dirname(filename), `.tmp-${randomBytes(8).toString('hex')}`)
  fs.writeFileSync(tempFile, content, { flag: 'wx' })
  try {
    // link only publishes a complete entry and cannot replace another compiler's reservation.
    fs.linkSync(tempFile, filename)
    return content
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return fs.readFileSync(filename, 'utf8')
  } finally {
    fs.unlinkSync(tempFile)
  }
}

function openGeneration (directory) {
  fs.mkdirSync(directory, { recursive: true })
  const generationFile = path.join(directory, 'generation')
  return validateGeneration(readEntry(generationFile) ?? createEntry(generationFile, randomBytes(16).toString('hex')), generationFile)
}

function validateGeneration (generation, generationFile) {
  if (!/^[a-f0-9]{32}$/.test(generation)) throw new Error(`Invalid component path map generation: ${generationFile}`)
  return generation
}

function publishAlias (filename, reservation, owner) {
  try {
    fs.linkSync(filename, reservation)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    if (readEntry(reservation) !== owner) throw new Error(`Component path map entry changed: ${filename}`)
  }
}

class DirectoryAliases {
  constructor (directory, reservationsDirectory, published) {
    this.directory = directory
    this.reservationsDirectory = reservationsDirectory
    this.published = published
    this.names = new CompressName()
    this.nextName = this.names._generateName()
    this.paths = new Map()
  }

  get (resource) {
    while (!this.paths.has(resource)) {
      const name = this.nextName
      const filename = path.join(this.directory, name)
      // Always read occupied slots in order. Concurrent compilers reuse the first reservation for a resource.
      const existing = readEntry(filename)
      const published = this.published.has(name)
      if (existing === undefined && published) throw new Error(`Missing component path map entry: ${filename}`)
      const owner = existing ?? createEntry(filename, resource)
      if (!owner || this.paths.has(owner)) throw new Error(`Invalid component path map entry: ${filename}`)
      if (!published) {
        publishAlias(filename, path.join(this.reservationsDirectory, name), owner)
        this.published.add(name)
      }
      this.paths.set(owner, name)
      this.nextName = this.names._generateName()
    }
    return this.paths.get(resource)
  }
}

class ComponentPathMap {
  constructor (directory) {
    this.directory = directory
    this.dictionaryGeneration = openGeneration(directory)
    this.registryDirectory = path.join(directory, 'registry')
    this.reservationsDirectory = path.join(directory, 'reservations')
    this.maps = new Map()
    fs.mkdirSync(this.registryDirectory, { recursive: true })
    // Upgrading the dictionary retains aliases but starts a new Webpack cache generation.
    // Publish the generation only after every previously allocated alias can be validated.
    const generationFile = path.join(this.reservationsDirectory, 'generation')
    const generation = readEntry(generationFile)
    if (generation === undefined) {
      fs.mkdirSync(this.reservationsDirectory, { recursive: true })
      this.importAliases()
    }
    this.generation = validateGeneration(generation ?? createEntry(generationFile, randomBytes(16).toString('hex')), generationFile)
    this.checkGeneration()
  }

  getScopeKeys () {
    return fs.readdirSync(this.registryDirectory).filter(key => /^[a-f0-9]{64}$/.test(key))
  }

  checkGeneration () {
    if (readEntry(path.join(this.directory, 'generation')) !== this.dictionaryGeneration ||
      readEntry(path.join(this.reservationsDirectory, 'generation')) !== this.generation) {
      throw new Error(`Component path map was replaced: ${this.directory}. Restart webpack after restoring or resetting the map.`)
    }
    for (const key of this.getScopeKeys()) {
      this.checkScope(key)
    }
  }

  readScope (key) {
    const registered = readEntry(path.join(this.registryDirectory, key))
    if (registered === undefined) return
    const { scope, generation } = JSON.parse(registered)
    const directory = path.join(this.directory, key)
    if (readEntry(path.join(directory, 'generation')) !== generation) {
      throw new Error(`Component path map for ${scope} was lost or replaced. Restore or reset ${this.directory} before rebuilding.`)
    }
    return { scope, directory, reservationsDirectory: path.join(this.reservationsDirectory, key) }
  }

  importAliases () {
    for (const key of this.getScopeKeys()) {
      const { scope, directory, reservationsDirectory } = this.readScope(key)
      const aliases = new Set(fs.readdirSync(directory).filter(name => name !== 'generation' && /^[a-z][a-z0-9]*$/.test(name)))
      const names = new CompressName()
      fs.mkdirSync(reservationsDirectory, { recursive: true })
      for (let i = 0; i < aliases.size; i++) {
        const name = names._generateName()
        if (!aliases.has(name)) throw new Error(`Missing component path map entry ${name} for ${scope}`)
        const filename = path.join(directory, name)
        const owner = readEntry(filename)
        if (!owner) throw new Error(`Invalid component path map entry: ${filename}`)
        publishAlias(filename, path.join(reservationsDirectory, name), owner)
      }
    }
  }

  checkScope (key) {
    const state = this.readScope(key)
    if (!state) return new Set()
    const { scope, directory, reservationsDirectory } = state
    try {
      // Take the publication snapshot first. Concurrent allocators add the alias before publishing it.
      const published = new Set(fs.readdirSync(reservationsDirectory))
      const aliases = new Set(fs.readdirSync(directory))
      for (const name of published) {
        if (!aliases.has(name)) throw new Error(`Missing component path map entry ${name} for ${scope}`)
      }
      return published
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      throw new Error(`Component path map reservations for ${scope} were lost. Restore or reset ${this.directory} before rebuilding.`)
    }
  }

  get (scope, resource) {
    if (!this.maps.has(scope)) {
      const key = createHash('sha256').update(scope).digest('hex')
      const published = this.checkScope(key)
      const directory = path.join(this.directory, key)
      const reservationsDirectory = path.join(this.reservationsDirectory, key)
      const generation = openGeneration(directory)
      const record = JSON.stringify({ scope, generation })
      const file = path.join(this.registryDirectory, key)
      fs.mkdirSync(reservationsDirectory, { recursive: true })
      const registered = readEntry(file) ?? createEntry(file, record)
      if (registered !== record) throw new Error(`Component path map for ${scope} changed during initialization: ${directory}`)
      this.maps.set(scope, new DirectoryAliases(directory, reservationsDirectory, published))
    }
    return this.maps.get(scope).get(resource)
  }
}

module.exports = ComponentPathMap
