/**
 * GitHub Actions 的 npm 发布脚本。
 *
 * check-stable 在正式发布前拦截尚未上线的预发布版本，避免它们进入 npm latest。
 * check-new 在推送新标签前确认目标版本尚未发布。
 * beta 从标签对应的提交选包，按依赖顺序发布到该分支的 npm beta 渠道。
 */

const { execFileSync } = require('child_process')
const { readFileSync, writeFileSync } = require('fs')
const { join } = require('path')
const semver = require('semver')
const { getProfile, readJson, getWorkspaces, getBetaTag } = require('./release-config.cjs')

const profile = getProfile()
const { distTag } = profile
const workspaces = getWorkspaces()
const publicWorkspaces = workspaces.filter(({ pkg }) => !pkg.private)
const workspaceNames = new Set(workspaces.map(({ pkg }) => pkg.name))
const registryPackages = new Map()

async function fetchRegistryPackage (name) {
  const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
    headers: { Accept: 'application/vnd.npm.install-v1+json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000)
  })
  if (response.status === 404) return { versions: [] }
  if (!response.ok) {
    throw new Error(`Could not check ${name} on npm (HTTP ${response.status})`)
  }

  const { versions, 'dist-tags': tags } = await response.json()
  return { versions: Object.keys(versions), currentBeta: tags?.[distTag] }
}

function getRegistryPackage (name) {
  // 单次运行内按包复用 npm 元数据。发包计划也用这份数据记录将先发布的版本。
  if (!registryPackages.has(name)) {
    registryPackages.set(name, fetchRegistryPackage(name))
  }
  return registryPackages.get(name)
}

async function checkStable () {
  for (const { pkg } of publicWorkspaces) {
    if (!semver.prerelease(pkg.version)) continue
    const { versions } = await getRegistryPackage(pkg.name)
    if (!versions.includes(pkg.version)) {
      throw new Error(`Stable publishing cannot publish prerelease ${pkg.name}@${pkg.version}`)
    }
  }
}

async function missingWorkspaceDependencies (pkg) {
  // 只校验必需的 workspace 运行时依赖和 peer 依赖，按各自声明的版本范围匹配。
  const requiredDependencies = Object.entries(pkg.dependencies || {}).filter(([name]) => !pkg.optionalDependencies?.[name])
  const requiredPeers = Object.entries(pkg.peerDependencies || {}).filter(([name]) => !pkg.peerDependenciesMeta?.[name]?.optional)
  const missing = []
  for (const [name, range] of requiredDependencies.concat(requiredPeers)) {
    if (!workspaceNames.has(name)) continue
    const { versions } = await getRegistryPackage(name)
    if (!versions.some(published => semver.satisfies(published, range))) {
      missing.push(`${name}@${range}`)
    }
  }
  return missing
}

function publishWorkspace (directory, gitHead) {
  const manifestPath = join(directory, 'package.json')
  const manifest = readFileSync(manifestPath, 'utf8')
  // 旧的 workspace 可能提交过 gitHead，发包时写入本次标签的提交。
  const publishManifest = Object.assign(JSON.parse(manifest), { gitHead })
  try {
    writeFileSync(manifestPath, JSON.stringify(publishManifest, null, 2) + '\n')
    execFileSync('npm', ['publish', `./${directory}`, '--tag', distTag], { stdio: 'inherit' })
  } finally {
    writeFileSync(manifestPath, manifest)
  }
}

async function publishBetaInDependencyOrder (pending) {
  const selected = []
  let blocked = []
  while (pending.length) {
    blocked = []
    for (const workspace of pending) {
      const { pkg } = workspace
      const missing = await missingWorkspaceDependencies(pkg)
      if (missing.length) {
        blocked.push({ workspace, missing })
        continue
      }

      selected.push(workspace)
      const { versions } = await getRegistryPackage(pkg.name)
      // 把已排入计划的版本计为本批次可用，后续包可以排在它之后。
      versions.push(pkg.version)
    }
    if (blocked.length === pending.length) break
    pending = blocked.map(({ workspace }) => workspace)
  }
  // 先发布依赖齐全的包，再报告仍缺依赖的包，便于补齐后重跑。
  // Lerna 8 负责升版。用 npm CLI 串行发包，由它处理 GitHub Actions 的 OIDC 认证。
  const gitHead = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  for (const { directory } of selected) {
    publishWorkspace(directory, gitHead)
  }
  if (blocked.length) {
    throw new Error(blocked.map(({ workspace: { pkg }, missing }) =>
      `${pkg.name}@${pkg.version} requires unpublished workspace dependencies: ${missing.join(', ')}`
    ).join('\n'))
  }
}

function getBetaPackages (tag) {
  const { version } = readJson('lerna.json')
  if (tag !== getBetaTag(version, profile)) {
    throw new Error(`Release tag ${tag} does not match Lerna version ${version}`)
  }
  const taggedCommit = execFileSync('git', ['rev-parse', `refs/tags/${tag}^{commit}`], { encoding: 'utf8' }).trim()
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (taggedCommit !== head) throw new Error(`Release tag ${tag} does not point to HEAD`)

  // Lerna 的升版提交会更新每个待发布包的 package.json。
  const changedFiles = new Set(execFileSync('git', ['diff-tree', '--name-only', '--no-commit-id', '--root', '-r', '-z', 'HEAD'], {
    encoding: 'utf8'
  }).split('\0'))
  const packages = publicWorkspaces.filter(({ directory }) => changedFiles.has(`${directory}/package.json`))
  if (!packages.length) throw new Error('No public packages were versioned in the beta tag commit')
  for (const { pkg } of packages) {
    if (pkg.version !== version) {
      throw new Error(`${pkg.name} has version ${pkg.version}, expected ${version}`)
    }
  }
  return packages
}

async function checkNew (tag) {
  for (const { pkg } of getBetaPackages(tag)) {
    const { versions, currentBeta } = await getRegistryPackage(pkg.name)
    if (versions.includes(pkg.version)) throw new Error(`${pkg.name}@${pkg.version} is already published`)
    if (currentBeta && semver.gt(currentBeta, pkg.version)) {
      throw new Error(`${pkg.name} npm ${distTag} already points to ${currentBeta}`)
    }
  }
}

async function publishBeta (tag) {
  const pending = []
  for (const workspace of getBetaPackages(tag)) {
    const { pkg } = workspace
    const { version } = pkg
    const { versions, currentBeta } = await getRegistryPackage(pkg.name)
    if (versions.includes(version)) continue
    if (currentBeta && semver.gt(currentBeta, version)) {
      console.warn(`Skipping ${pkg.name}@${version} because its npm ${distTag} tag already points to ${currentBeta}`)
      continue
    }
    pending.push(workspace)
  }
  await publishBetaInDependencyOrder(pending)
}

async function main () {
  switch (process.argv[2]) {
    case 'check-stable':
      await checkStable()
      break
    case 'check-new':
      await checkNew(process.argv[3])
      break
    case 'beta':
      await publishBeta(process.argv[3])
      break
    default:
      throw new Error('Expected check-stable, check-new or beta')
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
