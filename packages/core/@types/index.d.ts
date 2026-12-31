// Type definitions for @mpxjs/core
// Project: https://github.com/didi/mpx
// Definitions by: hiyuki <https://github.com/hiyuki>
// TypeScript Version: 4.1.3

/// <reference types="miniprogram-api-typings" />
/// <reference path="./global.d.ts" />
/// <reference path="./node.d.ts" />

import type { GetComputedType } from '@mpxjs/store'
import type { ScaledSize, TextStyle } from 'react-native'
import type { ComponentType } from 'react'
export * from '@mpxjs/store'

// utils
type ObjectOf<T> = {
  [key: string]: T
}

type AnyObject = ObjectOf<any>

type UnionToIntersection<U> = (U extends any
  ? (k: U) => void
  : never) extends ((k: infer I) => void)
  ? I
  : never

type ArrayType<T extends any[]> = T extends Array<infer R> ? R : never

// Mpx types
type Data = object | (() => object)

export type PropType<T> = {
  __type: T
} & (
    T extends string
    ? StringConstructor
    : T extends number
    ? NumberConstructor
    : T extends boolean
    ? BooleanConstructor
    : T extends any[]
    ? ArrayConstructor
    : T extends object
    ? ObjectConstructor
    : never
  )

type FullPropType<T> = {
  type: PropType<T>
  value?: T
  optionalTypes?: WechatMiniprogram.Component.ShortProperty[]
}

interface Properties {
  [key: string]: WechatMiniprogram.Component.AllProperty
}

interface Methods {
  [key: string]: (...args: any[]) => any
}

interface WatchOpt extends DebuggerOptions {
  immediate?: boolean
  immediateAsync?: boolean
  deep?: boolean
  sync?: boolean
  once?: boolean | ((newVal: any, oldVal: any) => boolean)
}

interface WatchOptWithHandler extends WatchOpt {
  handler?: WatchHandler
}

interface WatchHandler {
  (val: any, oldVal?: any): void
}

interface WatchField {
  [key: string]: WatchHandler | WatchOptWithHandler
}

type GetDataType<T> = T extends () => any ? ReturnType<T> : T

type GetPropsType<T extends Properties> = {
  readonly [K in keyof T]: T[K] extends FullPropType<infer V>
  ? V
  : T[K] extends PropType<infer V>
  ? V
  : WechatMiniprogram.Component.PropertyToData<T[K]>
}

type RequiredPropertyNames<T> = {
  [K in keyof T]-?: T[K] extends undefined ? never : K
}[keyof T]

type RequiredPropertiesForUnion<T> = T extends object ? Pick<T, RequiredPropertyNames<T>> : never

interface Mixin<D, P, C, M> {
  data?: D
  properties?: P
  computed?: C
  methods?: M

  [index: string]: any
}

type UnboxMixinField<T extends Mixin<{}, {}, {}, {}>, F> = F extends keyof T ? T[F] : {}

type UnboxMixinsField<Mi extends Array<any>, F> =
  UnionToIntersection<RequiredPropertiesForUnion<UnboxMixinField<ArrayType<Mi>, F>>>

interface ForceUpdate {
  (callback?: () => void): void
  (data?: object, callback?: () => void): void
}

interface Context {
  triggerEvent: WechatMiniprogram.Component.InstanceMethods<Record<string, any>>['triggerEvent']
  refs: ObjectOf<WechatMiniprogram.NodesRef & ComponentIns<{}, {}, {}, {}, []>>
  asyncRefs: ObjectOf<Promise<WechatMiniprogram.NodesRef & ComponentIns<{}, {}, {}, {}, []>>>

  forceUpdate: ForceUpdate

  selectComponent: ReplaceWxComponentIns['selectComponent']
  selectAllComponents: ReplaceWxComponentIns['selectAllComponents']
  createSelectorQuery: WechatMiniprogram.Component.InstanceMethods<Record<string, any>>['createSelectorQuery']
  createIntersectionObserver: WechatMiniprogram.Component.InstanceMethods<Record<string, any>>['createIntersectionObserver'],
  getPageId: WechatMiniprogram.Component.InstanceMethods<Record<string, any>>['getPageId']
  getOpenerEventChannel: WechatMiniprogram.Component.InstanceMethods<Record<string, any>>['getOpenerEventChannel']
}
type ExtendedComponentOptions = {
  shallowReactivePattern?: RegExp
  /**
   * 是否禁用render函数的useMemo，仅输出RN支持
   */
  disableMemo?: boolean
} & WechatMiniprogram.Component.ComponentOptions

interface ComponentOpt<D extends Data, P extends Properties, C, M extends Methods, Mi extends Array<any>, S extends Record<any, any>> extends Partial<WechatMiniprogram.Component.Lifetimes & WechatMiniprogram.Component.OtherOption> {
  /**
   * ReactNative 原生组件注册
   */
  components?: Record<string, ComponentType>,
  data?: D
  properties?: P
  computed?: C
  methods?: M
  mixins?: Mi
  watch?: WatchField
  options?: ExtendedComponentOptions
  setup?: (props: GetPropsType<P & UnboxMixinsField<Mi, 'properties'>>, context: Context) => S

  pageShow?: () => void

  pageHide?: () => void

  renderTracked?: DebuggerHook

  renderTriggered?: DebuggerHook

  initData?: Record<string, any>

  provide?: Record<string, any> | (() => Record<string, any>)
  inject?:
  | { [key: string]: string | Symbol | { from?: string | Symbol; default?: any } }
  | Array<string>

  [index: string]: any
}

type PageOpt<D extends Data, P extends Properties, C, M extends Methods, Mi extends Array<any>, S extends Record<any, any>> =
  ComponentOpt<D, P, C, M, Mi, S>
  & Partial<WechatMiniprogram.Page.ILifetime>

type ThisTypedPageOpt<D extends Data, P extends Properties, C, M extends Methods, Mi extends Array<any>, S extends Record<any, any>, O = {}> =
  PageOpt<D, P, C, M, Mi, S>
  & ThisType<ComponentIns<D, P, C, M, Mi, S, O>> & O

type ThisTypedComponentOpt<D extends Data, P extends Properties, C, M extends Methods, Mi extends Array<any>, S extends Record<any, any>, O = {}> =
  ComponentOpt<D, P, C, M, Mi, S>
  & ThisType<ComponentIns<D, P, C, M, Mi, S, O>> & O

type I18nValues = {
  [k: string]: string
} | Array<string>

declare function get (obj: object, key: string): any

// declare function set (obj: object, key: string, value: any): any

// declare function del (obj: object, key: string): any

declare function t (key: string, values?: I18nValues): string

declare function tc (key: string, choice: number, values?: I18nValues): string

declare function te (key: string): boolean

declare function tm (key: string): any

export function observable<T extends object> (obj: T): T

type MpxComProps<O> = { $rawOptions: O }

export interface MpxComponentIns {
  $refs: ObjectOf<WechatMiniprogram.NodesRef & ComponentIns<{}, {}, {}, {}, []>>
  $asyncRefs: ObjectOf<Promise<WechatMiniprogram.NodesRef & ComponentIns<{}, {}, {}, {}, []>>>
  $set: typeof set
  $remove: typeof del
  $delete: typeof del

  $watch (expr: string | (() => any), handler: WatchHandler | WatchOptWithHandler, options?: WatchOpt): () => void

  $forceUpdate: ForceUpdate

  $nextTick (fn: () => void): void

  $i18n: {
    locale: string
    fallbackLocale: string
  }
  $t: typeof t
  $tc: typeof tc
  $te: typeof te
  $tm: typeof tm

  [k: string]: any
}

interface ReplaceWxComponentIns {
  selectComponent (selector: string): ComponentIns<{}, {}, {}, {}, []>

  selectAllComponents (selector: string): Array<ComponentIns<{}, {}, {}, {}, []>>
}

type WxComponentIns<D extends Data = {}, P extends Properties = {}, M extends Methods = {}> =
  Omit<WechatMiniprogram.Component.Instance<D, P, M>, 'selectComponent' | 'selectAllComponents'>
  & ReplaceWxComponentIns

export type ComponentIns<D extends Data = {}, P extends Properties = {}, C = {}, M extends Methods = {}, Mi extends Array<any> = [], S extends Record<any, any> = {}, O = {}> =
  GetDataType<D> & UnboxMixinsField<Mi, 'data'> &
  M & UnboxMixinsField<Mi, 'methods'> & { [K in keyof S]: S[K] extends Ref<infer V> ? V : S[K] } &
  GetPropsType<P & UnboxMixinsField<Mi, 'properties'>> &
  GetComputedType<C & UnboxMixinsField<Mi, 'computed'>> &
  WxComponentIns<D, P, M> & MpxComponentIns & MpxComProps<O>

interface CreateConfig {
  customCtor: any
}

export function createComponent<D extends Data = {}, P extends Properties = {}, C = {}, M extends Methods = {}, Mi extends Array<any> = [], S extends AnyObject = {}, O extends AnyObject = {}> (opt: ThisTypedComponentOpt<D, P, C, M, Mi, S, O>, config?: CreateConfig): void

export function getMixin<D extends Data = {}, P extends Properties = {}, C = {}, M extends Methods = {}, Mi extends Array<any> = [], S extends AnyObject = {}, O extends AnyObject = {}> (opt: ThisTypedComponentOpt<D, P, C, M, Mi, S, O>): {
  data: GetDataType<D> & UnboxMixinsField<Mi, 'data'>
  properties: P & UnboxMixinsField<Mi, 'properties'>
  computed: C & UnboxMixinsField<Mi, 'computed'>
  methods: M & UnboxMixinsField<Mi, 'methods'>
  [index: string]: any
}

export function createPage<D extends Data = {}, P extends Properties = {}, C = {}, M extends Methods = {}, Mi extends Array<any> = [], O extends AnyObject = {}> (opt: ThisTypedPageOpt<D, P, C, M, Mi, O>, config?: CreateConfig): void

export function createApp<T extends WechatMiniprogram.IAnyObject> (opt: WechatMiniprogram.App.Options<T>, config?: CreateConfig): void

/** RN 独立页面的外层配置，与页面 JSON 配置一致。 */
export interface PageWrapperConfig {
  navigationStyle?: 'default' | 'custom'
  navigationBarTitleText?: string
  navigationBarTextStyle?: 'white' | 'black' | '#ffffff' | '#000000'
  navigationBarBackgroundColor?: string
  backgroundColorContent?: string
  disableKeyboardAvoiding?: boolean
  [key: string]: any
}

/** 仅支持 RN；返回的组件需要宿主传入 navigation 和 route。 */
export function pageWrapperHOC<P extends object> (
  WrappedComponent: ComponentType<P>,
  pageConfig?: PageWrapperConfig
): ComponentType<P & {
  navigation: any
  route: { key: string; name: string; params?: Record<string, any> }
}>

type MixinType = 'app' | 'page' | 'component'

export function injectMixins (mixins: object | Array<object>, options?: MixinType | MixinType[] | {
  types?: MixinType | MixinType[],
  stage?: number
}): Mpx

// export function watch (expr: string | (() => any), handler: WatchHandler | WatchOptWithHandler, options?: WatchOpt): () => void

interface AnyConstructor {
  new(...args: any[]): any

  prototype: any
}

export interface WebRouteConfig {
  /**
   * Web 路由模式。
   *
   * @default 'hash'
   */
  mode?: 'hash' | 'history' | 'abstract'

  /**
   * 应用的基路径。
   */
  base?: string

  /**
   * history 模式不可用时是否回退到 hash 模式。
   *
   * @default true
   */
  fallback?: boolean

  /**
   * 全局激活链接的 CSS 类名。
   */
  linkActiveClass?: string

  /**
   * 全局精确激活链接的 CSS 类名。
   */
  linkExactActiveClass?: string

  /**
   * 自定义查询字符串解析函数。
   */
  parseQuery?: (query: string) => Record<string, any>

  /**
   * 自定义查询参数序列化函数。
   */
  stringifyQuery?: (query: Record<string, any>) => string

  /**
   * 自定义页面滚动行为。
   */
  scrollBehavior?: (
    to: Record<string, any>,
    from: Record<string, any>,
    savedPosition: { x: number; y: number } | null
  ) => any

  [key: string]: any
}

export interface WebviewConfig {
  /**
   * 允许加载的 H5 域名白名单。
   */
  hostWhitelists?: Array<string>

  /**
   * WebView 调用的宿主 API 实现。
   */
  apiImplementations?: Record<string, (...args: Array<any>) => any>
}

export interface WebConfig {
  /**
   * Web 路由配置。
   */
  routeConfig?: WebRouteConfig

  /**
   * 是否禁用页面切换动画。
   *
   * @deprecated 请使用编译阶段的 webConfig.disablePageTransition。
   */
  disablePageTransition?: boolean

  /**
   * 是否在 Web 输出时启用内置标题栏。
   *
   * @default false
   */
  enableTitleBar?: boolean

  /**
   * Android 设备上标题栏顶部安全区的高度，单位为 px。
   *
   * @default 24
   */
  safeAreaInsetTop?: number

  /**
   * WebView 宿主能力配置。
   */
  webviewConfig?: WebviewConfig
}

type FontFamilyFallbackStyle = Partial<Pick<TextStyle, 'fontFamily' | 'fontWeight' | 'fontStyle' | 'fontSize'>>

/**
 * 输出为 ReactNative 时使用的特殊配置，用于与容器进行功能桥接
 */
export interface RnConfig {
  /**
   * RN 节点未显式声明 box-sizing 时使用的默认盒模型。
   *
   * 默认值为 content-box，用于对齐小程序 / Web 的默认行为。
   * 如需保留 RN 原始默认盒模型，可配置为 border-box。
   */
  defaultBoxSizing?: 'border-box' | 'content-box'

  /**
   * 当导航状态发生变化时触发，例如页面跳转、返回等。
   *
   * @param state 当前的导航状态对象
   */
  onStateChange?: (state: Record<string, any>) => void

  /**
   * 是否禁用页面转场动画。
   *
   * @default false
   */
  disablePageTransition?: boolean

  /**
   * 用于获取初始路由配置的函数。
   *
   * @param props ReactNative根组件接收到的参数
   * @returns
   * - `object`：包含 `initialRouteName` 和 `initialParams`
   * - 或不返回，表示不设置初始路由
   */
  parseAppProps?: (
    props: Record<string, any>
  ) => { initialRouteName?: string; initialParams?: any } | void

  /**
   * 页面栈长度为 1（即根页面）且用户尝试退出 App 时触发。
   *
   * @returns
   * - `true`：允许退出应用
   * - `false`：阻止退出应用
   */
  onAppBack?: (delta: number) => boolean

  /**
   * 是否禁用框架内部的 AppStateChange 监听。
   */
  disableAppStateListener?: boolean

  /**
   * RN 导航状态栏是否默认透明。
   *
   * @default true
   */
  statusBarTranslucent?: boolean

  /**
   * RN 文本类组件是否允许跟随系统字体缩放。
   *
   * @default false
   */
  allowFontScaling?: boolean

  /**
   * RN `text`（含容器内自动包裹的裸文本）、`input` 和 `textarea` 的字体兜底样式映射表，用于处理目标端缺少字体或跨端字体名不一致的情况。
   *
   * 按节点最终合并后的 `fontFamily` 精确匹配映射表的自有键，仅支持 RN `TextStyle` 的 `fontFamily`、`fontWeight`、`fontStyle` 和 `fontSize`。
   * - 所有环境均忽略其他属性，仅在开发环境对每个不支持的属性名最多报错一次。
   * - 非空字符串 `fontFamily` 替换原字体名，空字符串 `''` 删除该属性。未提供或传入 `undefined` 等非字符串值时保留原值。
   * - 其余属性只补充缺失值，不覆盖本地声明、继承样式和组件默认值。数值型 `fontWeight` 自动转为字符串。
   * - Mpx 不向子节点透传兜底样式，兜底字号也不作为子节点百分比字号的计算基准。
   * - 嵌套 `<text>` 仍可能受 RN 原生继承影响。删除字体名后可能继承外层字体或使用系统默认字体。如需恢复常规字重，请为对应字体配置 `fontWeight: 'normal'`。
   */
  fontFamilyFallback?: Record<string, FontFamilyFallbackStyle>

  /**
   * 控制首页回退按钮是否展示，并监听点击事件。
   *
   * 如果绑定该函数，则首页显示返回按钮，点击后调用该函数作为回调。
   * 如需返回，请在函数内部手动调用 `back()`。
   */
  onStackTopBack?: () => void

  /**
   * 容器实现的 open-type 能力集合。
   */
  openTypeHandler?: {
    /**
     * 在使用 button 组件并指定 `open-type="share"` 时触发分享。
     *
     * @param shareInfo 分享参数对象
     * @param shareInfo.title 分享标题
     * @param shareInfo.path 分享路径
     * @param shareInfo.imageUrl 可选的分享图片
     * @returns `void`
     */
    onShareAppMessage?: (shareInfo: {
      title: string
      path: string
      imageUrl?: string
    }) => void
  }

  /**
   * 在使用 picker-view-column 时，触发短震动反馈。
   */
  onPickerVibrate?: () => void

  /**
   * 分包页面加载失败时触发，回调参数与 onLazyLoadError 一致
   */
  onLazyLoadPageError?: (error: {
    type: 'subpackage'
    subpackage: string[]
    errMsg: string
  }) => void

  /**
   * 自定义窗口和屏幕尺寸信息，用于 mpx style 渲染等依赖尺寸的功能。
   *
   * @param dimensions 包含 window 和 screen 的尺寸信息
   * @returns 返回修改后的尺寸对象，或 void 表示不修改
   */
  customDimensions?: <T extends { window: ScaledSize; screen: ScaledSize }>(
    dimensions: T
  ) => T | void

  /**
   * rpx、vw、vh、媒体查询与 onResize 使用的尺寸基准。
   * 首次尺寸计算后该配置固定，运行期间修改不会生效。
   * @default 'window'
   */
  dimensionsBase?: 'window' | 'screen'

  /**
   * 加载并执行异步分包的方法。
   *
   * @param params 分包下载参数
   * @param params.url 资源地址
   * @param params.package 分包名
   * @returns Promise，表示加载完成
   */
  loadChunkAsync?: (params: { url: string; package: string }) => Promise<null>

  /**
   * 下载多个异步分包的方法（不执行）。
   *
   * @param packages 分包名数组
   */
  downloadChunkAsync?: (packages: Array<string>) => void

  /**
   * bundle 中是否关闭 android 键盘避让功能，如果关闭需要将该配置设置为 false，使用 mpx 内置的键盘避让逻辑
   * @platform android
   * @default true
   */
  enableNativeKeyboardAvoiding?: boolean,

  /**
   * 自定义蓝牙权限检查函数，用于在调用 openBluetoothAdapter 时替代默认的权限检查逻辑。
   *
   * Mpx 在 iOS 上默认返回 true（假定权限由系统弹窗处理），在 Android 上会请求 ACCESS_FINE_LOCATION 或 BLUETOOTH_SCAN/CONNECT 权限。
   * 如果需要自定义权限申请逻辑（例如在某些定制 Android 设备上），可配置此函数。
   *
   * @returns Promise<boolean> Resolves 为 true 表示权限获取成功，false 表示失败。
   */
  bluetoothPermission?: () => Promise<boolean>

  /**
   * 自定义 Wi-Fi 权限检查函数，用于在调用 startWifi 时替代默认的权限检查逻辑。
   *
   * Mpx 在 Android 上默认会请求 ACCESS_FINE_LOCATION 权限。
   * 如果需要自定义权限申请逻辑，可配置此函数。
   *
   * @returns Promise<boolean> Resolves 为 true 表示权限获取成功，false 表示失败。
   */
  wifiPermission?: () => Promise<boolean>

  /**
   * 自定义相机权限检查函数，用于在渲染 Camera 组件前进行权限检查。
   *
   * 默认情况下，Mpx 会直接渲染 Camera 组件。
   * 如果配置了此函数，Camera 组件会等待该函数返回 true 后再进行渲染。
   *
   * @returns Promise<boolean> Resolves 为 true 表示权限获取成功，false 表示失败。
   */
  cameraPermission?: () => Promise<boolean>

  /**
   * 自定义获取 Android 底部虚拟区域高度的方法，用于修正页面可视高度。
   *
   * 如果未配置，则使用框架默认的 bottom 区域高度计算逻辑。
   *
   * @returns number 底部虚拟区域高度
   */
  getBottomVirtualHeight?: () => number
}

interface MpxConfig {
  useStrictDiff: boolean
  ignoreWarning: boolean | string | RegExp | ((msg: string, location: string, e: Error) => boolean)
  ignoreProxyWhiteList: Array<string>
  observeClassInstance: boolean | Array<AnyConstructor>
  errorHandler: (msg: String, location: String, e: Error) => void
  warnHandler: (msg: String, location: String, e: Error) => void
  proxyEventHandler: (e: WechatMiniprogram.CustomEvent, target: ComponentIns<{}, {}, {}, {}, []>) => void
  setDataHandler: (data: object, target: ComponentIns<{}, {}, {}, {}, []>) => void
  forceFlushSync: boolean,
  webRouteConfig: WebRouteConfig,
  webConfig: WebConfig,
  /** react-native 相关配置，用于挂载事件等，如 onShareAppMessage */
  rnConfig: RnConfig,
}

type SupportedMode = 'wx' | 'ali' | 'qq' | 'swan' | 'tt' | 'web' | 'qa'| 'ks' | 'jd' | 'dd'

interface ImplementOptions {
  modes?: Array<SupportedMode>
  processor?: () => any
  remove?: boolean
}

export function toPureObject<T extends object> (obj: T): T

declare type PluginInstallFunction = (app: Mpx, ...options: any[]) => any

export type Plugin = (PluginInstallFunction | {
  install: PluginInstallFunction
}) & {
  __installed?: boolean
}

export type PluginFunction<T extends Plugin> = T extends PluginInstallFunction ? T : T extends { install: infer U } ? U : never

export type PluginFunctionParams<T extends PluginInstallFunction> = T extends (app: any, ...args: infer P) => any ? P : []

export interface Mpx {
  getMixin: typeof getMixin
  mixin: typeof injectMixins
  injectMixins: typeof injectMixins
  toPureObject: typeof toPureObject
  observable: typeof observable
  watch: typeof watch

  use<T extends Plugin = Plugin> (plugin: T, ...rest: PluginFunctionParams<PluginFunction<T>>): Mpx

  implement (name: string, options?: ImplementOptions): void

  set: typeof set

  remove: typeof del

  delete: typeof del

  provide: typeof provide

  config: MpxConfig

  i18n: {
    readonly global: UseI18n
    dispose (): void
    locale: string
    fallbackLocale: string
    t: typeof t
    tc: typeof tc
    te: typeof te
    tm: typeof tm
  }

  __vue: any
}

type GetFunctionKey<T> = {
  [K in keyof T]: T[K] extends (...args: any) => any ? K : never
}[keyof T]

declare let mpx: Mpx & Pick<WechatMiniprogram.Wx, GetFunctionKey<WechatMiniprogram.Wx>>

export default mpx

// composition api

declare const RefSymbol: unique symbol
declare const ReactiveSymbol: unique symbol
declare const ComputedRefSymbol: unique symbol
declare const ShallowRefMarker: unique symbol
declare const ShallowReactiveMarker: unique symbol

export interface Ref<T = any> {
  value: T
  /**
   * Type differentiator only.
   * We need this to be in public d.ts but don't want it to show up in IDE
   * autocomplete, so we use a private Symbol instead.
   */
  [RefSymbol]: true
}

type CollectionTypes = IterableCollections | WeakCollections

type IterableCollections = Map<any, any> | Set<any>
type WeakCollections = WeakMap<any, any> | WeakSet<any>

/**
 * This is a special exported interface for other packages to declare
 * additional types that should bail out for ref unwrapping. For example
 *
 * ``` ts
 * declare module '@mpxjs/core' {
 *   export interface RefUnwrapBailTypes {
 *     runtimeDOMBailTypes: Node | Window
 *   }
 * }
 * ```
 *
 * Note that api-extractor somehow refuses to include `declare module`
 * augmentations in its generated d.ts, so we have to manually append them
 * to the final generated d.ts in our build process.
 */
export interface RefUnwrapBailTypes {
}

export type UnwrapRef<T> = T extends ShallowRef<infer V>
  ? V
  : T extends Ref<infer V>
  ? UnwrapRefSimple<V>
  : UnwrapRefSimple<T>

export type UnwrapRefSimple<T> = T extends | Function
  | CollectionTypes
  | string | number | boolean
  | Ref
  | RefUnwrapBailTypes[keyof RefUnwrapBailTypes]
  ? T
  : T extends Array<any>
  ? { [K in keyof T]: UnwrapRefSimple<T[K]> }
  : T extends object & { [ShallowReactiveMarker]?: never } // not a shallowReactive
  ? { [P in keyof T]: P extends symbol ? T[P] : UnwrapRef<T[P]> }
  : T

// If the the type T accepts type "any", output type Y, otherwise output type N.
// https://stackoverflow.com/questions/49927523/disallow-call-with-any/49928360#49928360
export type IfAny<T, Y, N> = 0 extends 1 & T ? Y : N
export type ToRef<T> = IfAny<T, Ref<T>, [T] extends [Ref] ? T : Ref<T>>

export type ToRefs<T = any> = {
  [K in keyof T]: ToRef<T[K]>
}

export type CustomRefFactory<T> = (
  track: () => void,
  trigger: () => void
) => {
  get: () => T
  set: (value: T) => void
}

export type ShallowRef<T = any> = Ref<T> & { [ShallowRefMarker]?: true }

export type ShallowReactive<T> = T & { [ShallowReactiveMarker]?: true }

export type UnwrapNestedRefs<T> = T extends Ref ? T : UnwrapRefSimple<T>

export type Reactive<T> = UnwrapNestedRefs<T> & { [ReactiveSymbol]: true }

export interface WritableComputedOptions<T> {
  get: (...args: any[]) => T
  set: (v: T) => void
}

export interface ComputedRef<T = any> extends WritableComputedRef<T> {
  readonly value: T
  [ComputedRefSymbol]: true
}

export type WritableComputedRef<T> = Ref<T>

type WatchCallback<T> = (
  value: T,
  oldValue: T,
  onCleanup: (cleanupFn: () => void) => void
) => void

type WatchSource<T> =
  | Ref<T> // ref
  | (() => T) // getter
  | ComputedRef<T>

type MultiWatchSources = (WatchSource<unknown> | object)[]

export type TrackOpTypes = 'get' | 'touch'
export type TriggerOpTypes = 'set' | 'add' | 'delete' | 'array mutation'

export interface DebuggerEvent {
  /** @internal Internal ReactiveEffect instance; its methods are not public APIs. */
  effect: any
  target: object
  type: TrackOpTypes | TriggerOpTypes
  key?: string | number | symbol
  oldValue?: any
  newValue?: any
}

export type DebuggerHook = (event: DebuggerEvent) => void

export interface DebuggerOptions {
  onTrack?: DebuggerHook
  onTrigger?: DebuggerHook
}

interface WatchEffectOptions extends DebuggerOptions {
  flush?: 'pre' | 'post' | 'sync' // default: 'pre'
}

export interface WatchOptions extends WatchEffectOptions {
  immediate?: boolean // 默认：false
  deep?: boolean // 默认：false
  flush?: 'pre' | 'post' | 'sync' // 默认：'pre'
}

interface EffectScope {
  run<T> (fn: () => T): T | undefined // 如果作用域不活跃就为 undefined
  stop (fromParent?: boolean): void

  pause (): void

  resume (ignoreDirty?: boolean): void
}

type StringObj = {
  [k: string]: string | StringObj
}

interface UseI18n {
  id: number
  locale: WritableComputedRef<string>
  fallbackLocale: string
  readonly messages: StringObj
  readonly isGlobal: boolean
  inheritLocale: boolean
  fallbackRoot: boolean

  t: typeof t & typeof tc

  te: typeof te

  tm: typeof tm

  getLocaleMessage (locale: string): StringObj

  setLocaleMessage (locale: string, messages: StringObj): void

  mergeLocaleMessage (locale: string, messages: StringObj): void
}

export function ref<T extends object> (
  value: T
): [T] extends [Ref] ? T : Ref<UnwrapRef<T>>
export function ref<T> (value: T): Ref<UnwrapRef<T>>
export function ref<T = any> (): Ref<T | undefined>

export function unref<T> (ref: T | Ref<T>): T

export function toRef<T extends object, K extends keyof T> (object: T, key: K): ToRef<T[K]>
export function toRef<T extends object, K extends keyof T> (object: T, key: K, defaultValue: T[K]): ToRef<Exclude<T[K], undefined>>

export function toRefs<T extends object> (object: T): ToRefs<T>

export function isRef<T> (r: Ref<T> | unknown): r is Ref<T>
export function isRef (r: any): r is Ref

export function customRef<T> (factory: CustomRefFactory<T>): Ref<T>

export function shallowRef<T extends object> (value: T): T extends Ref ? T : ShallowRef<T>
export function shallowRef<T> (value: T): ShallowRef<T>
export function shallowRef<T = any> (): ShallowRef<T | undefined>

export function triggerRef (ref: Ref): void

export function reactive<T extends object> (target: T): Reactive<T>

export function isReactive (value: unknown): boolean

export function markRaw<T extends object> (value: T): T

export function shallowReactive<T extends object> (target: T): ShallowReactive<T>

export function computed<T> (
  getter: (...args: any[]) => T,
  debugOptions?: DebuggerOptions
): ComputedRef<T>
export function computed<T> (
  options: WritableComputedOptions<T>,
  debugOptions?: DebuggerOptions
): WritableComputedRef<T>

export function watchEffect (
  effect: (onCleanup: (cleanupFn: () => void) => void) => void,
  options?: WatchEffectOptions
): () => void

export function watchSyncEffect (
  effect: (onCleanup: (cleanupFn: () => void) => void) => void,
  options?: WatchEffectOptions
): void

export function watchPostEffect (
  effect: (onCleanup: (cleanupFn: () => void) => void) => void,
  options?: WatchEffectOptions
): void

export function watch<T extends MultiWatchSources> (
  sources: [...T],
  callback: WatchCallback<{
    [K in keyof T]: T[K] extends WatchSource<infer V> ? V : T[K] extends object ? T[K] : never
  }>,
  options?: WatchOptions
): () => void
export function watch<T extends Readonly<MultiWatchSources>> (
  sources: T,
  callback: WatchCallback<{
    [K in keyof T]: T[K] extends WatchSource<infer V> ? V : T[K] extends object ? T[K] : never
  }>,
  options?: WatchOptions
): () => void
export function watch<T> ( // for single watcher
  source: WatchSource<T>,
  callback: WatchCallback<T>,
  options?: WatchOptions
): () => void
export function watch<T extends Reactive<object>> ( // for reactive value
  source: T,
  callback: WatchCallback<T>,
  options?: WatchOptions
): () => void

export function effectScope (detached?: boolean): EffectScope
export function getCurrentScope (): EffectScope | undefined
export function onScopeDispose (fn: () => void): void
export function set<T extends object> (target: T, key: string | number, value: any): void
export function del<T extends object> (target: T, key: keyof T): void

// provide & inject
export declare function provide<T> (key: InjectionKey<T> | string | number, value: T): void
export declare function inject<T> (key: InjectionKey<T> | string): T | undefined
export declare function inject<T> (key: InjectionKey<T> | string, defaultValue: T, treatDefaultAsFactory?: false): T
export declare function inject<T> (key: InjectionKey<T> | string, defaultValue: T | (() => T), treatDefaultAsFactory: true): T
export declare interface InjectionKey<T> extends Symbol { }

// nextTick
export function nextTick (fn: () => any): void

// lifecycle
export function onRenderTracked (callback: DebuggerHook): void
export function onRenderTriggered (callback: DebuggerHook): void
export function onBeforeMount (callback: () => void): void
export function onMounted (callback: () => void): void
export function onBeforeUpdate (callback: () => void): void
export function onUpdated (callback: () => void): void
export function onBeforeUnmount (callback: () => void): void
export function onUnmounted (callback: () => void): void
export function onLoad<T extends Record<string, string | undefined>> (callback: (query: T) => void): void
export function onShow (callback: WechatMiniprogram.Page.ILifetime['onShow']): void
export function onHide (callback: WechatMiniprogram.Page.ILifetime['onHide']): void
export function onResize (callback: WechatMiniprogram.Page.ILifetime['onResize']): void
export function onPullDownRefresh (callback: WechatMiniprogram.Page.ILifetime['onPullDownRefresh']): void
export function onReachBottom (callback: WechatMiniprogram.Page.ILifetime['onReachBottom']): void
export function onShareAppMessage (callback: WechatMiniprogram.Page.ILifetime['onShareAppMessage']): void
export function onShareTimeline (callback: WechatMiniprogram.Page.ILifetime['onShareTimeline']): void
export function onAddToFavorites (callback: WechatMiniprogram.Page.ILifetime['onAddToFavorites']): void
export function onPageScroll (callback: WechatMiniprogram.Page.ILifetime['onPageScroll']): void
export function onTabItemTap (callback: WechatMiniprogram.Page.ILifetime['onTabItemTap']): void
export function onSaveExitState (callback: () => void): void
export function onServerPrefetch (callback: () => any): void
export function onReactHooksExec<T extends object = AnyObject> (callback: (props: T) => object | void): void

// get instance
export function getCurrentInstance<T extends ComponentIns<{}, {}, {}>> (): { proxy: T, [x: string]: any }

// I18n
export function useI18n<Options extends {
  inheritLocale?: boolean
  fallbackRoot?: boolean
  locale?: string
  fallbackLocale?: string
  messages: StringObj
}> (
  options?: Options
): UseI18n

// `<script setup>`
type NotUndefined<T> = T extends undefined ? never : T

type InferDefaults<T> = {
  [K in keyof T]?: InferDefault<T, NotUndefined<T[K]>>
}

type InferDefault<P, T> = T extends | null
  | number
  | string
  | boolean
  | symbol
  | Array<any>
  | Object
  ? T | ((props: P) => T)
  : (props: P) => T

type PropsWithDefaults<Base, Defaults> = Base & {
  [K in keyof Defaults]: K extends keyof Base ? NotUndefined<Base[K]> : never
}

// inner lifecycle
export const BEFORECREATE: string
export const CREATED: string
export const BEFOREMOUNT: string
export const MOUNTED: string
export const BEFOREUPDATE: string
export const UPDATED: string
export const BEFOREUNMOUNT: string
export const UNMOUNTED: string
export const ONLOAD: string
export const ONSHOW: string
export const ONHIDE: string
export const ONRESIZE: string
export const SERVERPREFETCH: string
export const REACTHOOKSEXEC: string

declare global {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-expect-error
  const defineProps: (<T extends Properties = {}>(props: T) => Readonly<GetPropsType<T>>) & (<T>() => Readonly<T>)
  const defineOptions: <D extends Data = {}, P extends Properties = {}, C = {}, M extends Methods = {}, Mi extends Array<any> = [], S extends AnyObject = {}, O extends AnyObject = {}> (opt: ThisTypedComponentOpt<D, P, C, M, Mi, S, O>) => void
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-expect-error
  const defineExpose: <E extends AnyObject = AnyObject>(exposed?: E) => void
  const useContext: () => Context
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-expect-error
  const withDefaults: <Props, Defaults extends InferDefaults<Props>>(props: Props, defaults: Defaults) => PropsWithDefaults<Props, Defaults>
}
