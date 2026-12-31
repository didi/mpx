# 跨端样式 {#cross-platform-style}

本节提供 Mpx RN 环境下的样式开发完整说明，涵盖样式语法、处理机制和属性支持。

### 目录概览 {#directory-overview}

- **样式处理机制**：编译时和运行时的样式转换处理
- **基础语法**：CSS 选择器、样式单位、色值格式的支持说明
- **样式继承**：文本样式在 RN 环境下的继承规则和平台差异
- **增强功能**：简写属性、CSS 函数（`var()`、`calc()`、`env()`）等 Mpx 增强支持
- **属性参考**：详细的样式属性支持列表和使用说明


### 平台差异背景 {#platform-diff-background}

RN 样式属性和 Web/小程序中 CSS 样式属性是相交关系：

- **RN 独有属性**：`tintColor`、`writingDirection` 等，CSS 不支持
- **CSS 独有属性**：`clip-path`、`animation` 等，RN 不支持

因此，在跨平台开发时：
1. **优先使用交集属性**：尽量使用两边都支持的样式属性
2. **框架抹平差异**：Mpx 内部对 RN 样式进行了部分抹平处理


## 样式处理机制 {#style-processing-mechanism}

Mpx 框架在样式处理方面的工作分为两大类：

### 编译时的 class 类样式转化 {#compile-class-transform}

- ✅ 属性名转驼峰
- ✅ 单位的校验和对齐
- ✅ 过滤 RN 不支持的属性和属性值
- ✅ 简写转换
- ✅ 样式属性差异转换和拉齐

### 运行时的 style 样式处理 {#runtime-style-process}

- ✅ 属性名转驼峰
- ✅ 单位的计算和处理
- ✅ 100% 计算
- ✅ CSS 函数处理：`env()`、`calc()`、`var()`
## CSS 选择器 {#css-selectors}

RN 环境下仅支持编译器转换后的**单类选择器**。逗号并列的多条单类选择器仍受支持；`page` 和 `:host` 会在进入 RN class map 前由编译器转换为内部单类，因此也可使用。

```css
/* ✅ 支持的选择器 */
.classname {
  color: red;
}

.classA, .classB {
  color: red;
}

page {
   color: red
}

:host {
   color: red
}

/* ❌ 不支持的选择器 */
view, text {
  color: red;
}

.classA .classB {
  color: red;
}

.button:hover {
  color: blue;
}

.text::before {
  content: '';
}
```

任意来源最终生成的伪类、伪元素、组合器及其他非支持选择器都会在构建阶段作为 error 上报，且不会生成对应的 class 样式；UnoCSS 等原子 CSS 产物也遵循相同规则。点击态请使用组件的 `hover-class` 属性，并为其声明独立的单类样式：

```html
<view class="button" hover-class="button-hover">按钮</view>
```

```css
.button-hover {
  color: blue;
}
```

> 首次渲染已启用点击态时，后续可设置 `hover-class="none"` 关闭，也可恢复。首帧未启用的实例不能在后续渲染时首次开启点击态。

## 样式单位 {#style-units}

Mpx 转 RN 支持以下单位，部分单位在特定情况下存在使用限制。

### 数值类型单位 {#numeric-units}

| 单位 | 支持情况 | 特殊说明 |
|------|---------|----------|
| `%` | ✅ 支持 | 百分比单位参考 [百分比单位说明](#percentage-unit-explanation) |
| `px` | ✅ 支持 | 绝对像素单位 |
| `rpx` | ✅ 支持 | 响应式像素，默认根据 Window 宽度动态计算 |
| `vh` | ✅ 支持 | 默认使用 Window 高度计算 |
| `vw` | ✅ 支持 | 默认使用 Window 宽度计算 |

> [!tip] 尺寸基准说明
>
> `rpx` / `vw` / `vh` 和媒体查询默认使用 React Native `Dimensions.get('window')` 的尺寸。可将 `mpx.config.rnConfig.dimensionsBase` 设置为 `'screen'`，恢复基于 Screen 尺寸计算的旧版本效果。所选尺寸变化时，依赖这些能力的组件会重新计算样式。

### 百分比单位说明 {#percentage-unit-explanation}

RN 原生较多属性不支持百分比，或对百分比的支持存在 bug（如 `font-size`、`translate` 等），但这些属性在编写 Web/小程序代码时使用较多，所以框架进行了抹平支持。

以下属性在 Mpx 输出 RN 时专门进行了百分比单位的适配：

#### 百分比计算规则 {#percentage-calculation-rules}

##### font-size

`font-size` 百分比以继承的字号为基准。没有继承字号时，按 `16` 计算。

```html
<view style="font-size: 16px;">
  <text style="font-size: 120%;">文本内容</text>
</view>
```

> [!tip] 注意事项
>
> `font-size` 和 `line-height` 支持直接使用百分比，不支持在这两个属性的 `calc()` 表达式中使用百分比，如 `font-size: calc(50% + 2px)`。

##### line-height

和 Web/小程序类似，当设置 `line-height: 120%` 或在 `font` 简写中设置 `font: 16px / 1.5 Arial` 时，实际都按百分比计算。

`text`、`input` 和 `textarea` 分别按自身最终的 `font-size` 计算相对行高。没有本地字号时使用继承字号，两者都没有时按 `16` 计算。

```css
.text {
  font-size: 16px;
  line-height: 150%;
}
```

> [!tip] 注意事项
>
> 设置 `line-height` 时要注意区分值类型：
> - RN 运行时中的数值型 `lineHeight` 会作为绝对行高保留，不会再按字号倍数放大
> - 如需表达相对行高，优先使用百分比，或在 `font` 简写中使用 `/ 1.5` 这类 unit-less line-height；这类相对值会保留到最终文本节点再按该节点字号计算

##### gap / row-gap / column-gap

RN 原生要求 `gap` / `row-gap` / `column-gap` 最终为数值，Mpx 会在运行时将百分比换算为数值。

```html
<view parent-width="{{ 300 }}" parent-height="{{ 400 }}" style="gap: 10% 20%;">
  内容
</view>
```

> [!tip] 注意事项
>
> - `row-gap` 百分比基于父节点高度计算，需要传入 `parent-height`
> - `column-gap` 百分比基于父节点宽度计算，需要传入 `parent-width`
> - `gap` 单值会同时作用于行列间距，并分别按上述基准计算

##### 根据自身宽高计算百分比 {#calc-percent-by-self}

`translateX`、`translateY`、`border-radius` 的百分比都是根据自身宽高来计算的。

```css
.self-based {
  transform: translateX(50%); /* 基于自身宽度 */
  transform: translateY(30%); /* 基于自身高度 */
  border-radius: 10%; /* 基于自身宽度 */
}
```

> [!tip] 注意事项
>
> - **计算基准**：
>   - `translateX`、`border-radius` 基于节点的 `width` 计算
>   - `translateY` 基于节点的 `height` 计算
>   - `border-radius-*`（top/right/bottom/left）计算逻辑与 `border-radius` 一致
> - **生效时机**：需要在完成渲染后通过 `onLayout` 获取自身宽高，故属性设置在第一次 `onLayout` 后生效
> - **动画限制**：动画执行不会触发 `onLayout`，不建议在动画中使用这些属性的百分比

##### 根据父节点宽高计算百分比 {#calc-percent-by-parent}

除上述特殊规则外，`width`、`left`、`right`、`height`、`top`、`bottom`、`margin`、`padding` 等属性设置百分比时的计算基准都是父节点的宽高。RN 原生默认支持这些属性的百分比设置，无需框架额外处理。

**例外情况**：在 `calc()` 函数表达式中使用百分比，如 `width: calc(100% - 10px)`，这种情况是需要框架额外处理的。

###### calc() 函数内的百分比使用方式 {#calc-percentage-usage}

在 `calc()` 函数表达式内使用百分比时，需要开发者设置 `parent-width` 或 `parent-height` 属性：

- **基于父节点高度计算**：`height`、`top`、`bottom` 需要传入 `parent-height` 属性
- **基于父节点宽度计算**：`width`、`left`、`right` 需要传入 `parent-width` 属性

```html
<view parent-width="{{ 300 }}" style="width: calc(100% - 20px);">内容</view>
<view parent-height="{{ 400 }}" style="height: calc(80% + 10px);">内容</view>
```

> [!tip] 💡 注意
>
> 属性计算基准遵循：**纵向以高度为基准，横向以宽度为基准**

### 色值类型支持 {#color-value-support}

支持以下颜色值格式：

| 格式类型 | 说明 | 示例 |
|----------|------|------|
| **Named Color** | 预定义颜色名称 | `red`、`blue`、`orange` |
| **Hex Color** | 十六进制颜色 | `#090`、`#009900`、`#090a` |
| **RGB/RGBA** | RGB/RGBA 函数 | `rgb(34, 12, 64)`、`rgba(34, 12, 64, 0.6)` |
| **HSL/HSLA** | HSL/HSLA 函数 | `hsl(30, 100%, 50%)`、`hsla(30, 100%, 50%, 0.6)` |
| **HWB** | HWB 函数 | `hwb(90 10% 10%)`、`hwb(90 10% 10% / 0.5)` |
| **Color Ints** | RN 特有格式 | `0xff00ff00` |

> **📖 参考文档**
>
> 更多颜色名称请参考：[React Native 颜色枚举值](https://reactnative.dev/docs/colors#named-colors)


## 文本样式继承 {#text-style-inheritance}

### 平台差异 {#platform-diff}

| 平台 | 文本节点处理 | 样式设置 |
|------|-------------|----------|
| **Web/小程序** | `div`/`view` 可直接包裹文本 | 可在容器节点上设置文本样式 |
| **React Native** | 必须通过 `Text` 创建文本节点 | [文本样式属性](https://reactnative.dev/docs/text-style-props) 只能设置给 `Text` 节点 |

### Mpx 抹平机制 {#mpx-flatten-mechanism}

Mpx 框架抹平了平台差异：
- ✅ 可以使用 `view` 节点直接包裹文本
- ✅ 可以在 `view` 等容器节点上设置文本样式，作用到其 Mpx 子树中的 `text`、`input` 和 `textarea` 节点
- ✅ 可以在直接包裹裸文本的组件上设置 RN 文本截断属性

### 继承规则 {#inheritance-rule}

RN 原生文本样式只在 `<Text>` 子树内有限继承。Mpx RN 运行时会额外维护文本样式透传上下文，用于模拟 Web/小程序中容器文本样式向子树文本节点透传的行为。

Mpx 的文本相关能力主要分为以下几类：

1. **文本样式继承**。在 `view`、`checkbox-group`、`radio-group`、`movable-area` 等容器上设置的文本样式可传给子树中的 `text`、`input` 和 `textarea`。中间的非文本组件不会中断继承，子节点的同名样式优先。
2. **text 嵌套继承**：父级 `text` 节点的文本样式会继续传递给嵌套的子 `text` 节点。
3. **文本截断**只作用于显式设置属性的 `text`，或组件直接包裹的裸文本。详见[文本属性迁移](#text-props-transfer)。
4. **全局字体缩放**：`allowFontScaling` 不参与继承或迁移，默认值由 `mpx.config.rnConfig.allowFontScaling` 控制，组件显式设置的 `allowFontScaling` 优先。
5. **自动包裹**：`view` 节点直接包裹裸文本时，Mpx 编译时会自动添加 `text` 节点包裹文本。

例如，下面的输入框继承红色，字号为 `10`，行高为 `15`。标题单独设置了单行截断。

```html
<view style="font-size: 20px; color: red; line-height: 1.5;">
  <text numberOfLines@ios|android|harmony="{{1}}">标题</text>
  <input style="font-size: 50%;" value="输入内容" />
</view>
```

> 如果容器首帧没有文本样式，后续会动态添加，请在首帧声明 <span v-pre>`enable-text-pass-through="{{ true }}"`</span>。仅动态修改截断属性无需开启。

### 示例 {#example}

```html
<!-- 示例代码 -->
<view class="wrapper">
   文本1
   <view><text>文本2</text></view>
   <view class="content"><view><text>文本3</text></view></view>
   <text class="content"><text>文本4</text></text>
</view>
```

```css
.wrapper {
    font-size: 20px;
}
.content {
    text-align: right;
}
```

#### 渲染效果对比 {#render-effect-compare}

| 文本 | Web/小程序 | React Native |
|------|------------|--------------|
| 文本1 | 20px | 20px |
| 文本2 | 20px | 20px |
| 文本3 | 20px，居右 | 20px，居右 |
| 文本4 | 20px，居右 | 20px，居右 |

### 文本属性迁移 {#text-props-transfer}

编译器保留父节点上的 `numberOfLines` 和 `ellipsizeMode`，并将它们复制给直接包裹的裸文本。自定义组件直接包裹的插槽裸文本也遵循此规则。静态文字和插值都适用。混合内容中的多个裸文本片段分别截断，不会共享行数限制。

```html
<view numberOfLines@ios|android|harmony="{{lines}}" ellipsizeMode@ios|android|harmony="tail">
  {{message}}
  <text>这段显式文本不受父级截断属性影响</text>
  <view>这段文字由内层 view 控制</view>
</view>
```

**升级提示**　如果原先在容器上设置截断属性来控制后代 `text`，请把属性移到目标 `text` 上。需要多段文字作为整体截断时，用一个外层 `text` 包裹它们。

```html
<text numberOfLines@ios|android|harmony="{{1}}" ellipsizeMode@ios|android|harmony="tail">
  <text style="font-weight: bold;">{{title}}</text>
  <text>{{description}}</text>
</text>
```

如需控制 RN 文本是否跟随系统字体缩放，可以配置全局默认值：

```js
import mpx from '@mpxjs/core'

mpx.config.rnConfig = Object.assign({}, mpx.config.rnConfig, {
  allowFontScaling: true
})
```

组件上显式传入的 `allowFontScaling` 优先级高于全局配置。

如需为特定字体（如 Android 默认缺少的 iOS `PingFangSC-Semibold` 等字体）配置全局兜底样式，可通过 [`mpx.config.rnConfig.fontFamilyFallback`](./application-api.md#font-family-fallback) 统一映射 `fontWeight`、`fontFamily` 等属性。

## 简写样式属性 {#shorthand-style-properties}

Mpx 对通过 `class` 类定义的样式会按照 RN 的样式规则进行编译处理，其中最重要的功能是将 RN 不支持的简写属性转换成 RN 支持的多属性结构。

### 支持的简写属性 {#supported-shorthand-properties}

| 属性类型 | 简写属性 |
|----------|----------|
| **文本相关** | `text-shadow`、`text-decoration`、`font` |
| **布局相关** | `flex`、`flex-flow` |
| **间距相关** | `margin`、`padding`、`gap` |
| **定位相关** | `inset` |
| **背景相关** | `background`（支持 `background-position / background-size`） |
| **阴影相关** | `box-shadow` |
| **边框相关** | `border-radius`、`border-width`、`border-color`、`border`、`outline` |
| **方向边框** | `border-top`、`border-right`、`border-bottom`、`border-left` |

### 示例 {#example-1}

```css
/* 简写属性示例 */
.shorthand-example {
  /* 边距简写 */
  margin: 10px 20px;        /* 转换为 marginTop, marginRight, marginBottom, marginLeft */
  padding: 15px;            /* 转换为 paddingTop, paddingRight, paddingBottom, paddingLeft */
  gap: 20px 10px;           /* 转换为 rowGap, columnGap */
  inset: 0;                 /* 单值透传给 RN */
  inset: 0 10px;            /* 多值转换为 top, right, bottom, left */
  
  /* 边框简写 */
  border: 1px solid red;    /* 转换为 borderWidth, borderStyle, borderColor */
  border-radius: 5px;       /* 转换为各个角的 borderRadius */
  outline: 1px solid red;   /* 转换为 outlineWidth, outlineStyle, outlineColor */
  
  /* 弹性布局简写 */
  flex: 1 0 auto;           /* 转换为 flexGrow, flexShrink, flexBasis */

  /* 字体简写 */
  font: italic bold 16px / 1.5 Arial; /* 转换为 fontStyle, fontWeight, fontSize, lineHeight, fontFamily */
}
```

### 使用限制 {#usage-limitations}

> [!tip] 编译时 vs 运行时
>
> - ✅ **class 类样式**：编译时会自动展开 RN 不支持的简写属性
> - ✅ **style 属性**：运行时会自动展开受支持的简写属性
>
> **CSS 变量限制**
> - ❌ 简写属性不支持单个 `var()` 函数，编译时会报错并原样返回
> - ✅ 多个 `var()` 函数会按顺序赋值给各个属性
>
> ```css
> /* ❌ 错误用法 */
> .error {
>   margin: var(--spacing);  /* 会报错，可能会导致 RN 运行时错误 */
> }
> 
> /* ✅ 正确用法 */
> .correct {
>   margin: var(--top) var(--right) var(--bottom) var(--left);
> }
> ```

## CSS 函数 {#css-functions}

### var() 函数 {#var-function}

`var()` 函数可以插入自定义属性（CSS 变量）的值，用来代替属性值。

```css
/* 定义变量：以 -- 开头 */
:root {
  --main-color: #3498db;
  --spacing: 16px;
}

/* 使用变量：通过 var() 函数 */
.component {
  color: var(--main-color);
  margin: var(--spacing);
}
```

首次渲染时自动检测 CSS 变量声明和使用，`enable-var` 用于预留后续才出现的能力：

| 首次配置 | 预留能力 |
| --- | --- |
| 未设置或 `false` | 按首次样式检测：已有 `var()` 可继续增删使用；已有 `--*` 声明可继续增删声明与使用 |
| `"use"` | 仅预留动态使用 `var()`，适合不会新增变量声明的节点 |
| `true` | 预留动态声明 `--*` 和使用 `var()` |

首次没有变量声明、后续需要新增声明时，必须从首次渲染起设置 `enable-var="{{true}}"`；即使首次已有 `var()` 或设置了 `"use"`，也不能替代此声明预留。`"use"` 不会关闭首次样式中已有的变量声明能力。未预留的新增声明会报错并被忽略；未启用使用能力时新增的 `var()` 样式会报错并被移除。

能力在首次渲染时确定，后续修改 `enable-var` 不能升级或关闭已确定的能力。已启用能力内的声明和使用均可“有 → 无 → 有”，不会因此重挂载子组件；删除本地声明后回退到父级变量。`false` 表示不额外预留能力，不会禁用首次样式的自动检测。

仅动态使用变量时选择 `"use"`，避免预留声明能力的额外开销。例如 `useVariable` 在 `data` 中初始化为 `false`，后续切换为 `true`：

```html
<view style="--width: 100px;">
  <view enable-var@ios|android|harmony="use"
    wx:style="{{ useVariable ? { width: 'var(--width)' } : {} }}" />
</view>
```

#### 语法 {#syntax}

```css
var(<custom-property-name>, <fallback-value>?)
```

- **第一个参数**：要替换的自定义属性名称
- **第二个参数**：可选的回退值，当自定义属性无效时使用

#### 使用示例 {#usage-example}

```vue
<template>
  <view class="component">
    <view class="header">Header</view>
    <view class="content">Content</view>
    <view class="footer">Footer</view>
  </view>
</template>

<style>
  .component {
    --content-color: #b58df1;
    --header-color: pink;
  }

.header {
  background-color: var(--header-color, blue);    /* 使用 pink */
  }

.content {
  background-color: var(--content-color, black);  /* 使用 #b58df1 */
  }

.footer {
  background-color: var(--footer-color, black);   /* 使用 black（回退值） */
  }
</style>
```

#### 渲染效果 {#render-effect}

| 元素 | 背景色 | 说明 |
|------|--------|------|
| Header | `pink` | 使用定义的 `--header-color` |
| Content | `#b58df1` | 使用定义的 `--content-color` |
| Footer | `black` | `--footer-color` 未定义，使用回退值 |

#### 注意事项 {#notes}

> [!tip] 使用限制
>
> - **回退值逗号**：回退值允许包含逗号，如 `var(--foo, red, blue)` 会将 `red, blue` 作为完整回退值（在第一个逗号之后到函数结尾前的值都会被认为是回退值）
> - **使用场景**：`var()` 函数只能作为属性值使用，不能用作属性名或选择器

### calc() 函数 {#calc-function}

`calc()` 函数允许在声明 CSS 属性值时执行数学计算，使用表达式的结果作为最终值。

#### 语法 {#syntax-1}

```css
calc(expression)
```

表达式采用标准数学运算法则，支持四则运算：`+`、`-`、`*`、`/`

#### 运算规则 {#calculation-rules}

| 运算符 | 要求 | 说明 |
|--------|------|------|
| `+`、`-` | **两边必须有空格** | 加法和减法运算 |
| `*`、`/` | **至少一边是数字** | 乘法和除法运算 |

> [!tip] 注意
>
> - **乘法运算**：乘数中至少有一个必须是 `number`
> - **除法运算**：除数（`/` 右边的数）必须是 `number`
> - **空格要求**：`+` 和 `-` 运算符两边必须有空格，* 和 / 这两个运算符前后不需要空格，但考虑到统一性，仍然推荐加上空格
> - **单位支持**：所有能数值化的单位都支持 `calc()` 函数

#### 使用示例 {#usage-example-1}

```css
/* 基本用法 */
.basic {
  width: calc(100% - 80px);           /* 百分比减去固定值 */
  height: calc(50vh + 20px);          /* 视口单位加上固定值 */
  margin: calc(1rem * 2);             /* 倍数计算 */
  font-size: calc(16px / 2);          /* 除法计算 */
}

/* 与 CSS 变量结合使用 */
.variables {
  --base-width: 100px;
  --half-width: calc(var(--base-width) / 2);
  --quarter-width: calc(var(--half-width) / 2);
  
  width: var(--quarter-width);        /* 最终结果：25px */
}

/* 复杂表达式 */
.complex {
  font-size: calc(1.5rem + 3vw);      /* 响应式字体大小 */
  padding: calc(10px + 2%);           /* 固定值加百分比 */
}
```

#### 百分比计算 {#percentage-calculation}

百分比在 `calc()` 中的计算逻辑详见 [百分比单位说明](#percentage-unit-explanation)。

```css
/* 注意：需要在 template 模板对应元素标签中指定 parent-width 或 parent-height 属性 */
.percentage {
  width: calc(100% - 20px);   /* 需要在模板中指定 parent-width 属性 */
  height: calc(80% + 10px);   /* 需要在模板中指定 parent-height 属性 */
}
```
### env() 函数 {#env-function}

`env()` 函数用于将系统定义的环境变量值插入到 CSS 中，主要用于处理设备的安全区域。

#### 语法 {#syntax-2}

```css
env(<environment-variable>, <fallback-value>?)
```

- **第一个参数**：系统环境变量名称
- **第二个参数**：可选的回退值，当环境变量不可用时使用

#### 支持的环境变量 {#supported-env-variables}

| 环境变量 | 说明 | 用途 |
|----------|------|------|
| `safe-area-inset-top` | 顶部安全距离 | 避开状态栏、刘海屏等 |
| `safe-area-inset-right` | 右侧安全距离 | 避开侧边区域 |
| `safe-area-inset-bottom` | 底部安全距离 | 避开 Home 指示器等 |
| `safe-area-inset-left` | 左侧安全距离 | 避开侧边区域 |

#### 使用示例 {#usage-example-2}

```css
/* 基本用法 */
.safe-area {
  padding-top: env(safe-area-inset-top, 20px);
  padding-right: env(safe-area-inset-right, 20px);
  padding-bottom: env(safe-area-inset-bottom, 20px);
  padding-left: env(safe-area-inset-left, 20px);
}

/* 简写形式 */
.safe-area-compact {
  padding: env(safe-area-inset-top, 20px) 
           env(safe-area-inset-right, 20px) 
           env(safe-area-inset-bottom, 20px) 
           env(safe-area-inset-left, 20px);
}
```

#### env() vs var() 对比 {#env-vs-var}

| 特性 | `env()` | `var()` |
|------|---------|---------|
| **定义方式** | 系统定义 | 开发者自定义 |
| **作用域** | 全局生效 | 局部作用域 |
| **用途** | 系统环境适配 | 样式变量管理 |

## 媒体查询 {#media-query}
https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_media_queries/Using_media_queries
### 媒体类型 {#media-type}
- print 不支持
- **screen 支持**
- **all 支持**
### 媒体特性 {#media-features}
- **width-视口（包括纵向滚动条）的宽度，支持**
- height-视口的高度，暂不支持
- aspect-ratio-视口（viewport）的宽高比，暂不支持
- orientation-视口的旋转方向，暂不支持
- prefers-color-scheme 系统的主题色设置为亮色或者暗色，暂不支持
### 逻辑运算符 {#logical-operators}
- **and 支持**
- not 不支持
- only 不支持
- or 不支持
### 使用示例 {#usage-example-3}
```css
/* 支持 */
@media screen and (min-width: 900px) {}
@media (max-width: 12450px) {  }
@media screen and (min-width: 320px) and (max-width: 480px) {}
/* 不支持 */
/* 单位仅支持px */
@media (max-width: 30em) {  }
@media (min-width: 30em) and (max-width: 50em) {  }
/* 媒体查询 4 级规范，暂不支持 */
@media (width <= 30em) {  }
@media (30em <= width <= 50em ) {  }
```

## 原子类 {#utility-class}

> 原子类功能正在开发中，敬请期待后续版本支持。


## 样式属性参考 {#style-property-reference}

以下是 Mpx 转 RN 支持的样式属性详细说明。

### position

设置元素的定位方式。

**值类型**：`relative` | `absolute` | `fixed`（默认 `relative`）

```css
position: absolute;
top: 10px;
```

### top / right / bottom / left

设置元素在不同方向的偏移量。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
position: relative;
top: 10%;
left: 20px;
```

### z-index

控制元素的堆叠覆盖顺序。

**值类型**：`number`（纯数值，无单位）

```css
position: absolute;
z-index: 10;
```

### display

设置元素的布局方式。

**值类型**：`flex` | `none`

> [!tip] RN 布局限制
>
> - 仅支持 `flex` 布局，不支持 `block`、`grid`、`table` 等
> - `Text` 节点默认为行内布局

```css
display: flex; /* 弹性布局（默认） */
display: none; /* 隐藏元素 */
```

### opacity

设置元素的不透明度。

**值类型**：`number`（0-1，0为完全透明，1为完全不透明）

> [!tip] 注意
>
> RN 中设置 `opacity: 0` 的元素不响应触摸事件

```css
opacity: 1;   /* 完全不透明 */
opacity: 0.6; /* 半透明 */
opacity: 0;   /* 完全透明 */
```

### overflow

控制元素溢出时的行为。

**值类型**：`visible` | `hidden` | `scroll`

```css
overflow: visible; /* 显示溢出内容 */
overflow: hidden;  /* 隐藏溢出内容 */
overflow: scroll;  /* 滚动查看溢出内容 */
```

### pointer-events

控制元素是否响应触摸事件。

**值类型**：`auto` | `none` | `box-none`（仅 RN 支持）| `box-only`（仅 RN 支持）

> [!tip] 💡 RN 特有值
>
> - `box-none`：当前元素不响应，但子元素可响应
> - `box-only`：当前元素响应，但子元素不响应

```css
pointer-events: auto;     /* 正常响应事件 */
pointer-events: none;     /* 不响应事件 */
pointer-events: box-none; /* 仅 RN 支持 */
```

### justify-content

设置主轴方向的对齐方式。

**值类型**：`flex-start` | `flex-end` | `center` | `space-between` | `space-around` | `space-evenly`

```css
justify-content: flex-start;    /* 起始对齐（默认） */
justify-content: center;        /* 居中对齐 */
justify-content: space-between; /* 两端对齐 */
```

### align-items

设置交叉轴方向的对齐方式。

**值类型**：`flex-start` | `flex-end` | `center` | `stretch` | `baseline`

```css
align-items: stretch;    /* 拉伸填充（默认） */
align-items: center;     /* 居中对齐 */
align-items: flex-start; /* 起始对齐 */
```

### align-content

设置多行内容在交叉轴的对齐方式。

**值类型**：`flex-start` | `flex-end` | `center` | `stretch` | `space-between` | `space-around` | `space-evenly`

```css
align-content: flex-start;    /* 起始对齐 */
align-content: space-between; /* 行间等距分布 */
```

### align-self

设置单个子元素在交叉轴的对齐方式。

**值类型**：`auto` | `flex-start` | `flex-end` | `center` | `stretch` | `baseline`

```css
align-self: auto;      /* 继承父元素 align-items */
align-self: center;    /* 居中对齐 */
align-self: flex-end;  /* 末尾对齐 */
```

### flex-direction

设置主轴方向。

**值类型**：`row` | `row-reverse` | `column` | `column-reverse`

```css
flex-direction: row;          /* 水平排列（默认） */
flex-direction: column;       /* 垂直排列 */
flex-direction: row-reverse;  /* 水平反向排列 */
```

### flex-wrap

设置是否允许换行。

**值类型**：`nowrap` | `wrap` | `wrap-reverse`

> [!tip] 注意：当 `flex-wrap: wrap` 时，`align-items: center` 不生效

```css
flex-wrap: nowrap; /* 不换行（默认） */
flex-wrap: wrap;   /* 允许换行 */
```

### flex-grow

设置元素的放大系数。

**值类型**：`number`（≥ 0，默认 0）

```css
flex-grow: 0; /* 不放大（默认） */
flex-grow: 1; /* 等比放大 */
flex-grow: 2; /* 放大系数为 2 */
```

### flex-shrink

设置元素的收缩系数。

**值类型**：`number`（≥ 0，默认 0）

```css
flex-shrink: 0; /* 不收缩（默认） */
flex-shrink: 1; /* 允许收缩 */
```

### flex-basis

设置元素在主轴上的初始大小。

**值类型**：`auto` | `number`，支持[所有数值单位](#numeric-units)

> [!important] 优先级规则
>
> - `flex-direction: row` 时，`flex-basis` 覆盖 `width`
> - `flex-direction: column` 时，`flex-basis` 覆盖 `height`
> - `flex-basis: auto` 时，使用 `width/height` 值

```css
flex-basis: auto; /* 使用 width/height 值（默认） */
flex-basis: 100px; /* 主轴方向固定为 100px */
flex-basis: 50%;   /* 主轴方向占父容器 50% */
```

### flex

`flex-grow`、`flex-shrink`、`flex-basis` 的简写属性。

**值类型**：`none` | `auto` | `initial` | `<flex-grow>` | `<flex-grow> <flex-shrink>` | `<flex-grow> <flex-basis>` | `<flex-grow> <flex-shrink> <flex-basis>`

```css
flex: 1;        /* flex: 1 1 0 */
flex: auto;     /* flex: 1 1 auto */
flex: none;     /* flex: 0 0 auto */
flex: 2 1 100px; /* grow: 2, shrink: 1, basis: 100px */
```

### flex-flow

`flex-direction` 和 `flex-wrap` 的简写属性。

**值类型**：`<flex-direction>` | `<flex-wrap>` | `<flex-direction> <flex-wrap>`

```css
flex-flow: row;         /* 仅设置方向 */
flex-flow: row nowrap;  /* 方向 + 换行 */
```

### gap / row-gap / column-gap

设置行列间距。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

> [!important] Mpx 增强
>
> - `gap` 支持单值和双值，单值同时设置行列间距，双值按 `row-gap column-gap` 展开
> - 百分比值会在运行时换算为数值，`row-gap` 基于 `parent-height`，`column-gap` 基于 `parent-width`

```css
gap: 16px;          /* 行列间距都是 16px */
gap: 20px 10px;     /* 行间距 20px，列间距 10px */
row-gap: 20px;      /* 仅行间距 */
column-gap: 10px;   /* 仅列间距 */
gap: 10% 20%;       /* 行间距基于父高度，列间距基于父宽度 */
```

### inset

`top`、`right`、`bottom`、`left` 的定位偏移简写。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

> [!important] Mpx 增强
>
> RN 0.74+ 支持 `inset` 单值，Mpx 会保留单值写法；2-4 值写法会展开为 `top`、`right`、`bottom`、`left`。

```css
inset: 0;                 /* 单值透传给 RN */
inset: 10px 20px;         /* 展开为 top/right/bottom/left：上下 10px，左右 20px */
inset: 1px 2px 3px 4px;   /* 展开为 top/right/bottom/left：上 | 右 | 下 | 左 */
```

### width / height

设置元素的宽度和高度。

**值类型**：`auto` | `number`，支持[所有数值单位](#numeric-units)

```css
width: auto;  /* 自动宽度 */
width: 100px; /* 固定宽度 */
width: 50%;   /* 百分比宽度 */
```

### max-width / max-height / min-width / min-height

设置元素的最大/最小尺寸。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
max-width: 500px;  /* 最大宽度 */
min-height: 100px; /* 最小高度 */
```

### aspect-ratio

设置元素的宽高比。

**值类型**：`auto` | `number` | `<width> / <height>`

```css
aspect-ratio: 1;       /* 正方形 */
aspect-ratio: 16 / 9;  /* 16:9 比例 */
aspect-ratio: auto;    /* 自动比例 */
```

### margin

设置外边距。

**值类型**：`auto` | `number`，支持[所有数值单位](#numeric-units)

> [!important] 💡 Mpx 增强
>
> RN 原生仅支持单值 `margin`，可设置多值是由框架按简写逻辑在编译时处理的，多值语法仅在 class 类中支持

```css
margin: 10px;               /* 四边相同（RN 原生支持） */
margin: 10px 20px;          /* 上下 | 左右（Mpx 增强） */
margin: 10px 20px 15px;     /* 上 | 左右 | 下（Mpx 增强） */
margin: 10px 20px 15px 5px; /* 上 | 右 | 下 | 左（Mpx 增强） */
```

### margin-top / margin-right / margin-bottom / margin-left

设置单边外边距。

**值类型**：`auto` | `number`，支持[所有数值单位](#numeric-units)

```css
margin-top: 10px;    /* 上边距 */
margin-left: auto;   /* 左边距自动 */
```

### padding

设置内边距。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

> [!important] 💡 Mpx 增强
>
> RN 原生仅支持单值 `padding`，可设置多值是由框架按简写逻辑在编译时处理的，多值语法仅在 class 类中支持

```css
padding: 10px;               /* 四边相同（RN 原生支持） */
padding: 10px 20px;          /* 上下 | 左右（Mpx 增强） */
padding: 10px 20px 15px;     /* 上 | 左右 | 下（Mpx 增强） */
padding: 10px 20px 15px 5px; /* 上 | 右 | 下 | 左（Mpx 增强） */
```

### padding-top / padding-right / padding-bottom / padding-left

设置单边内边距。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
padding-top: 10px;    /* 上内边距 */
padding-left: 20px;   /* 左内边距 */
```

### border

边框的简写属性。

**值类型**：`<border-width>` || `<border-style>` || `<border-color>`

> [!important] 💡 Mpx 增强
>
> 按值类型识别并展开为 `border-width`、`border-style`、`border-color`，合法值不强制书写顺序；缺省 `border-style` 时按 CSS 规范补为 `none`，最终在运行时统一清除边框；`border-width` 仅支持数值单位和 `hairlineWidth`，不支持 `thin` / `medium` / `thick`

```css
border: 1px solid red;
border: red solid 1px;
border: solid #e5e5e5;
border: none;             /* 最终清除边框 */
border: 1px none red;     /* border-style 为 none，最终清除边框 */
```

### border-width

设置边框宽度。

> [!important] 💡 Mpx 增强
>
> RN 原生仅支持设置单值，可设置多值是由框架按简写逻辑在编译时处理的，多值语法仅在 class 类中支持
> 
**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
border-width: 1px;                /* 四边相同 */
border-width: 1px 2px;            /* 上下 | 左右 */
border-width: 1px 2px 3px 4px;    /* 上 | 右 | 下 | 左 */
```

### border-color

设置边框颜色。

> [!important] 💡 Mpx 增强
>
> RN 原生仅支持设置单值，可设置多值是由框架按简写逻辑在编译时处理的，多值语法仅在 class 类中支持
>
**值类型**：`color`，参考[色值类型支持](#color-value-support)

```css
border-color: red;              /* 四边相同 */
border-color: red blue;         /* 上下 | 左右 */
border-color: red blue green;   /* 上 | 左右 | 下 */
```

### border-style

设置边框样式。

**值类型**：`solid` | `dotted` | `dashed` | `none`

> [!tip] 注意
> RN 不支持单独设置各边的样式，只能整体设置，所以 RN 上 border-style 不支持简写形式；`border-style: none` 会在运行时转换为 `border-width: 0`

```css
border-style: solid;  /* 实线 */
border-style: dotted; /* 点线 */
border-style: dashed; /* 虚线 */
border-style: none;   /* 清除边框 */
```

### border-radius

设置圆角半径。
> [!important] 💡 Mpx 增强
>
> RN 原生仅支持设置单值，可设置多值是由框架按简写逻辑在编译时处理的，多值语法仅在 class 类中支持

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
border-radius: 5px;           /* 四角相同 */
border-radius: 5px 10px;      /* 对角线 */
border-radius: 5px 10px 15px 20px; /* 左上 | 右上 | 右下 | 左下 */
```

### border-top-left-radius / border-top-right-radius / border-bottom-left-radius / border-bottom-right-radius

设置单个角的圆角大小。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
border-top-left-radius: 5px;     /* 左上角 */
border-top-right-radius: 10px;   /* 右上角 */
border-bottom-left-radius: 2px;  /* 左下角 */
border-bottom-right-radius: 8px; /* 右下角 */
```

### border-top / border-right / border-bottom / border-left

单边边框的简写属性。

**值类型**：`<border-width>` || `<border-style>` || `<border-color>`

> [!important] 💡 Mpx 增强
>
> 按值类型识别并展开，合法值不强制书写顺序：
> - `<border-width>` → `border-*-width`（对应方向）
> - `<border-color>` → `border-*-color`（对应方向）
> - `<border-style>` → `border-style`（RN 不支持单边 `border-*-style`，统一作用于四边）

```css
border-top: 1px solid red;    /* 上边框：宽度 样式 颜色 */
border-top: red solid 1px;    /* 顺序不敏感 */
border-left: 2px dotted blue; /* 左边框：宽度 样式 颜色 */
border-left: none;            /* border-style 为 none，最终清除边框 */
```

### outline / outline-style

外轮廓相关属性。

**值类型**：

- `outline`：`<outline-width>` || `<outline-style>` || `<outline-color>`
- `outline-style`：`solid` | `dotted` | `dashed` | `none`

> [!important] Mpx 增强
>
> - `outline` 按值类型识别并展开为 `outline-width`、`outline-style`、`outline-color`，合法值不强制书写顺序
> - `outline` 与 `border` 使用一致的缺省值：缺省 `outline-width` 时补 `3px`，缺省 `outline-style` 时补 `none`
> - `outline: none`、`outline: 0`、`outline: 1px none red` 和 `outline-style: none` 会在运行时转换为 `outline-width: 0`
> - `outline` 系属性在 RN 0.76+ 生效；更低版本会被 RN 忽略

```css
outline: 1px solid red;
outline: red solid 1px;
outline: solid;          /* 补 outline-width: 3px */
outline: none;           /* 最终清除 outline */
outline-style: none;     /* 最终清除 outline */
```

### background

背景的简写属性。

**值类型**：`<background-image>` | `<background-color>` | `<background-size>` | `<background-repeat>` | `<background-position>`，具体每个属性的支持情况详见各属性的介绍文档

> [!tip] 注意
> 仅 `view` 组件支持

```css
background: url("image.jpg") no-repeat center;
background: url("image.jpg") no-repeat center/cover;
background: linear-gradient(45deg, red, blue);
background: #f0f0f0;
```

### background-color

设置背景颜色。

**值类型**：`color`，参考[色值类型支持](#color-value-support)

```css
background-color: red;
background-color: #ff0000;
background-color: rgba(255, 0, 0, 0.5);
```

### background-image

设置背景图片或渐变。

**值类型**：`url()` | `linear-gradient()`

> [!tip] 注意
> - 背景图和背景色仅 `<view>` 组件支持，且需要通过 `enable-background` 属性开启支持
> - `url()` 仅支持位图；SVG 图片会输出错误并丢弃，不影响 `linear-gradient()` 渐变背景
> - 渐变不支持 `turn`、`px` 单位，仅支持百分比

```css
background-image: url("https://example.com/image.jpg");
background-image: linear-gradient(45deg, blue, red);
background-image: linear-gradient(to right, blue 0%, red 100%);
```

### background-size

设置背景图片大小。
> [!tip] 注意
> - 仅 `<view>` 组件支持
> - 支持一个值，这个值指定图片的宽度，图片的高度隐式的为 auto；支持两个值，第一个值指定图片的宽度，第二个值指定图片的高度；不支持逗号分隔的多个值

**值类型**：`cover` | `contain` | `auto` | `number`

```css
background-size: cover;    /* 覆盖容器 */
background-size: contain;  /* 完整显示 */
background-size: 50% 25%;  /* 宽度 高度 */
```

### background-repeat

设置背景图片重复方式。

**值类型**：`no-repeat`

> [!tip] 注意
> 仅 `view` 组件支持

```css
background-repeat: no-repeat;

/* 不支持 */
background-repeat: repeat;
```

### background-position

设置背景图片位置。
> [!tip] 注意
> 仅 `view` 组件支持

**值类型**：`center` | `left` | `right` | `top` | `bottom` | `number`

```css
background-position: center;      /* 居中 */
background-position: 10px 20px;   /* x y 坐标 */
background-position: right 10px bottom 10px; /* 右下角偏移 */

/* 不支持 */
background-position: 1cm 2cm;
background-position: 10ch 8em;
background-position: right 3em bottom 10px;
```

### box-shadow

设置阴影颜色、阴影偏移量、阴影模糊半径。

**值类型**：`<offset-x> <offset-y> <blur-radius> <spread-radius> <color>`

> [!important] 💡 Mpx 增强
>
> RN 旧版本不支持 `box-shadow` 属性，Mpx 按 RN 支持的 `shadowOffset`、`shadowRadius`、`shadowColor` 属性转换
>
> **简写规则**：
> - 按 `offset-x` `offset-y` `blur-radius` `spread-radius` `color` 顺序赋值
> - 不支持的属性会被忽略，值校验不合法时跳过该值继续校验下一个
> - 在设置 `box-shadow` 有效值的情况下，iOS 下会自动添加 `shadowOpacity: 1` 来展示阴影

**值类型详细说明**：
- `offset-x` / `offset-y` / `blur-radius`：`number`，支持[所有数值单位](#numeric-units)
- `color`：`color`，参考[色值类型支持](#color-value-support)

```css
/* offset-x | offset-y | blur-radius | color */
box-shadow: 0 1px 3px rgba(139, 0, 0, 0.32);

/* offset-x | offset-y | blur-radius | spread-radius | color */
/* spread-radius 不支持，1px 会被忽略 */
box-shadow: 2px 2px 2px 1px rgba(0, 0, 0, 0.2);
```

> [!warning] 平台差异与限制
>
> - **Android**：仅支持 `shadowColor`，所以框架在 android 模式下不会添加 shadowOffset/shadowRadius
> - **iOS**：支持 `shadowOffset` / `shadowRadius` / `shadowColor` / `shadowOpacity`
> - **均不支持**：`spread-radius`（阴影扩散半径）
> - **布局限制**：与 `overflow: hidden` 同时使用时，RN 无法正常展示阴影，需单独新增节点
> - **RN 0.76+**：新架构支持原生 `boxShadow` 属性

### color

设置文本颜色。

**值类型**：`color`，参考[色值类型支持](#color-value-support)

> **💡 提示**：遵循[文本样式继承规则](#text-style-inheritance)

```css
color: red;
color: #ff0000;
color: rgba(255, 0, 0, 0.8);
```

### font-family

设置字体。

**值类型**：`string`

> [!tip] 注意
>
> - 仅支持设置单一字体
> - RN 输出不支持通过 `@font-face` 引入字体文件；编译时会发出 warning 并移除该声明
> - 使用自定义字体时，需先在 RN 宿主环境中安装，再通过 `font-family` 引用
> - 遵循[文本样式继承规则](#text-style-inheritance)
> - 若目标端（如 Android）缺少对应字体或跨端字体名不一致，可通过 [`mpx.config.rnConfig.fontFamilyFallback`](./application-api.md#font-family-fallback) 全局配置字体兜底样式

```css
font-family: PingFangSC-Regular;
```

### font

设置字体简写，会展开为 `font-style`、`font-variant`、`font-weight`、`font-size`、`line-height`、`font-family` 等长属性。

**值类型**：`[font-style] [small-caps] [font-weight] font-size [ / line-height ] font-family`

> [!tip] 注意
>
> - `font-size` 与 `font-family` 必填
> - `font-family` 多字体 fallback 会自动取首值并去除引号
> - `/` 两侧可以有空格

```css
font: 16px PingFangSC-Regular;
font: italic bold 16px / 1.5 Arial;
```

### font-size

设置字体大小。

**值类型**：`number`，支持[所有数值单位](#numeric-units)

> [!tip] 注意
>
> - 遵循[文本样式继承规则](#inheritance-rule)
> - 百分比计算规则详见[百分比计算规则](#percentage-calculation-rules)

```css
font-size: 16px;
font-size: 1.2rem;
font-size: 120%; /* 优先基于当前或继承字号计算 */
```

### font-weight

设置字体粗细。

**值类型**：`normal` | `bold` | `100` | `200` | `300` | `400` | `500` | `600` | `700` | `800` | `900`

> [!tip] 注意
>
> - 遵循[文本样式继承规则](#inheritance-rule)
> - 若在自定义字体图标上加 `font-weight`，可能会导致在某些安卓机型上不展示图标或者图标展示异常
> - 100，200，300，400，500，600，800，900 在 RN 上是字符串类型而非数值类型，非字符串类型可能会导致某些安卓机型异常


```css
font-weight: normal; /* 400 */
font-weight: bold;   /* 700 */
font-weight: 600;
```

### font-style

设置字体样式。

**值类型**：`normal` | `italic`

```css
font-style: normal;
font-style: italic;
```

### line-height

设置行高。

**值类型**：`number`，支持[所有数值单位](#numeric-units)和百分比

> [!tip] 注意
>
> - 遵循[文本样式继承规则](#inheritance-rule)
> - 百分比计算规则详见[百分比计算规则](#percentage-calculation-rules)
> - 百分比和 unit-less 倍率会按最终文本节点合并后的 `font-size` 计算；数值型 `lineHeight` 是绝对行高

```css
line-height: 20px;   /* 固定行高 */
line-height: 1.5;    /* 相对倍数 */
line-height: 150%;   /* 百分比 */
```

### text-align

设置文本对齐方式。

> [!tip] 注意
>
> 遵循[文本样式继承规则](#inheritance-rule)

**值类型**：`left` | `right` | `center` | `justify`

```css
text-align: left;    /* 左对齐 */
text-align: center;  /* 居中对齐 */
text-align: justify; /* 两端对齐 */
```

### vertical-align

设置行内文本的垂直对齐方式。

**值类型**：`auto` | `top` | `bottom` | `middle`

> [!tip] 注意
> - 遵循[文本样式继承规则](#inheritance-rule)
> - 仅 Android 支持

```css
vertical-align: middle; /* 垂直居中 */
vertical-align: top;    /* 顶部对齐 */
```

### text-decoration

文本装饰线的简写属性。

**值类型**：`<text-decoration-line>` || `<text-decoration-style>` || `<text-decoration-color>`

> [!tip] 注意
>
> - 按值类型识别并展开为 `text-decoration-line`、`text-decoration-style`、`text-decoration-color`，合法值不强制书写顺序
> - `text-decoration-line` 唯一支持的多值组合是 `underline line-through`；`none` 只作为单值生效
> - 赋值过程中，如遇到不支持的属性会忽略该属性；若属性值校验不合法，则忽略该值，继续校验下一个值是否合法，合法则赋值，不合法则继续校验下一个值
> - RN 原生不支持 `text-decoration` 简写，可使用是由框架编译和运行时处理
> - Android / Harmony 下 `<text-decoration-style>` 仅支持 `solid`；`<text-decoration-color>` 因不支持不会添加
> - 遵循[文本样式继承规则](#inheritance-rule)

```css
text-decoration: underline;           /* 下划线 */
text-decoration: line-through;        /* 删除线 */
text-decoration: underline dotted red; /* 样式 + 颜色（iOS；Android / Harmony 仅支持 solid 样式） */
text-decoration: red underline solid; /* 顺序不敏感（iOS） */
text-decoration: underline line-through red; /* 下划线 + 删除线 */
```

### text-transform

设置文本大小写转换。

> [!tip] 注意
>
> 遵循[文本样式继承规则](#inheritance-rule)

**值类型**：`none` | `uppercase` | `lowercase` | `capitalize`

```css
text-transform: uppercase;  /* 大写 */
text-transform: lowercase;  /* 小写 */
text-transform: capitalize; /* 首字母大写 */

/** 不支持 **/
text-transform: full-width;
text-transform: full-size-kana;
text-transform: math-auto;
```

### letter-spacing

设置字符间距。
> [!tip] 注意
>
> 遵循[文本样式继承规则](#inheritance-rule)

**值类型**：`number`，支持[所有数值单位](#numeric-units)

```css
letter-spacing: 2px;   /* 字符间距 2px */
letter-spacing: 2rpx; /* 字符间距 2rpx */
```

### text-shadow

设置文本阴影偏移量、模糊半径和颜色。

**值类型**：`<color>? && <offset-x> <offset-y> <blur-radius>?`

> [!important] 💡 Mpx 增强
>
> RN 不支持 `text-shadow` 属性，Mpx 按 RN 支持的 `textShadowOffset`、`textShadowRadius`、`textShadowColor` 属性转换
>
> **简写规则**：
> - `<offset-x>` 与 `<offset-y>` 必填；`<blur-radius>` 与 `<color>` 可选
> - 颜色可以写在长度组前后任意位置
> - 长度组内部保持顺序：第一个长度为 `offset-x`，第二个长度为 `offset-y`，第三个长度为 `blur-radius`
> - 编译时和运行时如缺省 `<offset-y>` 都会发出 warn 并按 `0` 兜底
> - 不支持的属性会被忽略，值校验不合法时跳过该值继续校验下一个
> - 遵循[文本样式继承规则](#inheritance-rule)

**值类型详细说明**：
- `offset-x` / `offset-y` / `blur-radius`：`number`，支持[所有数值单位](#numeric-units)
- `color`：`color`，参考[色值类型支持](#color-value-support)

```css
/* offset-x | offset-y | blur-radius | color */
text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);

/* offset-x | offset-y | color（省略模糊半径） */
text-shadow: 2px 2px #000;

/* color | offset-x | offset-y | blur-radius */
text-shadow: #000 2px 2px 4px;
```

### font-variant

> [!tip] 注意
>
> 遵循[文本样式继承规则](#inheritance-rule)

设置字体变体。

**值类型**：`small-caps` | `oldstyle-nums` | `lining-nums` | `tabular-nums` | `proportional-nums`

```css
font-variant: small-caps;     /* 小型大写字母 */
font-variant: tabular-nums;   /* 等宽数字 */
font-variant: small-caps tabular-nums; /* 支持空格分隔的多值 */
```

### direction

设置文本书写方向。

**值类型**：`ltr` | `rtl` | `inherit`

```css
direction: ltr; /* 从左到右 */
direction: rtl; /* 从右到左 */
```

### user-select

控制用户是否可以选择文本。

**值类型**：`auto` | `text` | `none` | `contain` | `all`

```css
user-select: none; /* 禁止选择 */
user-select: text; /* 允许选择 */
```

### transform

设置元素变换。

**值类型**：`string` | `array`

```css
/* CSS 字符串格式 */
transform: translateX(50px) rotate(45deg);
transform: scale(1.2) skewX(10deg);

/* RN 数组格式，仅 rn 支持 */
transform: [{translateX: 50}, {rotate: '45deg'}];
```
> [!tip] 注意
>
> 1.RN transform 不支持 scaleZ/scale3d/translateZ/translate3d/rotate3d/matrix3d
> 2.skew/skewX/skewY 在 RN Android 上不生效

### transform-origin

设置视图变换的原点，默认情况下，变换的原点是中心。

**值类型**：
- **单值**：该值必须是 `px`、百分比或关键字 `left`、`center`、`right`、`top` 和 `bottom` 之一
- **双值**：第一个值代表 X 偏移，必须是 `px`、百分比或关键字 `left`、`center` 和 `right` 之一；第二个值代表 Y 偏移，必须是 `px`、百分比或关键字 `top`、`center` 和 `bottom` 之一
- **三值**：前两个值与双值语法相同，第三个值代表 Z 偏移，必须是 `px`

```css
/* 单值 */
transform-origin: center;        /* 关键字 */
transform-origin: 50%;           /* 百分比 */
transform-origin: 10px;          /* px 值 */

/* 双值 */
transform-origin: left top;      /* 关键字组合 */
transform-origin: 50% 50%;       /* 百分比 */
transform-origin: 10px 20px;     /* px 值 */

/* 三值 */
transform-origin: 50% 50% 30px;  /* X Y Z 坐标 */
transform-origin: left top 10px; /* 关键字 + Z 偏移 */
```

### backface-visibility

设置背面可见性。

> [!tip] 注意
>
> 仅 `<view>` 组件支持

**值类型**：`visible` | `hidden`

```css
backface-visibility: hidden; /* 背面隐藏 */
```

### object-fit

设置替换元素的内容应该如何适应到其使用高度和宽度确定的框。

> [!tip] 注意
>
> 仅 `<view>` 组件支持

**值类型**：`cover` | `contain` | `fill` | `scale-down`

```css
object-fit: fill;       /* 拉伸填满，可能变形 */
object-fit: contain;    /* 完整显示，保持比例 */
object-fit: cover;      /* 覆盖填充，保持比例，可能裁剪 */
object-fit: scale-down; /* 缩小显示 */
```


## 跨端动画 {#cross-platform-animation}
基础组件 view 支持 `createAnimation` API 和 CSS transition 两种动画形式：通过 `animation` 属性传入 API 动画数据，通过 class 或 style 设置 transition 样式。

动画类型在首次渲染时确定，同一实例不能在 API 和 CSS transition 之间切换。自动检测时，只要样式中声明了 `transition` 或 `transition-property`，即使没有设置时长，也优先使用 CSS transition。需要优先使用 API 动画时，显式设置 `enable-animation="api"`。

`enable-animation="transition"` 只指定动画类型，首次渲染时仍须声明过渡属性。完整取值见 [view 属性说明](./component.md#view)。

### createAnimation 动画API {#create-animation-api}

创建一个动画实例 animation，调用实例的方法来描述动画，最后通过动画实例的 export 方法导出动画数据传递给组件的 animation 属性。
详情参考以下动画部分微信小程序文档，以下仅描述支持能力有差异部分：

#### [wx.createAnimation](https://developers.weixin.qq.com/miniprogram/dev/api/ui/animation/wx.createAnimation.html)
- 参数 timingFunction 不支持 step-start 和 step-end

#### [动画实例 animation](https://developers.weixin.qq.com/miniprogram/dev/api/ui/animation/Animation.html) {#animation-instance}
- translateZ() 不支持
- translate3d() 不支持
- rotate3d() 不支持
- rotateZ() 不支持
- scaleZ() 不支持
- scale3d() 不支持
- animation.matrix() 不支持
- animation.matrix3d() 不支持

### CSS transition

首次渲染时通过 `transition-property` 或 `transition` 简写指定过渡属性。同一组件实例的过渡属性列表必须保持不变，不支持动态添加、移除或替换属性。

仅在首次过渡开始前或上一次过渡结束后，才能更新 `transition-duration`、`transition-delay` 和 `transition-timing-function`，包括 `transition` 简写中的对应值。过渡期间（包括延迟阶段）不支持更新这三项配置。

例如，首次渲染时只声明过渡属性和初始值，触发首次过渡时通过 `wx:style` 同时设置时序和目标值。

```html
<view style="transition-property: opacity; opacity: 1" wx:style="{{ dynamicStyle }}" />
```

```js
// dynamicStyle 在 data 中初始化为 {}，在更新方法中执行以下赋值
this.dynamicStyle = {
  transitionDuration: '300ms',
  transitionDelay: '100ms',
  transitionTimingFunction: 'linear',
  opacity: 0.5
}
```

如需临时关闭下一次过渡，保留属性名，将时长和延迟都设为 `0s`。仅将时长设为 `0s` 仍会保留已设置的延迟。

```js
const dotTransition = computed(() => enableTransition.value
  ? 'transition: transform 0.5s ease-out 0.1s'
  : 'transition: transform 0s ease-out 0s')
```

> - 对 `translateX()`、`rotateY()` 等变换使用 `transition-property: transform`。`perspective` 和 `matrix` 仅更新样式，不参与插值。
> - 配置了过渡时，即使时长为 `0s`，同一条 `transform` 声明中也暂不支持存在重复变换轴的组合，例如 `transform: translateX(10px) rotate(90deg) translateX(-10px)` 中的 `translateX()` 出现了两次。
> - 过渡的起始值和目标值须使用相同类型的单位。例如，`margin-top` 可从 `10px` 过渡到 `100px`，也可从 `1%` 过渡到 `100%`，不支持从 `10px` 过渡到 `100%`。

#### [transition](https://developer.mozilla.org/en-US/docs/Web/CSS/transition)
```css
/**** 支持 */
/* property name | duration */
transition: margin-right 4s;
/* property name | duration | delay */
transition: margin-right 4s 1s;
/* property name | duration | easing function */
transition: margin-right 4s ease-in-out;
/* property name | duration | easing function | delay */
transition: margin-right 4s ease-in-out 1s;

/* Apply to 2 properties */
transition: margin-right 4s, color 1s;
```
```css
/* 简写中省略属性名时，需同时声明 transition-property */
transition: 200ms linear 50ms;
transition-property: opacity;
```
```css
/**** 不支持：property 不支持设置为 all  */
transition: all 0.5s ease-out
```

#### [transition-property](https://developer.mozilla.org/en-US/docs/Web/CSS/transition-property)

不支持设置为 all，不支持自定义
> 支持的 property 合集有：
> transform（包括 rotateX rotateY rotateZ scaleX scaleY skewX skewY translateX translateY）opacity backgroundColor width height top right bottom left color borderColor borderBottomColor borderLeftColor borderRightColor borderTopColor borderTopLeftRadius borderTopRightRadius borderBottomLeftRadius borderBottomRightRadius borderRadius borderBottomWidth borderLeftWidth borderRightWidth borderTopWidth borderWidth margin marginBottom marginLeft marginRight marginTop maxHeight maxWidth minHeight minWidth padding paddingBottom paddingLeft paddingRight paddingTop
```css
/**** 支持 */
transition-property: height;
transition-property: height, color;
```
```css
/**** 不支持 */
transition-property: all;
/* <custom-ident> values */
transition-property: test_05;
transition-property: -specific;
transition-property: sliding-vertically;
transition-property: test1, animation4;
transition-property: all, -moz-specific, sliding;
transition-property: inherit;
transition-property: initial;
transition-property: revert;
transition-property: revert-layer;
transition-property: unset;
```

#### [transition-duration](https://developer.mozilla.org/zh-CN/docs/Web/CSS/transition-duration)

```css
/**** 支持 */
transition-duration: 6s;
transition-duration: 120ms;
transition-duration: 1s, 15s;
transition-duration: 10s, 30s, 230ms;
```

#### [transition-delay](https://developer.mozilla.org/zh-CN/docs/Web/CSS/transition-delay)

```css
/**** 支持 */
transition-delay: 3s;
transition-delay: 2s, 4ms;
```

#### [transition-behavior](https://developer.mozilla.org/en-US/docs/Web/CSS/transition-behavior)

不支持

#### [transition-timing-function](https://developer.mozilla.org/en-US/docs/Web/CSS/transition-timing-function)

仅支持 ease、ease-in、ease-out、ease-in-out、linear、cubic-bezier()，不支持 step-start、step-end、steps()

### CSS animation

暂不支持

### 动画监听事件 {#animation-event-listener}

#### transitionend

- CSS transition 结束或 wx.createAnimation 结束一个阶段时触发
- 不属于冒泡事件，需要绑定在真正发生了动画的节点上才会生效
- RN 端使用 CSS transition 时，`bindtransitionend` 不支持在过渡期间（包括延迟阶段）切换方法名，此时仅切换方法名，本次过渡结束时仍可能调用原方法，不推荐使用动态绑定

```html
<!-- 不推荐动态绑定方法名 -->
<view style="transition: opacity 300ms linear; opacity: {{opacity}}"
      bindtransitionend="{{useB ? 'onEndB' : 'onEndA'}}" />

<!-- 推荐固定绑定方法名，在事件触发时根据 `useB` 的最新值调用 `onEndA` 或 `onEndB` -->
<view style="transition: opacity 300ms linear; opacity: {{opacity}}"
      bindtransitionend="onTransitionEnd" />
```

```js
// 在事件触发时根据 `useB` 的最新值调用 `onEndA` 或 `onEndB`
onTransitionEnd (event) {
  if (this.useB) {
    this.onEndB(event)
  } else {
    this.onEndA(event)
  }
}
```

#### animationstart

暂不支持

#### animationiteration

暂不支持

#### animationend

暂不支持
