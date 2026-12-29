import AsyncSuspense from '@mpxjs/webpack-plugin/lib/runtime/components/react/dist/mpx-async-suspense'
import { memo, forwardRef, createElement } from 'react'
import { isValidElementType } from 'react-is'
import { error, type as getType } from '@mpxjs/utils'
import { extend } from './utils'

export function getComponent (component, extendOptions, context) {
  component = component?.__esModule ? component.default : component
  if (!component || !isValidElementType(component)) {
    const reason = `Invalid React component type, received ${component === '' ? 'empty string' : getType(component)}.`
    const name = context?.pagePath || context?.componentName || extendOptions?.displayName
    const target = context?.pagePath ? 'page' : 'component'
    const host = context?.hostPath ? ` in host [${context.hostPath}]` : ''
    error(`getComponent: ${target}${name ? ` [${name}]` : ''}${host}: TypeError: ${reason}`)
    if (context?.async) throw new TypeError(`getComponent: ${reason}`)
    return null
  }
  // eslint-disable-next-line
  if (extendOptions && !component.__mpxExtended) {
    extend(component, extendOptions, { __mpxExtended: true })
    const render = (component.type && component.type.render) || component.render
    const displayName = extendOptions.displayName || component.displayName
    if (render && displayName && !render.displayName) {
      render.displayName = displayName
    }
  }
  return component
}

export function getAsyncSuspense (commonProps) {
  const { type, targetName, hostPath, getChildren } = commonProps
  const isPage = type === 'page'
  const loadComponent = () => getChildren().then(res => {
    const context = isPage ? { async: true, pagePath: targetName } : { async: true, hostPath }
    return getComponent(res, { displayName: isPage ? 'MpxPage' : targetName }, context)
  })
  let result
  if (!isPage) {
    result = memo(forwardRef(function (props, ref) {
      return createElement(AsyncSuspense,
        extend({}, commonProps, {
          getChildren: loadComponent,
          innerProps: extend({}, props, { ref })
        })
      )
    }))
  } else {
    result = memo(function (props) {
      return createElement(AsyncSuspense,
        extend({}, commonProps, {
          getChildren: loadComponent,
          innerProps: props
        })
      )
    })
  }
  result.displayName = 'AsyncSuspenseHOC'
  return result
}

export function getLazyPage (getComponent) {
  return function (props) {
    return createElement(getComponent(), props)
  }
}
