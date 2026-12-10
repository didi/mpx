const { parseComponent, parse, serialize } = require('../../../../lib/template-compiler/compiler')

describe('component tag compression', () => {
  it.each([
    '<view><include src="./part.wxml"/></view>',
    '<import @wx src="./part.wxml"/><template is="body"/>',
    '<view mpxTagName@wx="include" src="./part.wxml"/>'
  ])('detects a shared template reference in %s', content => {
    const { template } = parseComponent(`<template>${content}</template>`, { mode: 'wx', collectComponentNames: true })
    expect(template.hasExternalTemplate).toBe(true)
  })

  it('uses the selected template block and ignores references inside comments', () => {
    const { template } = parseComponent(
      '<template mode="ali"><include src="./part.wxml"/></template>' +
      '<template mode="wx"><!-- <include src="./part.wxml"/> --><local-card/></template>',
      { mode: 'wx', collectComponentNames: true }
    )
    expect(template.hasExternalTemplate).toBeUndefined()
  })

  it('only renames components with a configured alias', () => {
    const { root } = parse('<local-card/><global-card/><constructor/>', {
      mode: 'wx',
      usingComponentsInfo: { 'local-card': {}, 'global-card': {} }
    })
    expect(serialize(root, { 'local-card': 'a' })).toBe('<a/><global-card/><constructor/>')
  })

  it('applies aliases once without mutating shared dynamic branch attributes', () => {
    const template = '<view><component is="{{kind}}" range="first-card,second-card"><generic-card generic:item="long-fallback"/></component><a/></view>'
    const { root } = parse(template, {
      mode: 'wx',
      usingComponentsInfo: { 'first-card': {}, 'second-card': {}, 'generic-card': {}, 'long-fallback': {}, a: {} }
    })
    const original = serialize(root)
    const output = serialize(root, { 'first-card': 'c', 'long-fallback': 'a', a: 'b' })
    expect(output).toContain('<c wx:if=')
    expect(output).toContain('</c>')
    expect(output.match(/generic:item="a"/g)).toHaveLength(2)
    expect(output).toContain('<b/>')
    expect(serialize(root)).toBe(original)
  })
})
