const { posix: path } = require('path')

module.exports = function shortestOutputReference (issuer, target, original, { bare = false } = {}) {
  let relative = path.relative(`/${path.dirname(issuer)}`, `/${target}`)
  if (!relative) return original
  if (!bare && !relative.startsWith('../')) relative = './' + relative
  return Buffer.byteLength(relative) < Buffer.byteLength(original) ? relative : original
}
