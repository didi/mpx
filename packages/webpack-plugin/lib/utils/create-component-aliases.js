const { CompressName } = require('./optimize-compress')
const { isNativeMiniTag } = require('./dom-tag-config')

module.exports = function createComponentAliases (mpx, usingComponents, componentGenerics, componentPlaceholder, templateNames) {
  const fixedNames = new Set([
    ...Object.keys(mpx.globalComponentsInfo),
    ...Object.keys(componentGenerics),
    'block', 'slot', 'component', 'template', 'import', 'include', 'wxs'
  ])
  if (mpx.supportRequireAsync) {
    for (const { placeholder } of mpx.asyncSubpackageRules) {
      const name = typeof placeholder === 'string' ? placeholder : placeholder?.name
      if (name) fixedNames.add(name)
    }
  }

  const localNames = Object.keys(usingComponents)
  const occupied = new Set([
    ...fixedNames,
    ...localNames,
    ...componentPlaceholder,
    ...templateNames,
    ...[].concat(mpx.reservedComponentName || [])
  ])

  const names = new CompressName()
  const aliases = Object.create(null)
  let candidate = names._generateName()
  for (const name of localNames) {
    if (fixedNames.has(name) || isNativeMiniTag(name)) continue
    while (occupied.has(candidate) || isNativeMiniTag(candidate)) {
      candidate = names._generateName()
    }
    if (candidate.length >= Buffer.byteLength(name)) continue
    aliases[name] = candidate
    candidate = names._generateName()
  }
  if (Object.keys(aliases).length) return JSON.stringify(aliases)
}
