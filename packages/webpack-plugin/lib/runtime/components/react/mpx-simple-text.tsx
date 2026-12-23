import { Text, TextStyle, TextProps } from 'react-native'
import { JSX, createElement, useContext } from 'react'
import useInnerProps from './getInnerListeners'
import { extendObject, getDefaultAllowFontScaling, wrapChildren, useMergedTextStyle, isStringChildren, transformBoxSizing, splitStyle, isBoxSizingAffectingStyle, resolveTextFontSizePercentStyle, resolveFontFamilyFallback, resolveTextLineHeightPercentStyle } from './utils'
import * as perf from '@mpxjs/perf'
import { TextPassThroughContext } from './context'

const SimpleText = (props: TextProps): JSX.Element => {
  let idTotal = -1
  if (__mpx_perf_framework__) idTotal = perf.scopeStart('simple-text:render')

  // ───── style 阶段 ─────
  let idStyle = -1
  if (__mpx_perf_framework__) idStyle = perf.scopeStart('simple-text:render:style')
  let hasBoxSizingAffectingStyle = false
  const { textStyle } = splitStyle(props.style as TextStyle | undefined, (key) => {
    if (!hasBoxSizingAffectingStyle && isBoxSizingAffectingStyle(key)) {
      hasBoxSizingAffectingStyle = true
    }
  })
  const inheritedStyle = useContext(TextPassThroughContext)
  const resolvedTextStyle = resolveTextFontSizePercentStyle(textStyle, inheritedStyle)
  const childTextStyle = resolvedTextStyle && !isStringChildren(props.children) ? resolvedTextStyle : undefined
  const textPassThrough = useMergedTextStyle(inheritedStyle, childTextStyle)

  const mergedStyle = inheritedStyle || props.style
    ? extendObject({}, inheritedStyle, props.style, resolvedTextStyle) as TextStyle
    : undefined
  if (mergedStyle) {
    resolveFontFamilyFallback(mergedStyle)
    resolveTextLineHeightPercentStyle(mergedStyle, inheritedStyle)
    if (hasBoxSizingAffectingStyle) transformBoxSizing(mergedStyle as Record<string, any>)
  }
  if (__mpx_perf_framework__) perf.scopeEnd(idStyle)

  // ───── innerProps 阶段 ─────
  let idInnerProps = -1
  if (__mpx_perf_framework__) idInnerProps = perf.scopeStart('simple-text:render:innerProps')
  const innerProps = useInnerProps(
    extendObject(
      {},
      props,
      {
        allowFontScaling: props.allowFontScaling ?? getDefaultAllowFontScaling(),
        style: mergedStyle
      }
    )
  )
  if (__mpx_perf_framework__) perf.scopeEnd(idInnerProps)

  // ───── createElement 阶段 ─────
  let idCreate = -1
  if (__mpx_perf_framework__) idCreate = perf.scopeStart('simple-text:render:createElement')
  const result = createElement(Text, innerProps, wrapChildren(
    props.children,
    {
      hasVarDec: false,
      textPassThrough
    }
  ))
  if (__mpx_perf_framework__) perf.scopeEnd(idCreate)

  if (__mpx_perf_framework__) perf.scopeEnd(idTotal)
  return result
}

SimpleText.displayName = 'MpxSimpleText'

export default SimpleText
