const NullDependency = require('webpack/lib/dependencies/NullDependency')
const makeSerializable = require('webpack/lib/util/makeSerializable')
const { MPX_COMPONENT_ALIAS_GLOBALS } = require('../utils/const')

class RecordGlobalComponentsDependency extends NullDependency {
  constructor (globalComponents, globalComponentsInfo, context) {
    super()
    this.globalComponents = globalComponents
    this.globalComponentsInfo = globalComponentsInfo
    this.context = context
  }

  get type () {
    return 'mpx record global components'
  }

  mpxAction (module, compilation, callback) {
    const mpx = compilation.__mpx__
    const { globalComponents, globalComponentsInfo } = this

    mpx.globalComponents = globalComponents
    mpx.globalComponentsInfo = globalComponentsInfo
    if (mpx.optimizeComponentSize) {
      const entries = Object.keys(globalComponentsInfo).sort().map(name => [name, globalComponentsInfo[name]])
      compilation.valueCacheVersions.set(MPX_COMPONENT_ALIAS_GLOBALS, JSON.stringify(entries))
    }
    return callback()
  }

  serialize (context) {
    const { write } = context
    write(this.globalComponents)
    write(this.globalComponentsInfo)
    write(this.context)
    super.serialize(context)
  }

  deserialize (context) {
    const { read } = context
    this.globalComponents = read()
    this.globalComponentsInfo = read()
    this.context = read()
    super.deserialize(context)
  }
}

RecordGlobalComponentsDependency.Template = class RecordGlobalComponentsDependencyTemplate {
  apply () {
  }
}

makeSerializable(RecordGlobalComponentsDependency, '@mpxjs/webpack-plugin/lib/dependencies/RecordGlobalComponentsDependency')

module.exports = RecordGlobalComponentsDependency
