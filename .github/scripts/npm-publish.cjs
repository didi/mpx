/**
 * GitHub Actions 的 npm 发布脚本。
 *
 * check-stable 在正式发布前拦截尚未上线的预发布版本，避免它们进入 npm latest。
 * beta 根据 beta/<版本号> 标签对应的提交选包，按依赖顺序发布到 npm beta。
 * 重跑会跳过已发布的版本，以及会把某个包的 beta 标签指回旧版本的候选。
 */

const { execFileSync } = require('child_process')
const { globSync, readFileSync } = require('fs')
const { dirname } = require('path')
const semver = require('semver')
const { version } = require('../../lerna.json')
const rootManifest = require('../../package.json')

const workspaces = globSync(rootManifest.workspaces.map(pattern => `${pattern}/package.json`)).map(file => ({
  directory: dirname(file),
  pkg: JSON.parse(readFileSync(file, 'utf8'))
}))
const publicWorkspaces = workspaces.filter(({ pkg }) => !pkg.private)
const workspaceNames = new Set(workspaces.map(({ pkg }) => pkg.name))
const registryPackages = new Map()

async function fetchRegistryPackage(name) {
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
  return { versions: Object.keys(versions), beta: tags.beta }
}

function getRegistryPackage(name) {
  // 单次运行内按包复用 npm 元数据。发包计划也用这份数据记录将先发布的版本。
  if (!registryPackages.has(name)) {
    registryPackages.set(name, fetchRegistryPackage(name))
  }
  return registryPackages.get(name)
}

async function checkStable() {
  for (const { pkg } of publicWorkspaces) {
    if (!semver.prerelease(pkg.version)) continue
    const { versions } = await getRegistryPackage(pkg.name)
    if (!versions.includes(pkg.version)) {
      throw new Error(`Stable publishing cannot publish prerelease ${pkg.name}@${pkg.version}`)
    }
  }
}

async function missingWorkspaceDependencies(pkg) {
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

async function publishSelectedBeta(packages) {
  const { PublishCommand: LernaPublishCommand } = await import('lerna/commands/publish')

  // Lerna 按类名识别 publish 配置。这里保留其打包和发布流程，只筛选 from-git 的包列表。
  class PublishCommand extends LernaPublishCommand {
    async detectFromGit() {
      const result = await super.detectFromGit()
      const updates = new Map(result.updates.map(node => [node.package.name, node]))
      result.updates = packages.map(pkg => {
        const node = updates.get(pkg.name)
        if (!node) throw new Error(`Lerna did not select ${pkg.name} from the beta tag`)
        return node
      })
      result.updatesVersions = result.updates.map(node => [node.name, node.package.version])
      return result
    }
  }

  await new PublishCommand({
    cwd: process.cwd(),
    lernaVersion: rootManifest.devDependencies.lerna,
    bump: 'from-git',
    yes: true,
    distTag: 'beta',
    tagVersionPrefix: 'beta/',
    // 按已计算的依赖顺序串行发包，确保前置包成功后才发依赖它的包。
    sort: false,
    concurrency: 1
  })
}

async function publishBetaInDependencyOrder(pending) {
  const selected = []
  let blocked = []
  while (pending.length) {
    blocked = []
    for (const pkg of pending) {
      const missing = await missingWorkspaceDependencies(pkg)
      if (missing.length) {
        blocked.push({ pkg, missing })
        continue
      }

      selected.push(pkg)
      const { versions } = await getRegistryPackage(pkg.name)
      // 把已排入计划的版本计为本批次可用，后续包可以排在它之后。
      versions.push(pkg.version)
    }
    if (blocked.length === pending.length) break
    pending = blocked.map(({ pkg }) => pkg)
  }
  // 先发布依赖齐全的包，再报告仍缺依赖的包，便于补齐后重跑。
  if (selected.length) await publishSelectedBeta(selected)
  if (blocked.length) {
    throw new Error(blocked.map(({ pkg, missing }) =>
      `${pkg.name}@${pkg.version} requires unpublished workspace dependencies: ${missing.join(', ')}`
    ).join('\n'))
  }
}

async function publishBeta() {
  // 按 Lerna from-git 的规则，从标签对应提交的文件变更选出 workspace。
  const changedFiles = execFileSync('git', ['diff-tree', '--name-only', '--no-commit-id', '--root', '-r', '-c', '-z', 'HEAD'], {
    encoding: 'utf8'
  }).split('\0')
  const packages = publicWorkspaces.filter(({ directory }) => changedFiles.some(file => file.startsWith(`${directory}/`)))
  const pending = []

  for (const { pkg } of packages) {
    if (pkg.version !== version) {
      throw new Error(`${pkg.name} has version ${pkg.version}, expected ${version}`)
    }

    const { versions, beta } = await getRegistryPackage(pkg.name)
    if (versions.includes(version)) continue
    if (beta && semver.gt(beta, version)) {
      console.warn(`Skipping ${pkg.name}@${version} because its npm beta tag already points to ${beta}`)
      continue
    }
    pending.push(pkg)
  }
  await publishBetaInDependencyOrder(pending)
}

async function main() {
  switch (process.argv[2]) {
    case 'check-stable':
      await checkStable()
      break
    case 'beta':
      await publishBeta()
      break
    default:
      throw new Error('Expected check-stable or beta')
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
