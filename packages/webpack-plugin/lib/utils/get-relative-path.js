const path = require('path')
const toPosix = require('./to-posix')

module.exports = function getRelativePath (projectRoot, resourcePath) {
  return toPosix(path.relative(projectRoot, resourcePath))
}
