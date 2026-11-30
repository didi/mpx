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

function versionBeta(args) {
  const current = semver.parse(lernaConfig.version)
  if (!current) throw new Error(`Invalid Lerna version: ${lernaConfig.version}`)

  const defaultBeta = semver.inc(current.version, 'prerelease', 'beta')
  let next = defaultBeta
  if (current.prerelease[0] === 'beta') {
    // 保留现有的预发布序列。例如 beta.1 升到 beta.2，beta.rc.0 升到 beta.rc.1。
    next = typeof current.prerelease.at(-1) === 'number'
      ? semver.inc(current.version, 'prerelease')
      : `${current.version}.0`
  }
  if (!next || !semver.gt(next, current)) {
    throw new Error(`The next beta version ${next} must be higher than ${current.version}`)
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
    // 在改动版本文件前检查本地标签。远端预检跟随 Lerna 的推送配置。
    const localTag = execFileSync('git', ['tag', '--list', tag], { encoding: 'utf8' })
    if (localTag) throw new Error(`Git tag ${tag} already exists locally`)

    if (push && !amend) {
      const remote = values['git-remote'] ?? options.gitRemote ?? 'origin'
      const remoteTag = execFileSync('git', ['ls-remote', '--refs', remote, `refs/tags/${tag}`], { encoding: 'utf8' })
      if (remoteTag) throw new Error(`Git tag ${tag} already exists on ${remote}`)
    }
  }

  // 普通 beta 用 Lerna 的 prerelease 模式，保留它的选包规则。
  // RC 等自定义序列传入完整版本号，其他仍处于预发布状态的包也可能一起升版。
  const bump = next === defaultBeta ? ['prerelease', '--preid', 'beta'] : [next]
  execFileSync('npx', ['lerna', 'version', ...bump, '--tag-version-prefix', tagPrefix, '--no-private', ...args], {
    stdio: 'inherit'
  })
}

try {
  versionBeta(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
