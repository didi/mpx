const { parseComponent, parse, serialize } = require('../../../../lib/template-compiler/compiler')

describe('component tag compression', () => {
  it.each([
    '<view><include src="./part.wxml"/></view>',
    '<import @wx src="./part.wxml"/><template is="body"/>',
    '<view mpxTagName@wx="include" src="./part.wxml"/>'
  ])('detects a shared template reference in %s', content => {
    const { template } = parseComponent(`<template>${content}</template>`, { mode: 'wx' })
    expect(template.hasExternalTemplate).toBe(true)
  })

  it('uses the selected template block and ignores references inside comments', () => {
    const { template } = parseComponent(
      '<template mode="ali"><include src="./part.wxml"/></template>' +
      '<template mode="wx"><!-- <include src="./part.wxml"/> --><local-card/></template>',
      { mode: 'wx' }
    )
    expect(template.hasExternalTemplate).toBeUndefined()
  })

  it('only renames components with a configured alias', () => {
    const { root } = parse('<local-card/><global-card/><constructor/>', {
      mode: 'wx',
      usingComponentsInfo: { 'local-card': {}, 'global-card': {} },
      usingComponentsNameMap: { 'local-card': 'a' }
    })
    expect(serialize(root)).toBe('<a/><global-card/><constructor/>')
  })
})
