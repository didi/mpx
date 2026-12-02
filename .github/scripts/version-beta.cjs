/**
 * npm run release:beta 完成 lint、构建和测试后调用此脚本。
 * 从此维护分支的 workspace 版本计算下一版并检查 beta/<版本号> 标签。
 * Lerna 负责更新 workspace 版本、提交和打标签。默认推送时，
 * 该分支可达且远端尚无的本地附注标签也会随分支推送。
 */

const { execFileSync } = require('child_process')
const { globSync, readFileSync } = require('fs')
const { parseArgs } = require('util')
const semver = require('semver')
const lernaConfig = require('../../lerna.json')
const { workspaces } = require('../../package.json')
const maintenanceVersion = '2.10.18'

function versionBeta (args) {
  const current = semver.parse(lernaConfig.version)
  if (!current || `${current.major}.${current.minor}.${current.patch}` !== maintenanceVersion) {
    throw new Error(`Expected Lerna version ${maintenanceVersion}, got ${lernaConfig.version}`)
  }

  // 历史发包分别更新了 core、api-proxy 和 webpack-plugin 的版本，根版本仍是 2.10.18。
  const packages = globSync(workspaces.map(pattern => `${pattern}/package.json`))
    .map(file => JSON.parse(readFileSync(file, 'utf8')))
    .filter(pkg => !pkg.private)
  const [previous] = [current.version, ...packages.map(pkg => pkg.version)]
    .filter(version => version?.startsWith(`${maintenanceVersion}-beta.`) && semver.valid(version))
    .sort(semver.rcompare)

  let next = `${maintenanceVersion}-beta.0`
  if (previous) {
    // 保留现有的预发布序列。例如 beta.1 升到 beta.2，beta.rc.0 升到 beta.rc.1。
    next = typeof semver.prerelease(previous).at(-1) === 'number'
      ? semver.inc(previous, 'prerelease')
      : `${previous}.0`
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

  execFileSync('npx', [
    'lerna', 'version', next, '--tag-version-prefix', tagPrefix, '--no-private', '--no-granular-pathspec', ...args
  ], { stdio: 'inherit' })
}

try {
  versionBeta(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
