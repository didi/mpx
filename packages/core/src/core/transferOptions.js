import { mergeInjectedMixins } from './injectMixins'
import mergeOptions from './mergeOptions'
import { getConvertMode } from '../convertor/getConvertMode'
import { warn, findItem } from '@mpxjs/utils'

export default function transferOptions (options, type, needConvert = true) {
  const moduleId = global._id
  if (moduleId === undefined && global.currentModuleId !== undefined) {
    throw new Error('[Mpx runtime error] Legacy compiler output detected. Align the versions of @mpxjs/webpack-plugin and @mpxjs/core and rebuild.')
  }

  let currentInject
  if (global._i && global._i.id === moduleId) {
    currentInject = global._i
  } else {
    currentInject = {
      id: moduleId
    }
  }
  // 文件编译路径
  options.mpxFileResource = global.currentResource || moduleId
  // 注入全局写入的mixins，原生模式下不进行注入
  if (!options.__nativeRender__) {
    options = mergeInjectedMixins(options, type)
  }
  if (currentInject && currentInject.pr) {
    // 编译属性注入
    options.properties = Object.assign({}, currentInject.pr, options.properties)
  }
  if (currentInject && currentInject.c) {
    // 编译计算属性注入
    options.computed = Object.assign({}, currentInject.c, options.computed)
  }
  if (currentInject && currentInject.m) {
    // 编译methods注入
    options.methods = Object.assign({}, currentInject.m, options.methods)
  }
  if (currentInject && currentInject.o) {
    // 编译options注入,优先微信中的单独配置
    options.options = Object.assign({}, currentInject.o, options.options)
  }
  if (currentInject && currentInject.e) {
    options.mixins = options.mixins || []
    // 驱动层视作用户本地逻辑，作为最后的mixin来执行
    options.mixins.push(currentInject.e)
  }
  // 转换mode
  options.mpxConvertMode = options.mpxConvertMode || getConvertMode(global._m)
  const rawOptions = mergeOptions(options, type, needConvert)

  if (currentInject && currentInject.k) {
    const computedKeys = Object.keys(rawOptions.computed || {})
    // 头条和百度小程序由于props传递为异步操作，通过props向子组件传递computed数据时，子组件无法在初始时(created/attached)获取到computed数据，如需进一步处理数据建议通过watch获取
    currentInject.k.forEach(key => {
      if (findItem(computedKeys, key)) {
        warn(`由于平台机制原因，子组件无法在初始时(created/attached)获取到通过props传递的计算属性[${key}]，该问题一般不影响渲染，如需进一步处理数据建议通过watch获取。`, global.currentResource)
      }
    })
  }
  return {
    rawOptions,
    currentInject
  }
}
