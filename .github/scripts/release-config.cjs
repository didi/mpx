const { globSync, readFileSync } = require('fs')
const { dirname } = require('path')
const semver = require('semver')

const profiles = new Map([
  ['master', { distTag: 'beta', build: 'build:tsc' }],
  ['fix-2.9.73', { version: '2.9.73', distTag: 'beta-2.9', build: 'tsc:build' }],
  ['fix-drn-2.10.18', { version: '2.10.18', distTag: 'beta-2.10', build: 'build:tsc' }],
  ['fix-drn-2.11.0', { version: '2.11.0', distTag: 'beta-2.11', build: 'build:tsc', installStrategy: 'hoisted' }]
])

function getProfile (branch = process.env.RELEASE_BRANCH || 'master') {
  const profile = profiles.get(branch)
  if (!profile) throw new Error(`Unsupported release branch: ${branch}`)
  return profile
}

function readJson (file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function getWorkspaces () {
  const { workspaces } = readJson('package.json')
  return globSync(workspaces.map(pattern => `${pattern}/package.json`)).map(file => ({
    directory: dirname(file),
    pkg: readJson(file)
  }))
}

function matchesVersion (version, profile) {
  return !profile.version || `${version.major}.${version.minor}.${version.patch}` === profile.version
}

function getBetaTag (version, profile) {
  const parsed = semver.parse(version)
  if (!parsed || parsed.version !== version || !matchesVersion(parsed, profile) ||
      parsed.prerelease[0] !== 'beta' || parsed.prerelease.length < 2) {
    throw new Error(`Invalid beta release version for this branch: ${version}`)
  }
  return `beta/${version}`
}

module.exports = { getProfile, readJson, getWorkspaces, matchesVersion, getBetaTag }
