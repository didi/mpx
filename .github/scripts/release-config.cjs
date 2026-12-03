const { globSync, readFileSync } = require('fs')
const { dirname } = require('path')
const semver = require('semver')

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

function getBetaTag (version) {
  const parsed = semver.parse(version)
  if (!parsed || parsed.version !== version || parsed.prerelease[0] !== 'beta' || parsed.prerelease.length < 2) {
    throw new Error(`Invalid beta release version: ${version}`)
  }
  return `beta/${version}`
}

module.exports = { readJson, getWorkspaces, getBetaTag }
