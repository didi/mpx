const templateLoader = require('../../lib/react/template-loader')
const compiler = require('../../lib/template-compiler/compiler')
const { genNode: genNodeReact, genTemplate: genTemplateReact } = require('../../lib/template-compiler/gen-node-react')

describe('RN template support', () => {
  const mockMpx = {
    mode: 'ios',
    srcMode: 'wx',
    defs: {},
    projectRoot: '/project',
    wxsContentMap: {},
    externalClasses: ['custom-class', 'i-class'],
    getModuleId: jest.fn(() => 'm123')
  }
  const mockContext = {
    resource: '/test.wxml',
    getMpx: () => mockMpx,
    emitWarning: jest.fn(),
    emitError: jest.fn()
  }

  beforeEach(() => {
    mockContext.emitWarning.mockClear()
    mockContext.emitError.mockClear()
    mockMpx.wxsContentMap = {}
    mockMpx.rnConfig = undefined
  })

  function compileReactTemplate (input, extraOptions) {
    const parsed = parseReactTemplate(input, extraOptions)
    return genNodeReact(parsed.root)
  }

  function parseReactTemplate (input, extraOptions) {
    return compiler.parse(input, Object.assign({
      mode: 'ios',
      srcMode: 'wx',
      defs: {},
      usingComponentsInfo: {},
      filePath: 'test.mpx',
      warn: console.warn,
      error: console.error,
      isUrlRequest: () => false
    }, extraOptions))
  }

  it.each(['ios', 'android', 'harmony'])('copies truncation bindings only to direct raw text in %s', (mode) => {
    const output = compileReactTemplate(
      '<view numberOfLines="{{lines}}" ellipsizeMode="tail">A<text>B</text>{{message}}<view>C</view></view>',
      { mode }
    )
    expect(output).toContain('getComponent("mpx-view"), { numberOfLines: (lines), ellipsizeMode: "tail" }')
    expect(output).toContain('getComponent("mpx-inline-text"), { numberOfLines: (lines), ellipsizeMode: "tail" },"A"')
    expect(output).toContain('getComponent("mpx-inline-text"), { numberOfLines: (lines), ellipsizeMode: "tail" },(message)')
    expect(output).toContain('getComponent("mpx-text"), null,"B"')
    expect(output).toContain('getComponent("mpx-inline-text"), null,"C"')
  })

  it('preserves loop bindings, conditional attributes and raw text metadata', () => {
    const output = compileReactTemplate(
      '<button wx:for="{{items}}" id="btn" data-id="{{item.id}}" numberOfLines@ios="{{item.lines}}" ellipsizeMode="{{item.mode}}">{{item.title}}</button>'
    )
    expect(output).toContain('getComponent("mpx-inline-text"), { parentId: "btn", "data-id": (item.id)')
    expect(output.match(/numberOfLines: \(item\.lines\)/g)).toHaveLength(2)
    expect(output.match(/ellipsizeMode: \(item\.mode\)/g)).toHaveLength(2)
  })

  it('keeps container props even without raw text and preserves explicit text, input and custom props', () => {
    const output = compileReactTemplate(
      '<view is-simple numberOfLines="{{unused}}"><text numberOfLines="{{1}}">a</text><text is-simple ellipsizeMode="clip">b</text><input numberOfLines="{{2}}"/><textarea numberOfLines="{{3}}"/><custom-comp numberOfLines="{{4}}">slot</custom-comp></view>',
      { usingComponentsInfo: { 'custom-comp': {} } }
    )
    expect(output).toContain('getComponent("mpx-simple-view"), { numberOfLines: (unused) }')
    expect(output).toContain('getComponent("mpx-text"), { numberOfLines: (1) }')
    expect(output).toContain('getComponent("mpx-simple-text"), { ellipsizeMode: "clip" }')
    expect(output).toContain('getComponent("mpx-input"), { numberOfLines: (2) }')
    expect(output).toContain('getComponent("mpx-textarea"), { numberOfLines: (3) }')
    expect(output).toContain('getComponent("custom-comp"), { numberOfLines: (4) }')
    expect(output).toContain('getComponent("mpx-inline-text"), { numberOfLines: (4) },"slot"')
  })

  it('copies truncation and event metadata to raw slot text of custom built-ins', () => {
    const output = compileReactTemplate('<view id="box" data-id="{{id}}" numberOfLines="{{1}}" ellipsizeMode="tail">slot</view>', {
      customBuiltInComponents: { view: 'custom-view' }
    })
    expect(output).toContain('getComponent("mpx-view"), { id: "box", "data-id": (id), numberOfLines: (1), ellipsizeMode: "tail" }')
    expect(output).toContain('getComponent("mpx-inline-text"), { parentId: "box", "data-id": (id), numberOfLines: (1), ellipsizeMode: "tail" },"slot"')
  })

  it('should preserve registered RN components for target-native templates', () => {
    const output = compileReactTemplate('<View><Text>native</Text></View>', {
      srcMode: 'ios',
      usingComponentsInfo: {
        View: {},
        Text: {}
      }
    })

    expect(output).toContain('getComponent("View")')
    expect(output).toContain('getComponent("Text")')
    expect(output).not.toContain('getComponent("mpx-view")')
    expect(output).not.toContain('getComponent("mpx-text")')
  })

  it('should preserve srcMode inside local template definitions', () => {
    const parsed = parseReactTemplate('<template name="native"><View><Text>native</Text></View></template>', {
      srcMode: 'ios',
      usingComponentsInfo: {
        View: {},
        Text: {}
      }
    })
    const output = genTemplateReact(parsed.meta.templates.native)

    expect(output).toContain('getComponent("View")')
    expect(output).toContain('getComponent("Text")')
    expect(output).not.toContain('getComponent("mpx-view")')
    expect(output).not.toContain('getComponent("mpx-text")')
  })

  it('should generate correct code for template import and definition', () => {
    const input = `
      <import src="./other.wxml" />
      <template name="foo">
        <view>foo</view>
      </template>
    `
    const output = templateLoader.call(mockContext, input)

    // Check imports
    expect(output).toContain('require("!!')
    expect(output).toContain('template-loader!./other.wxml")')

    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toMatch(/"foo":\s*function\s*\(createElement,\s*getComponent\)\s*\{/)
    expect(output).toContain('getComponent("mpx-view")')

    // Check module structure
    expect(output).toContain('var templates = Object.assign({}, require("!!')
    expect(output).toMatch(/var localTemplates = \{\s*"foo": function/)
    expect(output).toContain('Object.assign(templates, localTemplates)')
    expect(output).toContain('module.exports = localTemplates')
  })

  it('should generate correct code for template usage inside template', () => {
    const input = `
      <template name="bar">
        <template is="foo" data="{{...d}}" />
      </template>
    `
    const output = templateLoader.call(mockContext, input)

    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toContain('typeof getTemplate === "function" && getTemplate("foo")')
    expect(output).toMatch(/\.call\(Object\.assign\(Object\.create\(this\),[\s\S]+\), createElement, getComponent\)/)
    expect(output).toMatch(/"bar":\s*function\s*\(createElement,\s*getComponent\)\s*\{/)
  })

  it('should process conditional branches inside template definition', () => {
    const input = `
      <template name="cond">
        <view wx:if="{{ok}}">a</view>
        <view wx:else>b</view>
      </template>
    `
    const output = templateLoader.call(mockContext, input)

    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toMatch(/"cond":\s*function\s*\(createElement,\s*getComponent\)\s*\{/)
    expect(output).toMatch(/this\.ok\s*\?/)
    expect(output).toMatch(/:\s*createElement\(/)
  })

  it('should process wx if-elseif-else and wx for inside template definition', () => {
    const input = `
      <template name="directive-demo">
        <view wx:if="{{a}}">a</view>
        <view wx:elif="{{b}}">b</view>
        <view wx:else>c</view>
        <view wx:for="{{list}}" wx:for-item="item" wx:for-index="idx">{{item.text}}</view>
      </template>
    `
    const output = templateLoader.call(mockContext, input)

    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toMatch(/"directive-demo":\s*function\s*\(createElement,\s*getComponent\)\s*\{/)
    expect(output).toMatch(/this\.a\s*\?/)
    expect(output).toMatch(/this\.b\s*\?/)
    expect(output).toContain('this.__iter(')
    expect(output).toContain('function (item, idx)')
  })

  it('should inject built-in component map in template loader runtime output', () => {
    const input = `
      <template name="with-builtin">
        <movable-view>content</movable-view>
      </template>
    `
    const output = templateLoader.call(mockContext, input)
    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toContain('getBuiltInBaseComponent')
    expect(output).toContain('__mpxBuiltIn: true')
    expect(output).toContain('"mpx-movable-view": function')
  })

  it('should treat no-value attrs as true in RN render code', () => {
    expect(compileReactTemplate('<scroll-view scroll-y></scroll-view>')).toContain('"scroll-y": (true)')
    expect(compileReactTemplate('<scroll-view scroll-y="{{false}}"></scroll-view>')).toContain('"scroll-y": (false)')
    expect(compileReactTemplate('<view id=""></view>')).toContain('id: ""')
  })

  it('should preserve hover-class and remove other special classes after converting them to styles', () => {
    const output = compileReactTemplate(`
      <view hover-class="view-hover"></view>
      <view hover-class="none"></view>
      <button hover-class="button-hover"></button>
      <picker-view indicator-class="indicator" mask-class="mask"></picker-view>
      <input placeholder-class="placeholder" />
    `)

    expect(output).toContain('"hover-class": "view-hover"')
    expect(output).toContain('"hover-style": (this.__getStyle("view-hover", null, ""))')
    expect(output).toContain('"hover-class": "none"')
    expect(output).toContain('"hover-style": (this.__getStyle("none", null, ""))')
    expect(output).toContain('"hover-class": "button-hover"')
    expect(output).toContain('"hover-style": (this.__getStyle("button-hover", null, ""))')
    expect(output).not.toContain('"indicator-class"')
    expect(output).toContain('"indicator-style": (this.__getStyle("indicator", null, ""))')
    expect(output).not.toContain('"mask-class"')
    expect(output).toContain('"mask-style": (this.__getStyle("mask", null, ""))')
    expect(output).not.toContain('"placeholder-class"')
    expect(output).toContain('"placeholder-style": (this.__getStyle("placeholder", null, ""))')
  })

  it('should pass no-value attrs as boolean true to custom components', () => {
    const output = compileReactTemplate('<custom-comp enabled></custom-comp>', {
      usingComponentsInfo: {
        'custom-comp': {}
      }
    })
    expect(output).toContain('getComponent("custom-comp")')
    expect(output).toContain('enabled: (true)')
    expect(output).not.toContain('enabled: "true"')
  })

  it('should keep RN compile marker attrs consumed before no-value attr normalization', () => {
    const output = compileReactTemplate('<view is-simple></view>')
    expect(output).toContain('getComponent("mpx-simple-view")')
    expect(output).not.toContain('"is-simple"')
  })

  it('should treat no-value attrs as true on custom built-in components', () => {
    const output = compileReactTemplate('<audio controls></audio>', {
      customBuiltInComponents: {
        audio: '/components/mpx-audio'
      }
    })
    expect(output).toContain('getComponent("mpx-audio")')
    expect(output).toContain('controls: (true)')
    expect(output).not.toContain('controls: "true"')
  })

  it('should inject internal host ref into RN component root', () => {
    const parsed = parseReactTemplate('<view>content</view>', {
      ctorType: 'component',
      moduleId: 'm123'
    })
    const output = genNodeReact(parsed.root)

    expect(output).toContain('__getRefVal(\'node\', [["", "__mpxHost"]')
    expect(output).toContain('ishost: (true)')
    expect(parsed.meta.refs).toEqual([
      {
        key: '__mpxHost',
        all: false,
        type: 'node'
      }
    ])
  })

  it('should not inject internal host ref into RN virtualHost component', () => {
    const parsed = parseReactTemplate('<view>content</view>', {
      ctorType: 'component',
      moduleId: 'm123',
      hasVirtualHost: true
    })
    const output = genNodeReact(parsed.root)

    expect(output).not.toContain('__mpxHost')
    expect(parsed.meta.refs).toBeUndefined()
  })

  it('should report error for template usage without valid is value', () => {
    const input = '<template is="" data="{{...d}}" />'
    templateLoader.call(mockContext, input)
    const hasTargetError = mockContext.emitError.mock.calls.some(call => call[0].message.includes('valid is or name attr'))
    expect(hasTargetError).toBe(true)
  })

  it('should report error for template tag without is and name', () => {
    const input = '<template data="{{...d}}" />'
    templateLoader.call(mockContext, input)
    const hasTargetError = mockContext.emitError.mock.calls.some(call => call[0].message.includes('valid is or name attr'))
    expect(hasTargetError).toBe(true)
  })

  it('should generate correct code for template usage in regular render', () => {
    const input = '<template is="foo" data="{{...d}}" />'
    const parsed = compiler.parse(input, {
      mode: 'ios',
      srcMode: 'wx',
      defs: {},
      usingComponentsInfo: {},
      filePath: 'test.mpx',
      warn: console.warn,
      error: console.error
    })
    const output = genNodeReact(parsed.root)
    expect(output).toContain('typeof getTemplate === "function" && getTemplate("foo")')
    expect(output).toMatch(/\.call\(Object\.assign\(Object\.create\(this\), .+\), createElement, getComponent\)/)
  })

  it('should not generate getTemplate helper when no template source exists', () => {
    const input = '<view>plain</view>'
    const output = templateLoader.call(mockContext, input)
    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).not.toContain('var templates = Object.assign({},')
    expect(output).not.toContain('function getTemplate(name)')
  })

  it('should transform static image src in imported templates to webpack require', () => {
    const input = `
      <template name="asset-demo">
        <image src="./logo.png" />
        <video src="./demo.mp4" />
      </template>
    `
    const output = templateLoader.call(mockContext, input)
    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toContain('var __mpx_template_asset_0__ = require("./logo.png");')
    expect(output).toContain('var __mpx_template_asset_1__ = require("./demo.mp4");')
    expect(output).toContain('src: __mpx_template_asset_0__')
    expect(output).toContain('src: __mpx_template_asset_1__')
  })

  it('should support using registered components from host', () => {
    const input = `
      <template name="comp-demo">
        <custom-comp>content</custom-comp>
      </template>
    `
    const output = templateLoader.call(mockContext, input)
    // Verify that getComponent is used for custom-comp, which will be resolved at runtime by the host component's getComponent
    expect(mockContext.emitError).toHaveBeenCalledTimes(0)
    expect(output).toContain('createElement(getComponent("custom-comp"), null, createElement(getComponent("mpx-inline-text"), null, "content"))')
  })

  it('should handle wxs in sub template', () => {
    const input = `
      <wxs module="m1" src="./test.wxs"></wxs>
      <wxs module="m2">
        var a = 1;
        module.exports = { a: a };
      </wxs>
      <template name="wxs-demo">
        <view>{{m1.xxx}}</view>
        <view>{{m2.a}}</view>
      </template>
    `
    const output = templateLoader.call(mockContext, input)
    expect(mockContext.emitError).toHaveBeenCalledTimes(0)

    // Check wxs imports generation
    expect(output).toContain('var m1 = require(')
    expect(output).toContain('var m2 = require(')
    expect(output).not.toContain('\\nvar m1 = require(')
    expect(output).not.toContain('\\nvar m2 = require(')

    // Check wxsContentMap merging with rawResourcePath prefix
    // mockContext.resource is '/test.wxml'
    expect(mockMpx.wxsContentMap['/test.wxml~m2']).toBeDefined()
    expect(mockMpx.wxsContentMap['/test.wxml~m2']).toContain('var a = 1;')
  })
})
