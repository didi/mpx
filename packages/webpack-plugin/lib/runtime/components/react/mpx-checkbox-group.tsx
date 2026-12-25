/**
 * ✔ bindchange
 */
import {
  JSX,
  useRef,
  forwardRef,
  ReactNode,
  useContext,
  useMemo,
  useEffect,
  createElement
} from 'react'
import {
  View,
  NativeSyntheticEvent,
  ViewStyle
} from 'react-native'
import { warn } from '@mpxjs/utils'
import { FormContext, FormFieldValue, CheckboxGroupContext, GroupValue } from './context'
import useInnerProps, { getCustomEvent } from './getInnerListeners'
import { useLayout, useTransformStyle, wrapChildren, extendObject, splitStyle, useTextPassThrough, useNodesRef, HandlerRef } from './utils'
import Portal from './mpx-portal'

export interface CheckboxGroupProps {
  name: string
  style?: ViewStyle & Record<string, any>
  'enable-offset'?: boolean
  'enable-var'?: boolean | 'use'
  'enable-text-pass-through'?: boolean
  'parent-width'?: number
  'parent-height'?: number
  children: ReactNode
  bindchange?: (evt: NativeSyntheticEvent<TouchEvent> | unknown) => void
}

const CheckboxGroup = forwardRef<
  HandlerRef<View, CheckboxGroupProps>,
  CheckboxGroupProps
>((props, ref): JSX.Element => {
  const propsRef = useRef({} as CheckboxGroupProps)
  propsRef.current = props
  const {
    style = {},
    'enable-var': enableVar,
    'enable-text-pass-through': enableTextPassThrough,
    'parent-width': parentWidth,
    'parent-height': parentHeight
  } = props

  const formContext = useContext(FormContext)

  let formValuesMap: Map<string, FormFieldValue> | undefined

  if (formContext) {
    formValuesMap = formContext.formValuesMap
  }

  const groupValue: GroupValue = useRef({}).current

  const defaultStyle = {
    flexDirection: 'row',
    flexWrap: 'wrap'
  }

  const {
    hasPositionFixed,
    hasSelfPercent,
    normalStyle,
    hasVarDec,
    varContext,
    setWidth,
    setHeight
  } = useTransformStyle(style, { enableVar, parentWidth, parentHeight, defaultStyle })

  const { textStyle, backgroundStyle, innerStyle } = splitStyle(normalStyle)
  const textPassThrough = useTextPassThrough(textStyle, enableTextPassThrough)

  if (backgroundStyle) {
    warn('CheckboxGroup does not support background image-related styles!')
  }

  const nodeRef = useRef(null)

  useNodesRef(props, ref, nodeRef, { style: normalStyle })

  const { layoutRef, layoutStyle, layoutProps } = useLayout({ props, hasSelfPercent, setWidth, setHeight, nodeRef })

  const getValue = (): string[] => {
    const arr: string[] = []
    for (const key in groupValue) {
      if (groupValue[key].checked) {
        arr.push(key)
      }
    }
    return arr
  }

  const resetValue = () => {
    Object.keys(groupValue).forEach((key) => {
      groupValue[key].checked = false
      groupValue[key].setValue(false)
    })
  }

  if (formValuesMap) {
    if (!props.name) {
      warn('If a form component is used, the name attribute is required.')
    } else {
      formValuesMap.set(props.name, { getValue, resetValue })
    }
  }

  useEffect(() => {
    return () => {
      if (formValuesMap && props.name) {
        formValuesMap.delete(props.name)
      }
    }
  }, [])

  const innerProps = useInnerProps(
    extendObject(
      {},
      props,
      layoutProps,
      {
        ref: nodeRef,
        style: extendObject({}, innerStyle, layoutStyle)
      }
    ),
    [
      'name',
      'bindchange'
    ],
    {
      layoutRef
    }
  )

  const contextValue = useMemo(() => {
    const notifyChange = (
      evt: NativeSyntheticEvent<TouchEvent>
    ) => {
      const { bindchange } = propsRef.current
      bindchange &&
        bindchange(
          getCustomEvent(
            'change',
            evt,
            {
              layoutRef,
              detail: {
                value: getValue()
              }
            },
            propsRef.current
          )
        )
    }
    return {
      groupValue,
      notifyChange
    }
  }, [])

  const finalComponent = createElement(
    View,
    innerProps,
    createElement(
      CheckboxGroupContext.Provider,
      { value: contextValue },
      wrapChildren(
        props.children,
        {
          hasVarDec,
          varContext,
          textPassThrough
        }
      )
    )
  )

  if (hasPositionFixed) {
    return createElement(Portal, null, finalComponent)
  }

  return finalComponent
})

CheckboxGroup.displayName = 'MpxCheckboxGroup'

export default CheckboxGroup
