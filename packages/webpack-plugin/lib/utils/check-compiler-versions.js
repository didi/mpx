const { NormalModule, WebpackError } = require('webpack')
const { name: compilerName, version: compilerVersion } = require('../../package.json')
const parseRequest = require('./parse-request')

const coreName = '@mpxjs/core'
const pageEventsPluginName = '@mpxjs/babel-plugin-inject-page-events'
const pluginName = 'MpxWebpackPlugin'

function getCorePackage (resolved) {
  const description = resolved && resolved.descriptionFileData
  if (description && description.name === coreName) {
    return { version: description.version, path: resolved.descriptionFilePath }
  }
}

function checkCompilerVersions (compilation, normalModuleFactory) {
  const reported = new Set()
  const checkCorePackage = (corePackage, resource, getIssuer) => {
    if (!corePackage || corePackage.version === compilerVersion) return
    const key = corePackage.path || resource
    if (reported.has(key)) return
    reported.add(key)

    const issuer = getIssuer()
    const error = new WebpackError(
      `[Mpx] ${compilerName}@${compilerVersion} requires ${coreName}@${compilerVersion}.` +
      ` Webpack resolved ${coreName}@${corePackage.version || 'unknown'} from ${corePackage.path || resource}.` +
      (issuer ? ` Imported by ${issuer}.` : '') +
      ' Update the Mpx packages together.'
    )
    compilation.errors.push(error)
  }

  normalModuleFactory.hooks.afterResolve.tap(pluginName, ({ createData, contextInfo }) => {
    checkCorePackage(getCorePackage(createData.resourceResolveData), createData.resource, () => contextInfo.issuer)
  })

  // Webpack can reuse modules without running afterResolve. Store the package details with the build.
  NormalModule.getCompilationHooks(compilation).loader.tap(pluginName, (loaderContext, module) => {
    const corePackage = getCorePackage(module.resourceResolveData)
    if (corePackage) module.buildInfo.mpxCorePackage = corePackage
  })

  compilation.hooks.finishModules.tap(pluginName, (modules) => {
    for (const module of modules) {
      const corePackage = getCorePackage(module.resourceResolveData) || module.buildInfo?.mpxCorePackage
      checkCorePackage(corePackage, module.resource, () => compilation.moduleGraph.getIssuer(module)?.resource)
    }
  })
}

function checkPageEventsInjection (parser, moduleGraph) {
  parser.hooks.assignMemberChain.for('global').tap(pluginName, (expression, members) => {
    if (members.length !== 2 || members[0] !== 'currentInject' || members[1] !== 'pageEvents') return

    const module = parser.state.module
    if (!module.resource) return
    const { queryObj, rawResourcePath } = parseRequest(module.resource)
    if (!queryObj.mpx || queryObj.type !== 'script') return

    const issuer = moduleGraph.getIssuer(module)
    const error = new WebpackError(
      `[Mpx] Found a legacy global.currentInject.pageEvents assignment in ${rawResourcePath}.` +
      ` Use ${pageEventsPluginName}@${compilerVersion} with ${compilerName}@${compilerVersion}.` +
      (issuer?.resource ? ` Imported by ${issuer.resource}.` : '')
    )
    error.loc = typeof parser.getLocation === 'function' ? parser.getLocation(expression) : expression.loc
    module.addError(error)
  })
}

module.exports = { checkCompilerVersions, checkPageEventsInjection }
