import { successHandle, failHandle, resolvePath } from '../../../common/js'
import { parseUrlQuery as parseUrl } from '@mpxjs/utils'
import { nextTick } from '../next-tick'
import { EventChannel } from '../event-channel'

function getBasePath (navigation, url) {
  if (navigation) {
    let state
    try {
      state = navigation.getState()
      return '/' + state.routes[state.index].name
    } catch (error) {
      error.message = `[getBasePath] URL: ${url}\nstate.index: ${state?.index}\n${error.message}`
      throw error
    }
  }
  return '/'
}

let timerId = null
function isLock (navigationHelper, type, options) {
  if (navigationHelper.lastSuccessCallback && navigationHelper.lastFailCallback) {
    const { path } = parseUrl(options.url || '')
    const res = {
      errMsg: `${type}:fail the previous routing event didn't complete`,
      path
    }
    failHandle(res, options.fail, options.complete)
    return true
  }
  clearTimeout(timerId)
  timerId = setTimeout(() => {
    if (navigationHelper.lastSuccessCallback && navigationHelper.lastFailCallback) {
      navigationHelper.lastFailCallback(`${type}:fail timeout ${options.url || ''}`)
      navigationHelper.lastFailCallback = null
    }
  }, 1000)
  return false
}

function registerRouteLock () {
  const navigationHelper = global.__navigationHelper
  if (navigationHelper) {
    navigationHelper.checkRouteLock = isLock
  }
}

// core 初始化时可能先加载 api-proxy，此时 __navigationHelper 尚未创建。
if (global.__navigationHelper) {
  registerRouteLock()
} else {
  nextTick(registerRouteLock)
}

function navigateTo (options = {}) {
  const navigationHelper = global.__navigationHelper
  if (isLock(navigationHelper, 'navigateTo', options)) {
    return
  }
  const navigation = Object.values(global.__mpxPagesMap || {})[0]?.[1]
  if (navigation && navigationHelper) {
    const eventChannel = new EventChannel()
    if (options.events) {
      eventChannel._addListeners(options.events)
    }
    const { path, queryObj } = parseUrl(options.url, true)
    const basePath = getBasePath(navigation, options.url)
    const finalPath = resolvePath(path, basePath).slice(1)

    global.__mpxEventChannel = {
      route: finalPath,
      eventChannel
    }
    navigationHelper.lastSuccessCallback = () => {
      const res = { errMsg: 'navigateTo:ok', eventChannel }
      successHandle(res, options.success, options.complete)
    }
    navigationHelper.lastFailCallback = (msg) => {
      const res = { errMsg: `navigateTo:fail ${msg}` }
      failHandle(res, options.fail, options.complete)
    }
    navigation.push(finalPath, queryObj)
  }
}

function redirectTo (options = {}) {
  const navigation = Object.values(global.__mpxPagesMap || {})[0]?.[1]
  const navigationHelper = global.__navigationHelper
  if (isLock(navigationHelper, 'redirectTo', options)) {
    return
  }
  if (navigation && navigationHelper) {
    const { path, queryObj } = parseUrl(options.url, true)
    const basePath = getBasePath(navigation, options.url)
    const finalPath = resolvePath(path, basePath).slice(1)
    navigationHelper.lastSuccessCallback = () => {
      const res = { errMsg: 'redirectTo:ok' }
      successHandle(res, options.success, options.complete)
    }
    navigationHelper.lastFailCallback = (msg) => {
      const res = { errMsg: `redirectTo:fail ${msg}` }
      failHandle(res, options.fail, options.complete)
    }
    navigation.replace(finalPath, queryObj)
  }
}

function navigateBack (options = {}) {
  const navigation = Object.values(global.__mpxPagesMap || {})[0]?.[1]
  const navigationHelper = global.__navigationHelper
  if (isLock(navigationHelper, 'navigateBack', options)) {
    return
  }
  if (navigation && navigationHelper) {
    const delta = options.delta || 1
    const routeLength = navigation.getState().routes.length
    navigationHelper.lastSuccessCallback = () => {
      const res = { errMsg: 'navigateBack:ok' }
      successHandle(res, options.success, options.complete)
    }
    navigationHelper.lastFailCallback = (msg) => {
      const res = { errMsg: `navigateBack:fail ${msg}` }
      failHandle(res, options.fail, options.complete)
    }
    if (delta >= routeLength && global.__mpx?.config.rnConfig.onAppBack?.(delta - routeLength + 1)) {
      nextTick(() => {
        if (navigationHelper.lastSuccessCallback) {
          navigationHelper.lastSuccessCallback()
          navigationHelper.lastSuccessCallback = null
        }
      })
    } else {
      navigation.pop(delta)
    }
  }
}

function reLaunch (options = {}) {
  const navigation = Object.values(global.__mpxPagesMap || {})[0]?.[1]
  const navigationHelper = global.__navigationHelper
  if (isLock(navigationHelper, 'reLaunch', options)) {
    return
  }
  if (navigation && navigationHelper) {
    const { path, queryObj } = parseUrl(options.url, true)
    const basePath = getBasePath(navigation, options.url)
    const finalPath = resolvePath(path, basePath).slice(1)
    navigationHelper.lastSuccessCallback = () => {
      const res = { errMsg: 'redirectTo:ok' }
      successHandle(res, options.success, options.complete)
    }
    navigationHelper.lastFailCallback = (msg) => {
      const res = { errMsg: `redirectTo:fail ${msg}` }
      failHandle(res, options.fail, options.complete)
    }
    navigation.reset({
      index: 0,
      routes: [
        {
          name: finalPath,
          params: queryObj
        }
      ]
    })
  }
}

function switchTab () {

}

export {
  redirectTo,
  navigateTo,
  navigateBack,
  reLaunch,
  switchTab
}
