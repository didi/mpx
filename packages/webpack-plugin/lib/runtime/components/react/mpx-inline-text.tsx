import { Text, TextProps } from 'react-native'
import { JSX, createElement, useContext } from 'react'

import { extendObject, getDefaultAllowFontScaling, resolveFontFamilyFallback, resolveTextLineHeightPercentStyle } from './utils'
import { TextPassThroughContext } from './context'

const InlineText = (props: TextProps): JSX.Element => {
  const inheritedStyle = useContext(TextPassThroughContext)
  // inline-text 只包裹裸文本，消费继承文本样式中的相对 lineHeight，不处理本地样式。
  const mergedStyle = inheritedStyle && extendObject({}, inheritedStyle)
  if (mergedStyle) {
    resolveFontFamilyFallback(mergedStyle)
    resolveTextLineHeightPercentStyle(mergedStyle)
  }

  return createElement(Text, extendObject({}, props, {
    allowFontScaling: props.allowFontScaling ?? getDefaultAllowFontScaling(),
    style: mergedStyle
  }), props.children)
}

InlineText.displayName = 'MpxInlineText'

export default InlineText
