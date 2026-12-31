import { hasOwn, dash2hump, error, warn } from '@mpxjs/utils'
import { useMemo, useRef, useEffect } from 'react'
import {
  Easing,
  makeMutable,
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  cancelAnimation
} from 'react-native-reanimated'
import {
  easingKey,
  transitionSupportedProperty,
  transformInitial,
  cubicBezierExp,
  secondRegExp,
  percentExp,
  getTransformObj,
  getUnit,
  getInitialVal,
  getTransitionValue,
  getAnimation,
  isTransform
} from './utils'
import { parseValues, useRunOnJSCallback } from '../utils'
import type { SharedValue, AnimatableValue, EasingFunction } from 'react-native-reanimated'
import type { TransformsStyle } from 'react-native'
import type { ExtendedViewStyle } from '../types/common'
import type { AnimationHooksPropsType, TransitionMap, TimingFunction } from './utils'

type AnimationDataType = {
  property?: string
  duration?: number
  delay?: number
  easing: EasingFunction
}
const propName = {
  transition: '',
  transitionDuration: 'duration',
  transitionProperty: 'property',
  transitionTimingFunction: 'easing',
  transitionDelay: 'delay'
}
const behaviorExp = /^(allow-discrete|normal)$/
const defaultValueExp = /^(inherit|initial|revert|revert-layer|unset)$/
const timingFunctionExp = /^(step-start|step-end|steps)/
// cubic-bezier 参数解析
function getBezierParams (str: string) {
  // ease 0.25, 0.1, 0.25, 1.0
  return str.match(cubicBezierExp)?.[1]?.split(',').map(item => +item)
}
// 解析 transition-prop
function parseTransitionSingleProp (vals: string[], property: string) {
  let setDuration = false
  property = propName[property as keyof typeof propName]
  return vals.map(val => {
    // transition-property all
    if (val === 'all') {
      error('[Mpx runtime error]: the value of transition-property is not supported \'all\'')
      return undefined
    }
    // behavior
    if (behaviorExp.test(val)) {
      error('[Mpx runtime error]: transition-behavior is not supported')
      return undefined
    }
    // global values
    if (defaultValueExp.test(val)) {
      error('[Mpx runtime error]: global values is not supported')
      return undefined
    }
    if (timingFunctionExp.test(val)) {
      error('[Mpx runtime error]: the timingFunction in step-start,step-end,steps() is not supported')
      return undefined
    }
    // timingFunction
    if (Object.keys(easingKey).includes(val) || cubicBezierExp.test(val)) {
      const bezierParams = getBezierParams(val)
      return {
        easing: bezierParams?.length ? Easing.bezier(bezierParams[0], bezierParams[1], bezierParams[2], bezierParams[3]) : easingKey[val as TimingFunction] || Easing.inOut(Easing.ease)
      }
    }
    // duration & delay
    if (secondRegExp.test(val)) {
      const newProperty = property || (!setDuration ? 'duration' : 'delay')
      setDuration = true
      // console.log('parseTransitionSingleProp val=', val, property, setDuration)
      return {
        [newProperty]: getUnit(val)
      }
    }
    // property
    return {
      property: dash2hump(val)
    }
  }).filter(item => item !== undefined)
}
// transition 解析
function parseTransitionStyle (originalStyle: ExtendedViewStyle) {
  let transitionData: AnimationDataType[] = []
  let propertyCount = 0
  Object.entries(originalStyle).filter(arr => arr[0].includes('transition')).forEach(([prop, value]) => {
    if (value === undefined || value === null) return
    if (prop === 'transition') {
      const vals = parseValues(value, ',').map(item => {
        return parseTransitionSingleProp(parseValues(item), prop).reduce((map, subItem) => {
          return Object.assign(map, subItem)
        }, {} as AnimationDataType)
      })
      // 简写按索引合并，仅在提供了新的属性时扩展已有属性列表。
      if (vals.length > propertyCount && vals.some(item => item.property)) propertyCount = vals.length
      if (transitionData.length) {
        transitionData = (vals.length > transitionData.length ? vals : transitionData).map((transitionItem, i) => {
          const valItem = vals[i] || {}
          const current = transitionData[i] || {}
          // console.log('parseTransitionStyle current=', current)
          // console.log('parseTransitionStyle valItem=', valItem)
          // console.log('parseTransitionStyle mergeObj=', Object.assign({}, current, valItem))
          return Object.assign({}, current, valItem)
        })
        // console.log(`parseTransitionStyle ${prop}=${value}, transitionData=`, transitionData)
      } else {
        transitionData = vals
      }
    } else {
      // transitionDuration transitionDelay 支持 0
      const isZeroTime = value === 0 && (prop === 'transitionDuration' || prop === 'transitionDelay')
      const vals = parseTransitionSingleProp(isZeroTime ? ['0s'] : parseValues(value, ','), prop)
      if (prop === 'transitionProperty' && vals.length) propertyCount = vals.length
      // console.log(`parseTransitionStyle ${prop}=${value}  formatVal=`, vals)
      // formatVal [{"property": "transform"}, {"property": "marginLeft"}]
      if (transitionData.length) {
        transitionData = (vals.length > transitionData.length ? vals : transitionData).map((transitionItem, i) => {
          const valItem = vals[i] || vals[vals.length - 1]
          const current = transitionData[i] || transitionData[transitionData.length - 1]
          // console.log('parseTransitionStyle current=', current)
          // console.log('parseTransitionStyle valItem=', valItem)
          // console.log('parseTransitionStyle mergeObj=', Object.assign({}, current, valItem))
          return Object.assign({}, current, valItem)
        })
        // console.log(`parseTransitionStyle ${prop}=${value}, transitionData=`, transitionData)
      } else {
        transitionData = vals as AnimationDataType[]
      }
      // transitionData.push(...vals)
    }
  })
  // 合并时会复用末项，截断多余的时序，避免覆盖最后一个属性。
  if (transitionData.length > propertyCount) transitionData.length = propertyCount
  // 从style 中解析的动画数据，结构如下：
  // transitionMap= {"marginLeft": {"delay": 0, "duration": 3000, "easing": []}, "transform": {"delay": 0, "duration": 3000, "easing": []}}
  const transitionMap = transitionData.reduce((acc, cur) => {
    const { property = '', duration = 0, delay = 0, easing = Easing.inOut(Easing.ease) } = cur
    // transform 子函数仅允许通过 transform 声明参与过渡
    if (isTransform(property)) return acc
    if ((property === 'transform' || hasOwn(transitionSupportedProperty, property)) && duration >= 0) {
      acc[property] = {
        duration,
        delay,
        easing
      }
    }
    return acc
  }, {} as TransitionMap)
  // console.log(`parseTransitionStyle transitionMap=`, transitionMap)
  return transitionMap
}

const transitionKeys = ['transition', 'transitionDuration', 'transitionTimingFunction', 'transitionDelay', 'transitionProperty'] as const

function getTransitionPropertyKeys (map: TransitionMap): string {
  return Object.keys(map).sort().join(',')
}

export default function useTransitionHooks<T, P> (props: AnimationHooksPropsType) {
  // console.log(`useTransitionHooks, props=`, props)
  const { style: originalStyle = {}, transitionend } = props
  const originalTransform = originalStyle.transform
  const lastStyleRef = useRef(originalStyle)
  // transition 时序属性动态更新追踪
  const lastTransitionStyleRef = useRef<Record<string, any>>(
    transitionKeys.reduce((acc, key) => { acc[key] = originalStyle[key]; return acc }, {} as Record<string, any>)
  )
  const prevTransitionMapRef = useRef<TransitionMap | null>(null)
  // ** 从 style 中获取动画数据(支持动态更新 transitionDuration/transitionDelay/transitionTimingFunction)
  const transitionMap = useMemo(() => {
    const prevStyle = lastTransitionStyleRef.current
    // 检测 transition 时序属性是否变化并更新
    let hasChanged = false
    transitionKeys.forEach(key => {
      if (prevStyle[key] !== originalStyle[key]) {
        hasChanged = true
        prevStyle[key] = originalStyle[key]
      }
    })
    // 时序属性未变化且非首次计算，跳过重新解析
    if (!hasChanged && prevTransitionMapRef.current) {
      return prevTransitionMapRef.current
    }
    const newTransitionMap = parseTransitionStyle(originalStyle)
    if (!prevTransitionMapRef.current) {
      // 首次计算
      prevTransitionMapRef.current = newTransitionMap
      return newTransitionMap
    }
    // 检测 transitionProperty 是否变化，变化时直接返回上一次的 transitionMap
    if (getTransitionPropertyKeys(newTransitionMap) !== getTransitionPropertyKeys(prevTransitionMapRef.current)) {
      error('[Mpx runtime error]: dynamic setting transitionProperty is not supported')
      return prevTransitionMapRef.current
    }
    prevTransitionMapRef.current = newTransitionMap
    return newTransitionMap
  }, [originalStyle])
  // ** style prop sharedValue  interpolateOutput: SharedValue<InterpolateOutput>
  const { shareValMap, animatedKeys, animatedStyleKeys } = useMemo(() => {
    // 记录需要执行动画的 propName
    const animatedKeys = [] as string[]
    // 有动画样式的 style key(useAnimatedStyle使用)
    const animatedStyleKeys = [] as (string|string[])[]
    const transforms = [] as string[]
    const shareValMap = Object.keys(transitionMap).reduce((valMap, property) => {
      // const { property } = transition || {}
      if (property === 'transform') {
        Object.keys(originalStyle.transform ? getTransformObj(originalStyle.transform!) : transformInitial).forEach((key) => {
          // perspective matrix 等 transform 属性保留原始样式，不参与动画追踪
          if (!isTransform(key)) return
          const defaultVal = getInitialVal(originalStyle, key)
          // console.log(`shareValMap property=${key} defaultVal=${defaultVal}`)
          valMap[key] = makeMutable(defaultVal)
          animatedKeys.push(key)
          transforms.push(key)
        })
      } else if (hasOwn(transitionSupportedProperty, property)) {
        const defaultVal = getTransitionValue(originalStyle, property)
        // console.log(`shareValMap property=${property} defaultVal=${defaultVal}`)
        valMap[property] = makeMutable(defaultVal)
        animatedKeys.push(property)
        animatedStyleKeys.push(property)
      }
      // console.log('shareValMap = ', valMap)
      return valMap
    }, {} as { [propName: keyof ExtendedViewStyle]: SharedValue<string|number|undefined> })
    if (transforms.length) animatedStyleKeys.push(transforms)
    return {
      shareValMap,
      animatedKeys,
      animatedStyleKeys
    }
  }, [])
  const runOnJSCallbackRef = useRef({})
  const runOnJSCallback = useRunOnJSCallback(runOnJSCallbackRef)
  // 根据 animation action 创建&驱动动画
  function createAnimation (lastStyle: ExtendedViewStyle) {
    let transformTransitionendDone = false
    animatedKeys.forEach(key => {
      let toVal = getTransitionValue(originalStyle, key)
      // 目标不变时保留原过渡（包括延迟阶段），新时序在下次目标变化时生效。
      if (toVal === getTransitionValue(lastStyle, key)) return

      const isTransformKey = isTransform(key)
      const shareVal = shareValMap[key].value
      const { delay = 0, duration, easing } = transitionMap[isTransformKey ? 'transform' : key]
      // 无过渡、无法插值或新目标等于当前帧时，取消旧动画并直接更新。
      if (
        (duration === 0 && delay === 0) ||
        toVal === undefined || shareVal === undefined ||
        toVal === 'auto' || shareVal === 'auto' || shareVal === toVal
      ) {
        cancelAnimation(shareValMap[key])
        shareValMap[key].value = toVal
        return
      }
      if (percentExp.test(`${toVal}`) && !percentExp.test(shareVal as string) && !isNaN(+shareVal)) {
        // 获取到的toVal为百分比格式化shareValMap为百分比
        shareValMap[key].value = `${shareVal as number * 100}%`
      } else if (percentExp.test(shareVal as string) && !percentExp.test(toVal as string) && !isNaN(+toVal)) {
        // 初始值为百分比则格式化toVal为百分比
        toVal = `${toVal * 100}%`
      } else if (typeof toVal !== typeof shareVal) {
        // 动画起始值和终态值类型不一致报错提示一下
        warn(`[Mpx runtime error]: Value types of property ${key} must be consistent during the animation`)
      }
      // console.log(`key=${key} oldVal=${shareValMap[key].value} newVal=${toVal}`)
      // console.log('animationOptions=', { delay, duration, easing })
      let callback
      if (transitionend && (!isTransformKey || !transformTransitionendDone)) {
        runOnJSCallbackRef.current = {
          animationCallback: (duration: number, finished: boolean, current?: AnimatableValue) => {
            transitionend(finished, current, duration)
          }
        }
        callback = (finished?: boolean, current?: AnimatableValue) => {
          'worklet'
          // 动画结束后设置下一次transformOrigin
          if (finished) {
            runOnJS(runOnJSCallback)('animationCallback', duration, finished, current)
          }
        }
      }
      const animation = getAnimation({ key, value: toVal! }, { delay, duration, easing }, callback)
      // Todo transform 有多个属性时也仅执行一次 transitionend（对齐wx）
      if (isTransformKey) {
        transformTransitionendDone = true
      }
      shareValMap[key].value = animation
      // console.log(`useTransitionHooks, ${key}=`, animation)
    })
  }
  // ** style 更新
  useEffect(() => {
    const lastStyle = lastStyleRef.current
    if (lastStyle === originalStyle) return
    lastStyleRef.current = originalStyle
    createAnimation(lastStyle)
  }, [originalStyle])
  // ** 清空动画
  useEffect(() => {
    return () => {
      Object.values(shareValMap).forEach((value) => {
        cancelAnimation(value)
      })
    }
  }, [])
  // ** 生成动画样式
  return useAnimatedStyle(() => {
    // console.info(`useAnimatedStyle styles=`, originalStyle)
    return animatedStyleKeys.reduce((styles, key) => {
      if (Array.isArray(key)) {
        const transformStyle = getTransformObj(originalTransform || [])
        key.forEach((transformKey) => {
          transformStyle[transformKey] = shareValMap[transformKey].value!
        })
        styles.transform = Object.entries(transformStyle).map(([key, value]) => {
          return { [key]: value }
        }) as Extract<'transform', TransformsStyle>
      } else {
        styles[key] = shareValMap[key].value
      }
      // console.log('animationStyle', styles)
      return styles
    }, {} as ExtendedViewStyle)
  })
}
