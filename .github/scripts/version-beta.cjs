/**
 * npm run release:beta 完成 lint、构建和测试后调用此脚本。
 * 读取 lerna.json 的版本，计算下一版并检查 beta/<版本号> 标签。
 * Lerna 负责更新 workspace 版本、提交和打标签。默认推送时，
 * 该分支可达且远端尚无的本地附注标签也会随分支推送。
 */

const { execFileSync } = require('child_process')
const { parseArgs } = require('util')
const semver = require('semver')
const lernaConfig = require('../../lerna.json')
const webpackPlugin = require('../../packages/webpack-plugin/package.json')

function versionBeta (args) {
  const current = semver.parse(lernaConfig.version)
  if (!current) throw new Error(`Invalid Lerna version: ${lernaConfig.version}`)

  // 这个分支曾只升 webpack-plugin 的版本，根版本仍是 2.9.73。
  const pluginVersion = semver.parse(webpackPlugin.version)
  const hasHistoricalBeta = !current.prerelease.length && pluginVersion?.prerelease[0] === 'beta' &&
    semver.inc(pluginVersion.version, 'patch') === current.version
  const previous = hasHistoricalBeta ? pluginVersion : current

  let next = semver.inc(previous.version, 'prerelease', 'beta')
  if (previous.prerelease[0] === 'beta') {
    // 保留现有的预发布序列。例如 beta.1 升到 beta.2，beta.rc.0 升到 beta.rc.1。
    next = typeof previous.prerelease.at(-1) === 'number'
      ? semver.inc(previous.version, 'prerelease')
      : `${previous.version}.0`
  }
  if (!next?.startsWith('2.9.') || !semver.gt(next, previous)) {
    throw new Error(`Expected a 2.9 beta version higher than ${previous.version}, got ${next}`)
  }

  // 读取影响标签预检的 Git 选项。原始参数会继续传给 Lerna。
  const { values } = parseArgs({
    args,
    options: {
      'git-remote': { type: 'string' },
      'git-tag-version': { type: 'boolean' },
      push: { type: 'boolean' },
      amend: { type: 'boolean' }
    },
    strict: false,
    allowNegative: true
  })
  const options = Object.assign({}, lernaConfig, lernaConfig.command?.version)
  const tagPrefix = 'beta/'
  const tag = `${tagPrefix}${next}`
  const tagVersion = values['git-tag-version'] ?? options.gitTagVersion ?? true
  const push = values.push ?? options.push ?? true
  const amend = values.amend ?? options.amend
  if (tagVersion) {
    // Lerna 8 会尝试逐个暂存版本文件，包括本分支忽略的 package-lock.json。
    // 使用非逐文件暂存时先确认工作区干净，避免一并提交其他改动。
    const status = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' })
    if (status) throw new Error('Commit or stash working tree changes before versioning beta packages')

    // 在改动版本文件前检查本地标签。远端预检跟随 Lerna 的推送配置。
    const localTag = execFileSync('git', ['tag', '--list', tag], { encoding: 'utf8' })
    if (localTag) throw new Error(`Git tag ${tag} already exists locally`)

    if (push && !amend) {
      const remote = values['git-remote'] ?? options.gitRemote ?? 'origin'
      const remoteTag = execFileSync('git', ['ls-remote', '--refs', remote, `refs/tags/${tag}`], { encoding: 'utf8' })
      if (remoteTag) throw new Error(`Git tag ${tag} already exists on ${remote}`)
    }
  }

  // 续发历史包级 beta 或自定义序列时，把计算好的完整版本传给 Lerna。
  const bump = next === semver.inc(current.version, 'prerelease', 'beta') ? ['prerelease', '--preid', 'beta'] : [next]
  execFileSync('npx', [
    'lerna', 'version', ...bump, '--tag-version-prefix', tagPrefix, '--no-private', '--no-granular-pathspec', ...args
  ], { stdio: 'inherit' })
}

try {
  versionBeta(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
