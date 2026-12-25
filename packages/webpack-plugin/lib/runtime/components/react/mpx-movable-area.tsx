/**
 * ✘ scale-area
 */

import { View } from 'react-native'
import { JSX, forwardRef, ReactNode, useRef, useMemo, createElement } from 'react'
import { warn } from '@mpxjs/utils'
import useInnerProps from './getInnerListeners'
import { MovableAreaContext } from './context'
import { useTransformStyle, wrapChildren, useLayout, extendObject, splitStyle, useTextPassThrough, useNodesRef, HandlerRef } from './utils'
import Portal from './mpx-portal'

interface MovableAreaProps {
  style?: Record<string, any>
  children: ReactNode
  width?: number
  height?: number
  'enable-offset'?: boolean
  'enable-var'?: boolean | 'use'
  'enable-text-pass-through'?: boolean
  'parent-width'?: number
  'parent-height'?: number
}

const _MovableArea = forwardRef<HandlerRef<View, MovableAreaProps>, MovableAreaProps>((props: MovableAreaProps, ref): JSX.Element => {
  const {
    style = {},
    'enable-var': enableVar,
    'enable-text-pass-through': enableTextPassThrough,
    'parent-width': parentWidth,
    'parent-height': parentHeight
  } = props

  const {
    hasSelfPercent,
    normalStyle,
    hasVarDec,
    varContext,
    hasPositionFixed,
    setWidth,
    setHeight
  } = useTransformStyle(style, { enableVar, parentWidth, parentHeight })

  const { textStyle, backgroundStyle, innerStyle } = splitStyle(normalStyle)
  const textPassThrough = useTextPassThrough(textStyle, enableTextPassThrough)

  if (backgroundStyle) {
    warn('MovableArea does not support background image-related styles!')
  }

  const movableViewRef = useRef(null)
  useNodesRef(props, ref, movableViewRef, {
    style: normalStyle
  })

  const contextValue = useMemo(() => ({
    height: normalStyle.height || 10,
    width: normalStyle.width || 10
  }), [normalStyle.width, normalStyle.height])

  const { layoutRef, layoutStyle, layoutProps } = useLayout({ props, hasSelfPercent, setWidth, setHeight, nodeRef: movableViewRef })

  const innerProps = useInnerProps(
    extendObject(
      {},
      props,
      layoutProps,
      {
        style: extendObject({ height: contextValue.height, width: contextValue.width }, innerStyle, layoutStyle),
        ref: movableViewRef
      }
    ),
    [],
    { layoutRef }
  )

  let movableComponent: JSX.Element = createElement(MovableAreaContext.Provider, { value: contextValue }, createElement(
    View,
    innerProps,
    wrapChildren(
      props.children,
      {
        hasVarDec,
        varContext,
        textPassThrough
      }
    )
  ))
  if (hasPositionFixed) {
    movableComponent = createElement(Portal, null, movableComponent)
  }
  return movableComponent
})

_MovableArea.displayName = 'MpxMovableArea'

export default _MovableArea
