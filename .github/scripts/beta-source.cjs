const { execFileSync } = require('child_process')
const { appendFileSync } = require('fs')
const { join } = require('path')
const { getProfile, readJson, getBetaTag } = require('./release-config.cjs')

function git (...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function npm (...args) {
  execFileSync('npm', args, { stdio: 'inherit' })
}

function installAndBuild (profile) {
  const lockfile = git('ls-files', '--', 'package-lock.json')
  const install = lockfile ? ['ci'] : ['install', '--legacy-peer-deps', '--no-package-lock']
  if (profile.installStrategy) install.push(`--install-strategy=${profile.installStrategy}`)
  npm(...install)
  npm('run', profile.build)
}

function prepare (profile, tag) {
  const { RELEASE_BRANCH: branch, GITHUB_RUN_ID: runId, GITHUB_OUTPUT: output } = process.env
  if (!/^\d+$/.test(runId || '') || !output || git('symbolic-ref', '--short', 'HEAD') !== branch) {
    throw new Error('Preparing a release requires a workflow run on the selected release branch')
  }

  const marker = `Release workflow run: ${runId}`
  let created = false
  let previousCommit
  if (!tag) {
    // Re-run all jobs 时复用此前已经推送的升版提交。
    previousCommit = git('log', '--first-parent', `--grep=^${marker}$`, '-1', '--format=%H')
    if (previousCommit) {
      const { version } = JSON.parse(git('show', `${previousCommit}:lerna.json`))
      tag = getBetaTag(version, profile)
    } else {
      if (branch === 'master') throw new Error('Provide an existing beta tag for the protected master branch')
      installAndBuild(profile)
      execFileSync(process.execPath, [
        join(__dirname, 'version-beta.cjs'), '--yes', '--no-push', '--message', `%s\n\n${marker}`
      ], { stdio: 'inherit' })
      tag = getBetaTag(readJson('lerna.json').version, profile)
      execFileSync(process.execPath, [join(__dirname, 'npm-publish.cjs'), 'check-new', tag], { stdio: 'inherit' })
      created = true
    }
  }

  if (tag !== getBetaTag(tag.slice('beta/'.length), profile)) throw new Error(`Invalid release tag: ${tag}`)
  const commit = git('rev-parse', `refs/tags/${tag}^{commit}`)
  if (previousCommit && commit !== previousCommit) throw new Error(`Release tag ${tag} moved`)
  git('merge-base', '--is-ancestor', commit, 'HEAD')
  const { version } = JSON.parse(git('show', `${commit}:lerna.json`))
  if (tag !== getBetaTag(version, profile)) throw new Error(`Release tag ${tag} does not match Lerna version ${version}`)

  appendFileSync(output, `tag=${tag}\ncommit=${commit}\ncreated=${created}\n`)
}

try {
  const profile = getProfile()
  switch (process.argv[2]) {
    case 'prepare':
      prepare(profile, process.argv[3])
      break
    case 'build':
      installAndBuild(profile)
      break
    default:
      throw new Error('Expected prepare or build')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
