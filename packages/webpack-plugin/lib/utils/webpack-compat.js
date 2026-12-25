const webpack = require('webpack')
const gte = require('semver/functions/gte')
const { assignAscendingModuleIds, getUsedModuleIdsAndModules } = require('webpack/lib/ids/IdHelpers')

// 优先使用 webpack 公开导出，旧版缺少的导出和未公开的模块在这里统一处理。
module.exports = {
  Dependency: webpack.Dependency,
  ModuleDependency: webpack.dependencies.ModuleDependency,
  NullDependency: webpack.dependencies.NullDependency,
  InitFragment: webpack.InitFragment || require('webpack/lib/InitFragment'),
  makeSerializable: webpack.util.makeSerializable || require('webpack/lib/util/makeSerializable'),
  NullFactory: webpack.module?.NullFactory || require('webpack/lib/NullFactory'),
  FileSystemInfo: require('webpack/lib/FileSystemInfo'),
  HelperRuntimeModule: require('webpack/lib/runtime/HelperRuntimeModule'),
  FlagEntryExportAsUsedPlugin: gte(webpack.version, '5.112.0')
    ? require('webpack/lib/optimize/FlagEntryExportAsUsedPlugin')
    : require('webpack/lib/FlagEntryExportAsUsedPlugin'),
  assignAscendingModuleIds,
  getUsedModuleIdsAndModules
}
