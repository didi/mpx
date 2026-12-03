/**
 * Lerna 更新 workspace 版本并创建 beta/<版本号> 标签。手动发布 workflow
 * 使用 --no-push，检查升版结果后再把提交和该标签一起推送。
 */

const { execFileSync } = require('child_process')
const { parseArgs } = require('util')
const semver = require('semver')
const { readJson, getWorkspaces, getBetaTag } = require('./release-config.cjs')

function nextBeta (current, maintenance) {
  let previous = current.prerelease[0] === 'beta' ? current.version : undefined
  if (maintenance) {
    const history = getWorkspaces().filter(({ pkg }) => !pkg.private).map(({ pkg }) => semver.parse(pkg.version))
    previous = [current, ...history]
      .filter(version => version?.prerelease[0] === 'beta' &&
        version.major === current.major && version.minor === current.minor && version.patch === current.patch)
      .map(version => version.version).sort(semver.rcompare)[0]
  }
  if (previous) {
    return typeof semver.prerelease(previous).at(-1) === 'number'
      ? semver.inc(previous, 'prerelease')
      : `${previous}.0`
  }
  return maintenance
    ? `${current.major}.${current.minor}.${current.patch}-beta.0`
    : semver.inc(current.version, 'prerelease', 'beta')
}

function versionBeta (args) {
  const { DEFAULT_BRANCH: defaultBranch, RELEASE_BRANCH: branch } = process.env
  const maintenance = Boolean(branch && branch !== defaultBranch)
  const lernaConfig = readJson('lerna.json')
  const current = semver.parse(lernaConfig.version)
  if (!current) throw new Error(`Invalid Lerna version: ${lernaConfig.version}`)
  const next = nextBeta(current, maintenance)
  const tag = getBetaTag(next)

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
  const tagVersion = values['git-tag-version'] ?? options.gitTagVersion ?? true
  const push = values.push ?? options.push ?? true
  const amend = values.amend ?? options.amend
  const lockfile = execFileSync('git', ['ls-files', '--', 'package-lock.json'], { encoding: 'utf8' })
  // 老分支忽略 npm install 生成的 lockfile，Lerna 8 不能逐个暂存这些文件。
  const staging = lockfile ? [] : ['--no-granular-pathspec']
  if (tagVersion) {
    if (staging.length && execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' })) {
      throw new Error('Commit or stash working tree changes before versioning beta packages')
    }
    // 在改动版本文件前检查本地标签。远端预检跟随 Lerna 的推送配置。
    const localTag = execFileSync('git', ['tag', '--list', tag], { encoding: 'utf8' })
    if (localTag) throw new Error(`Git tag ${tag} already exists locally`)

    if (push && !amend) {
      const remote = values['git-remote'] ?? options.gitRemote ?? 'origin'
      const remoteTag = execFileSync('git', ['ls-remote', '--refs', remote, `refs/tags/${tag}`], { encoding: 'utf8' })
      if (remoteTag) throw new Error(`Git tag ${tag} already exists on ${remote}`)
    }
  }

  // 默认分支保留 Lerna 的常规 prerelease 选包规则。维护分支续发当前 patch 的 beta 包。
  const bump = !maintenance && next === semver.inc(current.version, 'prerelease', 'beta')
    ? ['prerelease', '--preid', 'beta']
    : [next]
  execFileSync('npx', ['lerna', 'version', ...bump, '--tag-version-prefix', tagPrefix, '--no-private', ...staging, ...args], {
    stdio: 'inherit'
  })
}

try {
  versionBeta(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
