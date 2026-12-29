import { type, noop, isObject } from './base'
import { warn } from './log'

const hasOwnProperty = Object.prototype.hasOwnProperty

const extend = Object.assign

function hasOwn (obj, key) {
  return isObject(obj) && hasOwnProperty.call(obj, key)
}

function defineUnsupportedProps (resObj, props) {
  const defineProps = {}
  props.forEach((item) => {
    defineProps[item] = {
      get () {
        warn(`The ${item} attribute is not supported in ${__mpx_mode__} environment`, '@mpxjs/api-proxy')
        return null
      },
      set: noop
    }
  })
  Object.defineProperties(resObj, defineProps)
}

function isPlainObject (value) {
  if (value === null || typeof value !== 'object' || type(value) !== 'Object') return false
  const proto = Object.getPrototypeOf(value)
  if (proto === null) return true
  // 处理支付宝接口返回数据对象的__proto__与js中创建对象的__proto__不一致的问题，判断value.__proto__.__proto__ === null时也认为是plainObject
  const innerProto = Object.getPrototypeOf(proto)
  if (proto === Object.prototype || innerProto === null) return true
  // issue #644
  const observeClassInstance = mpxGlobal.__mpx?.config.observeClassInstance
  if (observeClassInstance) {
    if (Array.isArray(observeClassInstance)) {
      for (let i = 0; i < observeClassInstance.length; i++) {
        if (proto === observeClassInstance[i].prototype) return true
      }
    } else {
      return true
    }
  }
  return false
}

// 浅比较两个对象的可枚举自有 key：
// 长度相同且每个 key 引用相等才认为相等。适合比较 Object.assign 浅合并产物，
// 不需要 diffAndCloneA 的递归 clone（调用方只用 boolean 决定是否替换 ref 时尤其合适）。
function shallowEqual (a, b) {
  if (a === b) return true
  if (!isObject(a) || !isObject(b)) return false
  const ak = Object.keys(a)
  if (ak.length !== Object.keys(b).length) return false
  for (let i = 0; i < ak.length; i++) {
    const k = ak[i]
    if (!hasOwn(b, k) || a[k] !== b[k]) return false
  }
  return true
}

// 只判断是否有差异，命中即返回，不克隆或收集差异路径。
function deepDiff (a, b) {
  if (a === b) return false
  if (!isObject(a) || !isObject(b)) return true
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return true
    for (let i = 0; i < a.length; i++) {
      if (deepDiff(a[i], b[i])) return true
    }
    return false
  }
  if (isPlainObject(a)) {
    if (type(b) !== 'Object') return true
    const keys = Object.keys(a)
    if (keys.length !== Object.keys(b).length) return true
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]
      if (!hasOwn(b, key) || deepDiff(a[key], b[key])) return true
    }
    return false
  }
  if (a instanceof Date) return type(b) !== 'Date' || +a !== +b
  if (a instanceof RegExp) return type(b) !== 'RegExp' || '' + a !== '' + b
  return true
}

function diffAndCloneA (a, b) {
  let diffData = null
  let curPath = ''
  let diff = false

  function deepDiffAndCloneA (a, b, currentDiff, bIsEmpty) {
    const setDiff = (val) => {
      if (val && !currentDiff) {
        currentDiff = val
        if (curPath) {
          diffData = diffData || {}
          diffData[curPath] = clone
        }
      }
    }
    let clone = a
    setDiff(bIsEmpty)
    if (typeof a !== 'object' || a === null) {
      setDiff(a !== b)
    } else {
      const toString = Object.prototype.toString
      const className = toString.call(a)
      const sameClass = className === toString.call(b)
      let length
      let lastPath
      if (isPlainObject(a)) {
        const keys = Object.keys(a)
        length = keys.length
        clone = {}
        setDiff(!sameClass || length < Object.keys(b).length || !Object.keys(b).every((key) => hasOwn(a, key)))
        lastPath = curPath
        for (let i = 0; i < length; i++) {
          const key = keys[i]
          curPath += `.${key}`
          clone[key] = deepDiffAndCloneA(a[key], sameClass ? b[key] : undefined, currentDiff, !(sameClass && hasOwn(b, key)))
          curPath = lastPath
        }
        // 继承原始对象的freeze/seal/preventExtensions操作
        if (Object.isFrozen(a)) {
          Object.freeze(clone)
        } else if (Object.isSealed(a)) {
          Object.seal(clone)
        } else if (!Object.isExtensible(a)) {
          Object.preventExtensions(clone)
        }
      } else if (Array.isArray(a)) {
        length = a.length
        clone = []
        setDiff(!sameClass || length < b.length)
        lastPath = curPath
        for (let i = 0; i < length; i++) {
          curPath += `[${i}]`
          clone[i] = deepDiffAndCloneA(a[i], sameClass ? b[i] : undefined, currentDiff, !(sameClass && i < b.length))
          curPath = lastPath
        }
        // 继承原始数组的freeze/seal/preventExtensions操作
        if (Object.isFrozen(a)) {
          Object.freeze(clone)
        } else if (Object.isSealed(a)) {
          Object.seal(clone)
        } else if (!Object.isExtensible(a)) {
          Object.preventExtensions(clone)
        }
      } else if (a instanceof RegExp) {
        setDiff(!sameClass || '' + a !== '' + b)
      } else if (a instanceof Date) {
        setDiff(!sameClass || +a !== +b)
      } else {
        setDiff(!sameClass || a !== b)
      }
    }
    if (currentDiff) {
      diff = currentDiff
    }
    return clone
  }

  return {
    clone: deepDiffAndCloneA(a, b, diff),
    diff,
    diffData
  }
}

function proxy (target, source, keys, readonly, onConflict) {
  if (!mpxGlobal.__mpx) {
    console.warn('[Mpx utils warn]: Can not find "global.__mpx", "proxy" may encounter some potential problems!')
  }
  // source 为函数时视为 getter：每次读/写都 resolve 出当前对象（如 props 每次 render 传入的新字面量）
  const resolveSource = typeof source === 'function'
    ? source
    : function resolveSource () {
      return source
    }
  if (!keys) {
    const src = resolveSource()
    keys = (src != null && typeof src === 'object') ? Object.keys(src) : []
  }
  keys.forEach((key) => {
    const descriptor = {
      get () {
        const src = resolveSource()
        if (src == null || typeof src !== 'object') return
        const val = src[key]
        if (mpxGlobal.__mpx) {
          return !mpxGlobal.__mpx.isReactive(src) && mpxGlobal.__mpx.isRef(val) ? val.value : val
        } else {
          return val
        }
      },
      configurable: true,
      enumerable: true
    }
    descriptor.set = readonly
      ? noop
      : function (val) {
        const src = resolveSource()
        if (src == null || typeof src !== 'object') return
        if (mpxGlobal.__mpx) {
          const isRef = mpxGlobal.__mpx.isRef
          // 对reactive对象代理时不需要处理ref解包
          if (!mpxGlobal.__mpx.isReactive(src)) {
            const oldVal = src[key]
            if (isRef(oldVal) && !isRef(val)) {
              oldVal.value = val
              return
            }
          }
        }
        src[key] = val
      }
    if (onConflict) {
      if (key in target) {
        if (onConflict(key) === false) return
      }
    }
    Object.defineProperty(target, key, descriptor)
  })
  return target
}

function spreadProp (obj, key) {
  if (hasOwn(obj, key)) {
    const temp = obj[key]
    delete obj[key]
    Object.assign(obj, temp)
  }
  return obj
}

// 包含原型链上属性keys
function enumerableKeys (obj) {
  const keys = []
  for (const key in obj) {
    keys.push(key)
  }
  return keys
}

function processUndefined (obj) {
  const result = {}
  for (const key in obj) {
    if (hasOwn(obj, key)) {
      if (obj[key] !== undefined) {
        result[key] = obj[key]
      } else {
        result[key] = ''
      }
    }
  }
  return result
}

export {
  hasOwn,
  defineUnsupportedProps,
  extend,
  isPlainObject,
  shallowEqual,
  deepDiff,
  diffAndCloneA,
  proxy,
  spreadProp,
  enumerableKeys,
  processUndefined
}
