# RN 样式差异

本页以 [样式基准](../base/style-reference.md) 为基础，描述 RN 的支持范围、限制、行为差异与专属扩展。通用样式用法沿用基准，具体属性按下方支持表核对。

## 目录

- [样式规则与选择器](#样式规则与选择器)
  - [样式编写方式](#样式编写方式)
  - [类名和样式绑定](#类名和样式绑定)
  - [选择器支持](#选择器支持)
- [尺寸单位](#尺寸单位)
  - [基础单位](#基础单位)
  - [rpx 自动转换](#rpx-自动转换)
  - [样式计算基准与自定义](#样式计算基准与自定义)
  - [百分比计算规则](#百分比计算规则)
- [样式引入与作用范围](#样式引入与作用范围)
  - [样式隔离](#样式隔离)
  - [外部样式类](#外部样式类)
- [页面与组件宿主](#页面与组件宿主)
- [样式能力支持情况](#样式能力支持情况)
  - [颜色值支持](#颜色值支持)
  - [文本样式继承](#文本样式继承)
  - [简写属性支持](#简写属性支持)
  - [CSS 变量与函数](#css-变量与函数)
  - [媒体查询](#媒体查询)
  - [动画支持](#动画支持)
  - [背景图支持](#背景图支持)
- [样式属性支持详情](#样式属性支持详情)
  - [布局属性 (Flexbox)](#布局属性-flexbox)
  - [定位与层级](#定位与层级)
  - [尺寸与溢出](#尺寸与溢出)
  - [间距 (Margin/Padding)](#间距-marginpadding)
  - [边框 (Border)](#边框-border)
  - [背景 (Background)](#背景-background)
  - [文本与字体](#文本与字体)
  - [变换 (Transform)](#变换-transform)
  - [阴影与不透明度](#阴影与不透明度)
  - [动画 (Animation)](#动画-animation)
  - [其他属性](#其他属性)
  - [不支持的属性](#不支持的属性)

## 样式规则与选择器

### 样式编写方式

Mpx 在 RN 平台支持使用标准的 CSS 语法编写样式，与小程序平台保持一致。按本文支持范围使用 CSS 属性与选择器。

```html
<style>
  .container {
    width: 750rpx;
    padding: 20rpx;
    background-color: #fff;
  }
</style>
```

框架会自动处理样式的平台适配和转换。

### 类名和样式绑定

Mpx 在 RN 平台完整支持静态和动态的类名及样式绑定，与小程序平台保持一致。

#### 静态类名和样式

可以直接使用 `class` 和 `style` 属性：

```html
<template>
  <view class="container" style="color: red;"> 静态样式 </view>
</template>
```

#### 动态类名绑定（wx:class）

`wx:class` 支持对象语法和数组语法，可以与静态 `class` 属性同时使用。

**对象语法：**

```html
<view
  class="outer"
  wx:class="{{ {active: isActive, disabled: isDisabled} }}"
></view>
```

**数组语法：**

```html
<view class="outer" wx:class="{{ ['active', 'primary'] }}"></view>
```

#### 动态样式绑定（wx:style）

`wx:style` 支持对象语法和数组语法，可以与静态 `style` 属性同时使用。

**对象语法：**

```html
<view
  style="color: red;"
  wx:style="{{ {fontSize: '16px', fontWeight: 'bold'} }}"
></view>
```

**数组语法：**

```html
<view wx:style="{{ [baseStyle, activeStyle] }}"></view>
```

**注意事项：**

- 样式名必须使用驼峰写法（如 `fontSize`），不允许使用横杠写法（如 `font-size`），横杠写法会导致微信小程序模板编译报错
- `wx:class` 和 `wx:style` 在运行时动态计算，性能优良
- 支持与静态 `class` 和 `style` 属性同时使用，会自动合并

### 选择器支持

RN 支持**单类选择器**，也支持 `page` 和 `:host`，后两者的限制见 [页面与组件宿主](#页面与组件宿主)；其他选择器按下表核对。

✅ **支持的选择器：**

```css
.container {
}
.button {
}
.text-primary {
}
.classA,
.classB {
} /* 逗号组合支持 */
page {
}
:host {
}
```

❌ **不支持的选择器：**

```css
view,
text {
} /* 标签选择器 */
.container .item {
} /* 后代选择器 */
.list > .item {
} /* 子选择器 */
.item + .item {
} /* 相邻选择器 */
.button:hover {
} /* 伪类选择器 */
.text::before {
} /* 伪元素选择器 */
[type="text"] {
} /* 属性选择器 */
.button.primary {
} /* 组合选择器 */
```

任意来源最终生成的伪类、伪元素、组合器及其他非支持选择器都会触发编译错误。手写 CSS、UnoCSS、其他预处理器和自定义 rule 使用完全相同的校验，不存在 UnoCSS `hover:` 等来源例外。点击态使用组件 `hover-class` 配合独立单类样式。

## 尺寸单位

Mpx 在 RN 平台支持多种 CSS 单位，并在运行时进行转换。

### 基础单位

| 单位 | 说明 | 转换规则 |
| --- | --- | --- |
| `px` | RN 逻辑像素，非物理像素 | 直接转换为 RN 的无单位数值 |
| `rpx` | 响应式像素 | `rpx值 × window.width / 750` |
| `%` | 百分比 | 转换为字符串形式（如 `'50%'`），由 RN 原生支持或框架处理 |
| `vw` | 视口宽度百分比 | `vw值 × window.width / 100` |
| `vh` | 视口高度百分比 | `vh值 × window.height / 100` |
| `hairlineWidth` | RN 特有极细线 | `StyleSheet.hairlineWidth` |

上表按默认 `dimensionsBase: 'window'` 表示；改为 `'screen'` 时，响应式单位使用对应的 Screen 宽高，见 [样式计算基准与自定义](#样式计算基准与自定义)。

### rpx 自动转换

`MpxWebpackPlugin.transRpxRules` 沿用 [rpx 自动转换基准](../base/style-reference.md#rpx-自动转换)，无需为 RN 额外开启；转换得到的 `rpx` 按 RN 选定的尺寸基准换算成数值，不输出 Web 的 `vw`。`designWidth` 只决定 `px → rpx` 的换算比例，最终 `rpx` 的计算基准见下方配置。

### 样式计算基准与自定义

`rpx`、`vw`、`vh`、媒体查询及 `onResize` 统一使用 `Mpx.config.rnConfig.dimensionsBase` 选中的尺寸，默认 `'window'`；需要基于屏幕尺寸时设为 `'screen'`。此配置须在首次尺寸计算前完成，首次读取后保持不变。所选尺寸变化时，依赖响应式单位或媒体查询的组件会重新计算样式，独立组件也支持。

同时支持通过运行时配置 `Mpx.config.rnConfig.customDimensions` 自定义样式计算基准：

```javascript
import mpx from "@mpxjs/core"

mpx.config.rnConfig = Object.assign({}, mpx.config.rnConfig, {
  customDimensions(dimensions) {
    const nextWindow = Object.assign({}, dimensions.window, {
      height: dimensions.window.height - 44
    })
    return {
      window: nextWindow,
      screen: dimensions.screen
    }
  }
})
```

配置生效后，样式按自定义后的 `dimensionsBase` 对应尺寸计算。上例在默认 `'window'` 下仅调整窗口高度，因此改变 `vh` 的换算基准；选择 `'screen'` 时需修改返回值中的 screen。读取处理后的尺寸可用 [getDimensionsInfo](./rn-script-reference.md#全局方法)。

### 百分比计算规则

跨端输出 RN 时， 部分百分比单位原生支持，而部分百分比单位则由框架进行计算抹平实现，详情如下：

1.  **原生支持（基于父节点宽高）**： `width`、`height`、`left`、`right`、`top`、`bottom`、`margin`、`padding` 等属性。

2.  **文本字号相关百分比**：`font-size` 百分比在文本样式透传阶段解析，基准优先使用继承文本样式中的 `font-size`，若不存在则使用默认字号 `16`；`line-height` 百分比和无单位倍率按各个 `text`、`input`、`textarea` 的最终字号计算。

    ```html
    <view style="font-size: 16px;">
      <text style="font-size: 120%;">文本内容</text>
    </view>
    ```

3.  **基于自身宽高计算**： `translateX`、`translateY`、`border-radius` 的百分比都是根据自身宽高来计算的（首次渲染不展示，在 `onLayout` 后计算生效）。其中 `translateX` / `translateY` 的百分比计算依赖 class 样式的编译转换；内联 `style` 中的字符串 transform 不会触发该计算。

4.  **calc() 函数内的百分比**：宽高和定位属性的 `calc()` 使用百分比时，按计算方向设置 `parent-width` 或 `parent-height`。`font-size` 和 `line-height` 可直接使用百分比，不支持在这两个属性的 `calc()` 中使用百分比。

## 样式引入与作用范围

通用引入方式见 [样式引入与作用范围基准](../base/style-reference.md#样式引入与作用范围)，RN 需注意：

- 页面、组件的类样式各自生效，父页面或父组件定义的类不会自动供子组件使用。公共样式可通过 `@import` 在需要的文件中引入，或通过 [外部样式类](#外部样式类) 定制内部节点。
- `app.mpx` 中的全局类可供页面和组件使用；组件样式独立并不意味着屏蔽 App 全局类。
- 对同一个类名，当前文件的定义优先于 App 全局定义，不会按浏览器层叠规则逐属性合并两者。UnoCSS 的全局工具类与层级规则见 [RN 原子 CSS 差异](./rn-atomic-css.md)。

### 样式隔离

通用概念见 [样式隔离基准](../base/style-reference.md#样式隔离)，RN 的页面和组件样式天然按文件独立：

- 无需通过 `<style scoped>` 或 `autoScopeRules` 开启隔离，省略 scoped 的样式区块也不会变为可影响其他组件的全局样式。
- `options.styleIsolation` / `options.addGlobalClass` 不用于切换 RN 的样式作用范围，不能靠这些选项共享父页面或父组件的类样式。
- 样式独立不阻断 App 全局类的使用，也不阻断 Mpx 的 [文本样式继承](#文本样式继承)。

### 外部样式类

声明、模板占位类和调用方式见 [外部样式类基准](../base/style-reference.md#外部样式类)，RN 需注意：

- 使用的名称还必须加入编译插件的 [externalClasses](../base/config-reference.md#模板与样式配置)；默认包含 `custom-class`、`i-class`，自定义数组会替换默认值。仅在组件脚本中声明不足以生效。
- 调用方传入的类按调用方可用的样式解析后传给子组件，不会让调用方的其他类样式进入子组件。
- 外部样式占位类避免与子组件本地类、App 全局类或 UnoCSS 工具类重名；存在同名可用类时，会优先使用该类，外部传入的样式不会参与合并。

## 页面与组件宿主

通用用法见 [页面与组件宿主基准](../base/style-reference.md#页面与组件宿主)，RN 需注意：

- **页面根节点**：`page` 样式作用于页面的根 `view`，默认具有 `flex: 1`、`height: 100%`。页面不会因此具备滚动能力，内容滚动需使用 `scroll-view`。
- **组件宿主类型**：普通组件的实体宿主为 `view`；通过编译配置 `customTextRules` 标记的文本组件使用 `text` 宿主，布局与样式按对应组件的支持范围处理，见 [RN 构造选项](./rn-script-reference.md#页面与组件构造选项)。
- **选择器限制**：`page`、`:host` 仅在样式顶层使用，不放在 `@media` 等嵌套规则内，也不与其他选择器组合；响应式样式改用内部节点的独立单类，并遵循 [媒体查询限制](#媒体查询)。
- **虚拟宿主的配置方式**：是否生成实体宿主由编译插件的 [autoVirtualHostRules](../base/config-reference.md#模板与样式配置) 决定，仅在组件脚本中设置 `options.virtualHost` 不会移除宿主。命中规则的组件没有实体 `:host` 节点，也不能按组件节点测量；布局按 [虚拟宿主基准](../base/style-reference.md#虚拟宿主) 调整。

## 样式能力支持情况

### 颜色值支持

支持以下颜色值格式：

- **Named Color**: 预定义颜色名称（如 `red`、`blue`）
- **Hex Color**: 十六进制颜色（如 `#090`、`#009900`）
- **RGB/RGBA**: `rgb(34, 12, 64)`、`rgba(34, 12, 64, 0.6)`
- **HSL/HSLA**: `hsl(30, 100%, 50%)`
- **HWB**: `hwb(90 10% 10%)`
- **Color Ints**: RN 特有格式（如 `0xff00ff00`）

### 文本样式继承

Mpx 框架抹平了平台差异，使 `view` 等容器节点可以直接包裹文本，并向 Mpx 子树中的文本组件透传文本样式。

**继承规则：**

1.  **容器文本样式继承**。`view`、`checkbox-group`、`radio-group`、`movable-area` 等容器的文字样式会传给子树中的 `text`、`input` 和 `textarea`。中间的非文本组件不会中断继承，子节点同名样式优先。
2.  **text 嵌套继承**：父级 `text` 节点的文本样式可以被嵌套的子 `text` 节点继承。
3.  **自动包裹**：`view` 节点直接包裹裸文本时，Mpx 编译时会自动添加 `text` 节点包裹文本。

**文本样式透传范围：**

- Mpx 会从容器的样式中拆分文本样式并透传到子树中的文本和输入组件，包括：`color`、`font*`、`text*`、`letterSpacing`、`lineHeight`、`includeFontPadding`、`writingDirection`
- 透传给 `text` 的祖先文本样式已经在祖先节点处理完成，不会在子 `text` 节点重复执行 CSS 变量、`calc()`、`font` 简写等运行时转换；但相对 `lineHeight` 会保留到最终文本节点，按该节点合并后的 `fontSize` 计算。

**文本属性迁移：**

- 父节点的 `numberOfLines` 和 `ellipsizeMode` 只复制给直接包裹的裸文本（含插值），包括自定义组件直接包裹的插槽裸文本。混合内容中的多个裸文本片段分别截断。
- 这些属性不会从祖先跨节点传给显式 `text`、嵌套容器、输入框或自定义组件。原先依赖父容器截断的写法需要把属性移到目标 `text` 上。多段文字需要整体截断时，在共同的外层 `text` 上声明。
- `allowFontScaling` 不参与文本样式继承或属性迁移，应通过 `mpx.config.rnConfig.allowFontScaling` 设置全局默认值；组件显式设置的 `allowFontScaling` 优先。

**注意事项：**

容器首帧没有文字样式且后续会动态添加时，需要在首帧声明 `enable-text-pass-through`。仅修改截断属性无需开启。

多字号嵌套 `text` 混排时，RN 实际行盒渲染以首个子 `Text` 元素的 `lineHeight` 作为整行行高基准；此类场景须取消内层片段的 `line-height`，只在外层 `text` 显式声明整行最大行高。

```html
<view enable-text-pass-through wx:style="{{ textStyle }}">
  <text>动态文本样式</text>
</view>
```

```js
import { createComponent } from '@mpxjs/core'

createComponent({
  data: {
    textStyle: {}
  },
  methods: {
    updateTextStyle () {
      this.textStyle = {
        color: '#ff0000'
      }
    }
  }
})
```

### 简写属性支持

RN 仅原生支持部分 CSS 简写属性，Mpx 分别在**编译时**和**运行时**对其他简写属性进行增强处理，以兼容 RN。

**RN 原生支持的简写属性：** 以下属性在 RN 中原生支持，可以在 在 `class` 类样式、`style` 内联样式和 CSS 变量中使用：

- **布局**：`flex`（支持 `flex: 1` / `flex: 0` 等）
- **间距**：`margin`、`padding`（**仅支持单值语法**，如 `margin: 10px`）
- **边框**：`border-width`、`border-color`、`border-radius`（**仅支持单值语法**，如 `border-width: 1px`）
- **阴影**：`box-shadow`（RN 0.76+ 原生支持，如 `box-shadow: 0 2px 4px 0 rgba(0, 0, 0, 0.1)`）
- **变换**：`transform`、`transform-origin`（支持字符串多值语法，如 `transform: 'rotate(45deg) scale(2)'`）

**Mpx 编译和运行时增强的简写属性：** 以下简写属性由 Mpx 在编译和运行时自动展开，支持在 `class` 类样式、`style` 内联样式和 CSS 变量中使用：

部分简写属性展开时会按照 CSS 规范根据值类型解析，合法值顺序与 CSS 规范保持一致，如 `border`、`text-shadow` 等；具有顺序语义的四值语法、长度组等仍按 CSS 顺序解析，如 `padding`、`margin` 等。

- **过渡简写**：`transition`
  - 在运行时将 `transition` 字符串简写解析为动画配置，如 `transition: opacity 0.3s ease` → 解析出 `property`、`duration`、`timingFunction` 等参数
  - 仅 `view` 组件支持。首次渲染须指定过渡属性并保持属性列表稳定，时长、延迟和缓动函数仅可在过渡开始前或结束后更新，延迟阶段也不支持更新。不支持 `all` 和 `step-start`、`step-end`、`steps()` 等阶梯时间函数
- **间距多值语法**：`margin`、`padding` 的 2-4 值语法
  - 如 `margin: 10px 20px` → `marginTop: 10, marginRight: 20, marginBottom: 10, marginLeft: 20`
  - 单值语法 RN 原生支持，运行时不展开
- **行列间距简写**：`gap`
  - 支持单值和双值语法，双值按 `row-gap column-gap` 展开，如 `gap: 10px 20px` → `rowGap: 10, columnGap: 20`
  - 百分比值会在运行时换算为数值，`row-gap` 基于 `parent-height`，`column-gap` 基于 `parent-width`
- **定位偏移简写**：`inset`
  - 单值语法 RN 0.74+ 原生支持，Mpx 保留 `inset` 单值写法
  - 2-4 值语法会展开为 `top` / `right` / `bottom` / `left`，如 `inset: 10px 20px` → `top: 10, right: 20, bottom: 10, left: 20`
- **边框多值语法**：`border-width`、`border-color`、`border-radius` 的 2-4 值语法
  - 如 `border-width: 1px 2px` → `borderTopWidth: 1, borderRightWidth: 2, borderBottomWidth: 1, borderLeftWidth: 2`
  - 单值语法 RN 原生支持，运行时不展开
- **边框简写**：`border`、`border-top`、`border-right`、`border-bottom`、`border-left`
  - 如 `border: 1px solid red` → `borderWidth: 1, borderStyle: 'solid', borderColor: 'red'`
  - 单边 `border-*` 中的 `<border-style>` 槽位会展开为 `borderStyle`（RN 不支持单边 `border-*-style`，统一作用于四边）
  - 声明单边边框时优先使用单边 `border-*` 简写；确需组合使用 `border-style` 与 `border-*-width` 时，将其余三个不设置边框的方向宽度显式归零
  - `border: none` / `border: 1px none red` 会先保留 `borderStyle: 'none'`，最终在运行时统一转换为 `borderWidth: 0`
- **外轮廓简写**：`outline`
  - 按值类型无序展开为 `outline-width` / `outline-style` / `outline-color`，合法值不强制书写顺序
  - `outline: none` / `outline: 0` / `outline: 1px none red` 会最终在运行时转换为 `outlineWidth: 0`
- **布局简写**：`flex`、`flex-flow`
  - `flex: 1` → `flexGrow: 1, flexShrink: 1, flexBasis: 0`；`flex: 1 1 auto` → `flexGrow: 1, flexShrink: 1, flexBasis: 'auto'`
  - `flex: none` → `flexGrow: 0, flexShrink: 0`；`flex: initial` → `flexGrow: 0, flexShrink: 1`
  - `flex-flow: row wrap` → `flexDirection: 'row', flexWrap: 'wrap'`
- **背景简写**：`background`、`background-size`、`background-position`（仅 `view` 支持）
  - `background: url(bg.png) no-repeat center/cover #fff` → 展开为 `backgroundImage`、`backgroundRepeat`、`backgroundPosition`、`backgroundSize`、`backgroundColor`
  - `background-size` 多值字符串自动转换为数组格式，支持 `cover`、`contain`、`auto` 及长度值
  - `background-position` 多值字符串自动转换为数组格式，支持关键字（`center`、`left`、`right`、`top`、`bottom`）、百分比及长度值
- **阴影简写**：`text-shadow`
  - 如 `text-shadow: 1px 2px 3px red` → `textShadowOffset`、`textShadowRadius`、`textShadowColor`
  - 颜色可写在长度组前后任意位置（如 `text-shadow: red 1px 2px`）
  - `<offset-x>` 与 `<offset-y>` 必填；缺省 `<offset-y>` 时会发出 warn 并按 `0` 兜底
- **装饰简写**：`text-decoration`
  - 如 `text-decoration: line-through solid red` → `textDecorationLine`、`textDecorationStyle`、`textDecorationColor`
  - `textDecorationLine` 支持多值组合 `underline line-through`
- **字体简写**：`font`
  - 展开为字体相关长属性，`font-size` 与 `font-family` 必填，如 `font: italic bold 16px / 1.5 Arial`
  - `font-family` 多字体 fallback 会自动取首值并去除引号

**使用限制：**
- ❌ **`border-style` 多值语法**：`border-style` 不支持 2-4 值语法（如 `border-style: solid dashed`），因为 RN 环境中不支持分别设置各方向的 `borderStyle`，仅支持统一设置单值（如 `border-style: solid`）。
- ❌ **单边 `border-*-style` 长属性**：`border-top-style` / `border-right-style` / `border-bottom-style` / `border-left-style` 直接书写会被编译期拦截报错；如需使用，请改用 `border-style` 或在单边 `border-*` 简写中给出 style 槽位（会展开为 `border-style`）。
- ❌ **`border-width` 枚举值**：`border-width` 不支持 `thin` / `medium` / `thick`，仅支持数值单位和 `hairlineWidth`。
- ⚠️ **`border` 简写中含 `none`**：根据 CSS 规范 `border-style: none` 等价于无边框；Mpx 会先按普通简写保留宽度、颜色与 `borderStyle: 'none'`，最终在运行时统一清除边框。
- ⚠️ **简写属性与展开属性的覆盖顺序**：在 `class` 类样式中，简写属性与展开属性的覆盖顺序按照样式定义的顺序决定，后定义的覆盖先定义的，与 CSS 规范一致；但在 `style` 内联样式中，Mpx 在运行时合并样式后无法保留属性的定义顺序信息，因此采用**展开属性优先**的策略，即简写属性无法覆盖已有的展开属性。例如在 `style` 中同时存在 `margin: 10px` 和 `margin-top: 20px` 时，无论书写顺序如何，`margin-top` 始终为 `20px`。

### CSS 变量与函数

#### CSS 变量 (Custom Properties)

支持定义和使用 CSS 变量，支持 fallback 值。

```css
.comp {
  --main-color: #3498db;
  color: var(--main-color, blue);
}
```

**自动检测与 enable-var：** 首次渲染时自动检测 CSS 变量声明和使用，`enable-var` 用于预留后续才出现的能力：

| 首次配置 | 预留能力 |
| --- | --- |
| 未设置或 `false` | 按首次样式检测：已有 `var()` 可继续增删使用；已有 `--*` 声明可继续增删声明与使用 |
| `"use"` | 仅预留动态使用 `var()`，适合不会新增变量声明的节点 |
| `true` | 预留动态声明 `--*` 和使用 `var()` |

仅动态使用变量时选择 `"use"`，避免预留声明能力的额外开销。例如 `useVariable` 在 `data` 中初始化为 `false`，后续切换为 `true`：

```html
<view style="--width: 100px;">
  <view enable-var@ios|android|harmony="use"
    wx:style="{{ useVariable ? { width: 'var(--width)' } : {} }}" />
</view>
```

```html
<template>
  <!-- 动态添加 CSS 变量，需预先声明 -->
  <text enable-var wx:style="{{ dynamicStyle }}">Dynamic Variable</text>
</template>
```

```js
// 在组件的更新方法中执行；dynamicStyle 已在 data 中初始化为 {}
this.dynamicStyle = {
  "--text-color": "red",
  color: "var(--text-color)"
}
```

#### calc() 函数

支持四则运算（`+`、`-`、`*`、`/`），支持混合单位。下例 `width` 含百分比，使用节点须先提供 `parent-width`；`font-size` 只有固定单位，无需父尺寸。动态父尺寸的处理见 [百分比实践](./rn-style-practice.md#使用百分比)。

```css
width: calc(100% - 20px);
font-size: calc(16px / 2);
```

#### env() 函数

用于适配设备安全区域。

```css
padding-top: env(safe-area-inset-top, 20px);
```

支持的环境变量：`safe-area-inset-top`、`safe-area-inset-right`、`safe-area-inset-bottom`、`safe-area-inset-left`。

### 媒体查询

Mpx 在 RN 平台支持 `@media` 规则，但能力受限。

**支持特性：**

- 媒体类型：可书写 `screen`
- 媒体特性：`min-width`、`max-width`
- 逻辑运算符：`and`

**限制：**

- 媒体查询中的宽度条件仅支持 `px` 单位，并基于 `dimensionsBase` 选中尺寸的运行时宽度判断，默认使用 `window.width`。
- 不支持 `width` 精确匹配、`height`、`orientation`、`all` 等其他特性。

### 动画支持

Mpx 在 RN 平台支持以下动画方式：

- **CSS Transition**：支持过渡动画，推荐使用。
- **Animation API**：支持小程序风格的 `wx.createAnimation` API，需结合 `animation` 属性（组件属性，并非样式属性）使用。
- **不支持**：CSS Keyframes (`@keyframes`) 动画。

**使用限制：**

- 仅 `view` 组件支持动画相关属性。

动画类型在首次渲染时确定，同一实例不能在 API 和 CSS transition 之间切换。自动检测时，只要声明了 `transition` 或 `transition-property`，即使没有时长，也优先于 API 动画。显式设置 `enable-animation="api"` 或 `enable-animation="transition"` 优先于自动检测，完整取值见 [view 扩展属性](./rn-template-reference.md#view)。

首次渲染时须通过 `transition-property` 或 `transition` 简写指定过渡属性。即使设置了 `enable-animation="transition"`，后续也不能添加、移除或替换过渡属性。

仅在首次过渡开始前或上一次过渡结束后，才能更新 `transition-duration`、`transition-delay` 和 `transition-timing-function`，包括 `transition` 简写中的对应值。过渡期间（包括延迟阶段）不支持更新这三项配置。如需临时关闭下一次过渡，保留属性名，将时长和延迟都设为 `0s`。

配置了过渡时，即使时长为 `0s`，同一条 `transform` 声明中也暂不支持存在重复变换轴的组合，例如 `transform: translateX(10px) rotate(90deg) translateX(-10px)` 或者 `transform: scale(2) scaleX(0.5)`

```html
<template>
  <view style="transition-property: opacity; opacity: 1" wx:style="{{ dynamicStyle }}" />
</template>
```

```js
// 在组件的更新方法中执行；dynamicStyle 已在 data 中初始化为 {}
this.dynamicStyle = {
  transitionDuration: '300ms',
  transitionDelay: '100ms',
  transitionTimingFunction: 'linear',
  opacity: 0.5
}
```

使用 CSS transition 时，`bindtransitionend` 不支持在过渡期间（包括延迟阶段）切换方法名，此时仅切换方法名，本次过渡结束时仍可能调用原方法，不推荐使用动态绑定。

```js
// 建议绑定 `bindtransitionend="onTransitionEnd"`，在事件触发时根据 `useB` 的最新值调用 `onEndA` 或 `onEndB`
onTransitionEnd (event) {
  if (this.useB) {
    this.onEndB(event)
  } else {
    this.onEndA(event)
  }
}
```

### 背景图支持

Mpx 在 RN 平台支持 CSS 背景图及渐变背景，框架会自动处理样式转换。

**支持特性：**

- **背景颜色**：RN 原生支持 `background-color`。
- **背景图**：支持 `background-image: url()` 引用位图，也支持 `background-image: none` 清空背景图；SVG 图片会输出错误并丢弃。
- **渐变背景**：支持 `background-image: linear-gradient()` 线性渐变。
- **相关属性**：完整支持 `background-size` 和 `background-position`。

**限制与注意事项：**

- **组件限制**：仅 `view` 组件支持除 `background-color` 外的背景相关属性。
- **简写属性**：`background` 简写属性支持 `<background-color>`、`<background-image>`、`<background-repeat>`，以及用 `/` 分隔的 `<background-position> / <background-size>` 语法。
- **背景重复**：`background-repeat` 仅支持 `no-repeat`。
- **多重背景**：不支持多重背景。
- **渐变类型**：仅支持 `linear-gradient()` 线性渐变，不支持 `radial-gradient()`、`conic-gradient()` 等其他渐变类型。
- **渐变颜色值**：避免在渐变中使用 `transparent` 关键字，RN 中 `transparent` 等价于 `rgba(0,0,0,0)`，会导致渐变过渡中出现灰色过渡带。应使用目标颜色的透明版本替代，如 `rgba(255,0,0,0)` 代替 `transparent`。
- **渐变位置百分比**：颜色停靠点仅支持百分比单位（如 `red 10%`），不支持 `px` 等长度单位。
- **渐变方向**：支持角度值（如 `45deg`）和 `to` 关键字方向（如 `to right`），未指定方向时默认 `180deg`（从上到下）。

**自动检测与 enable-background：** 框架会自动检测样式中的背景相关属性（如 `background-image`、`background-size` 等）。如果样式中一开始不存在背景定义，但后续需要动态添加（如通过 `wx:style`），建议使用 `enable-background` 属性预先声明，以确保运行时正确处理背景。

```html
<template>
  <!-- 动态添加背景图片，需预先声明 -->
  <view enable-background wx:style="{{ dynamicStyle }}">
    <text>Dynamic Background</text>
  </view>
</template>
```

```js
// 在组件的更新方法中执行；dynamicStyle 已在 data 中初始化为 {}
this.dynamicStyle = {
  backgroundImage: "url(...)"
}
```

## 样式属性支持详情

### 布局属性 (Flexbox)

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `display` | `flex` \| `none` | `flex` | RN 仅支持 Flex 布局。`display: none` 在 RN 中可能引发异常表现，不建议使用，推荐通过 `wx:if` 或 `wx:show` 隐藏节点。 |
| `flex-direction` | `row` \| `column` \| `row-reverse` \| `column-reverse` | `column` | 主轴方向。RN 原生默认值为 `column`，但 Mpx 输出 RN 在显式声明 `display: flex` 且未声明 `flex-direction` 时会自动补充 `flex-direction: row` 来对齐小程序 / Web；需要纵向布局时请显式写 `flex-direction: column`。 |
| `flex-wrap` | `nowrap` \| `wrap` \| `wrap-reverse` | `nowrap` | 换行控制。 |
| `justify-content` | `flex-start` \| `flex-end` \| `center` \| `space-between` \| `space-around` \| `space-evenly` | `flex-start` | 主轴对齐。 |
| `align-items` | `flex-start` \| `flex-end` \| `center` \| `stretch` \| `baseline` | `stretch` | 交叉轴对齐。 |
| `align-content` | `flex-start` \| `flex-end` \| `center` \| `stretch` \| `space-between` \| `space-around` \| `space-evenly` | `flex-start` | 多行交叉轴对齐。 |
| `align-self` | `auto` \| `flex-start` \| `flex-end` \| `center` \| `stretch` \| `baseline` | `auto` | 单个元素交叉轴对齐。 |
| `flex` | `none` \| `auto` \| `initial` \| `<flex-grow>` \| `<flex-grow> <flex-shrink>` \| `<flex-grow> <flex-basis>` \| `<flex-grow> <flex-shrink> <flex-basis>` | - | 简写属性。 |
| `flex-grow` | `number` | `0` | 放大比例。 |
| `flex-shrink` | `number` | `0` | 收缩比例。 |
| `flex-basis` | `auto` \| `length` \| `%` | `auto` | 初始大小。 |
| `flex-flow` | `<flex-direction> <flex-wrap>` | - | 简写属性，运行时自动展开为 `flex-direction` 和 `flex-wrap`。 |
| `gap` / `row-gap` / `column-gap` | `length` \| `%` | - | 行列间距；`gap` 支持单值和双值，双值按 `row-gap column-gap` 展开；百分比运行时换算为数值，`row-gap` 基于 `parent-height`，`column-gap` 基于 `parent-width`。 |

### 定位与层级

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `position` | `relative` \| `absolute` \| `fixed` | `relative` | 不支持 `sticky`；`fixed` 会提升到 page root 下模拟，嵌套 fixed 无法保持父子层级而会转变为兄弟层级，需注意显式声明 `z-index` 并避免依赖事件冒泡。 |
| `top` / `right` / `bottom` / `left` | `length` \| `%` | - | 偏移量。 |
| `inset` | `length` \| `%` | - | 定位偏移简写；单值透传给 RN，2-4 值展开为 `top` / `right` / `bottom` / `left`。 |
| `z-index` | `number` | - | 层级控制。 |

### 尺寸与溢出

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `width` / `height` | `auto` \| `length` \| `%` | `auto` | 宽高。 |
| `min-width` / `min-height` | `length` \| `%` | - | 最小尺寸。 |
| `max-width` / `max-height` | `length` \| `%` | - | 最大尺寸。 |
| `aspect-ratio` | `auto` \| `number` \| `width / height` | - | 宽高比。 |
| `box-sizing` | `border-box` \| `content-box` | `content-box` | 盒模型，RN 原始默认值为 `border-box`，Mpx 中为了跨端表现一致统一默认值为 `content-box`，可通过 `mpx.config.rnConfig.defaultBoxSizing` 配置默认值。 |
| `overflow` | `visible` \| `hidden` \| `scroll` | `visible` | 溢出控制。 |

### 间距 (Margin/Padding)

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `margin` | `auto` \| `length` \| `%` | — | 外边距简写（支持多值）。 |
| `margin-*` | `auto` \| `length` \| `%` | — | 单边外边距。 |
| `padding` | `length` \| `%` | — | 内边距简写（支持多值）。 |
| `padding-*` | `length` \| `%` | — | 单边内边距。 |

### 边框 (Border)

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `border` | `width \|\| style \|\| color` | — | 边框简写。 |
| `border-*` | `width \|\| style \|\| color` | — | 单边边框简写，优先用于声明单边边框。 |
| `border-width` | `length` | — | 边框宽度（支持多值）。 |
| `border-color` | `color` | — | 边框颜色（支持多值）。 |
| `border-style` | `solid` \| `dotted` \| `dashed` \| `none` | — | 边框样式（不支持单边设置）；`none` 会在运行时转换为 `border-width: 0`。 |
| `border-radius` | `length` \| `%` | — | 圆角半径（支持多值）。 |
| `border-*-radius` | `length` \| `%` | — | 单角圆角。 |
| `outline` | `width \|\| style \|\| color` | — | 外轮廓简写，按值类型无序展开为 `outline-width` / `outline-style` / `outline-color`；缺省 style 时补 `none`，最终在运行时清除 outline；RN 0.76+ 生效，低版本忽略。 |
| `outline-style` | `solid` \| `dotted` \| `dashed` \| `none` | — | 外轮廓样式；`none` 会在运行时转换为 `outline-width: 0`。 |

### 背景 (Background)

**注意**：仅 `view` 组件支持背景相关属性（除 `background-color` 外）。

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `background` | `<background-color>` \| `<background-image>` \| `<background-repeat>` \| `<background-position>` / `<background-size>` | — | 背景简写，支持用 `/` 分隔的背景位置和尺寸。 |
| `background-color` | `color` | — | 背景色。 |
| `background-image` | `url()` \| `linear-gradient()` \| `none` | — | `url()` 仅支持位图，SVG 会输出错误并丢弃；渐变不受影响。 |
| `background-size` | `cover` \| `contain` \| `auto` \| `length` \| `%` | — | 背景尺寸。 |
| `background-repeat` | `no-repeat` | — | 仅支持不重复。 |
| `background-position` | `center` \| `left` \| `right` \| `top` \| `bottom` \| `number` \| `%` | — | 背景位置。 |

### 文本与字体

**注意：**

- 文本样式需遵循继承规则。
- `font-family` 仅支持单值；传入多字体 fallback 时会取首值并去除引号。
- RN 输出不支持 `@font-face`；编译时会发出专用 warning 并移除该声明。如需使用自定义字体，须先在 RN 宿主环境中安装，再通过 `font-family` 引用。
- 若目标端缺少对应字体（如 Android 默认无 iOS `PingFangSC-*`）或字体名称不一致，可通过运行时 [`Mpx.config.rnConfig.fontFamilyFallback`](./rn-config-reference.md#布局与基础组件) 配置全局兜底样式映射。

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `color` | `color` | - | 文本颜色。 |
| `font` | `[font-style] [small-caps] [font-weight] font-size [ / line-height ] font-family` | - | 字体简写，展开为字体相关长属性；`font-size` 与 `font-family` 必填，`/` 两侧可有空格。 |
| `font-family` | `string` | - | 字体。 |
| `font-size` | `length` \| `%` | - | 字体大小；百分比按文本透传字号基准解析。 |
| `font-weight` | `normal` \| `bold` \| `100-900` | `normal` | 字体粗细。新建和跨端适配推荐优先使用 `normal` / `bold`，仅在设计明确需要具体数值字重时保留数值。 |
| `font-style` | `normal` \| `italic` | `normal` | 字体样式。 |
| `line-height` | `length` \| `number` \| `%` | - | 行高，纯数字值自动转换为百分比（如 `1.5` → `150%`），最终按文本节点合并后的 `font-size` 解析；运行时数值型 `lineHeight` 表示绝对行高；多字号混排需统一设置外层行高。 |
| `text-align` | `left` \| `right` \| `center` \| `justify` | `auto` | 文本对齐；`auto` 是 RN 默认值，不支持在用户源码中显式书写。 |
| `vertical-align` | `auto` \| `top` \| `bottom` \| `middle` | - | 垂直对齐（Android / Harmony 支持，iOS 不支持）。 |
| `text-decoration` | `line \|\| style \|\| color` | - | 装饰线简写；`text-decoration-style` 在 Android / Harmony 仅支持 `solid`，`text-decoration-color` 仅 iOS 支持；line 支持多值组合 `underline line-through`。 |
| `text-transform` | `none` \| `uppercase` \| `lowercase` \| `capitalize` | `none` | 大小写转换。 |
| `letter-spacing` | `length` | - | 字符间距。 |
| `text-shadow` | `offset-x offset-y blur color` | - | 文本阴影（Mpx 增强）。 |
| `user-select` | `auto` \| `text` \| `none` \| `contain` \| `all` | `auto` | 文本选择控制。 |
| `font-variant` | `small-caps` \| `oldstyle-nums` \| `lining-nums` \| `tabular-nums` \| `proportional-nums` | - | 字体变体，支持空格分隔的多值。 |
| `direction` | `ltr` \| `rtl` \| `inherit` | `ltr` | 文本方向。 |

### 变换 (Transform)

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `transform` | `translate` \| `scale` \| `rotate`... | — | 变换函数列表。配置过渡时，同一条声明中暂不支持存在重复变换轴的组合。 |
| `transform-origin` | `length` \| `%` \| `keyword` | — | 变换原点。 |

**不支持**：`translateZ`, `scaleZ`, `translate3d`, `scale3d`, `rotate3d`, `matrix3d`。

### 阴影与不透明度

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `box-shadow` | `<offset-x> <offset-y> <blur-radius> <spread-radius> <color>` | — | 阴影简写（依赖宿主 RN/DRN 版本原生支持）。 |
| `opacity` | `0-1` | — | 不透明度。 |

### 动画 (Animation)

**注意**：仅 `view` 组件支持动画相关属性。

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `transition` | `property duration timing-function delay` | — | 过渡简写。 |
| `transition-property` | `string` | — | 首次渲染时指定并保持稳定，不支持 `all`。 |
| `transition-duration` | `time` | `0s` | 过渡持续时间，仅可在过渡开始前或结束后更新。 |
| `transition-delay` | `time` | `0s` | 过渡延迟时间，仅可在过渡开始前或结束后更新。 |
| `transition-timing-function` | `linear` \| `ease` \| `ease-in` \| `ease-out` \| `ease-in-out` \| `cubic-bezier` | — | 缓动函数，仅可在过渡开始前或结束后更新。 |

对 `translateX()`、`rotateY()` 等变换使用 `transition-property: transform`。`perspective` 和 `matrix` 仅更新样式，不参与动画

### 其他属性

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `pointer-events` | `auto` \| `none` \| `box-none` \| `box-only` | — | 点击穿透控制。`box-none` / `box-only` 为 RN 专有扩展值，非标准 CSS 取值，仅用于 RN 端：`box-none` 自身不响应但子元素可响应；`box-only` 自身可响应但子元素不响应。 |
| `backface-visibility` | `visible` \| `hidden` | — | 背面可见性。 |
| `object-fit` | `cover` \| `contain` \| `fill` \| `scale-down` | — | 图片填充模式。 |

### 不支持的属性

以下属性在 RN 平台不支持：

- `white-space`
- `text-overflow`
- `animation` (CSS Keyframes)
- `font-variant-caps`
- `font-variant-numeric`
- `font-variant-east-asian`
- `font-variant-alternates`
- `font-variant-ligatures`
- `caret-color`
- `float`
- `clear`

以下属性存在平台差异：

- iOS 不支持 `vertical-align`
- Android / Harmony 的 `text-decoration-style` 仅支持 `solid`
- Android / Harmony 不支持 `text-decoration-color`、`shadow-offset`、`shadow-opacity`、`shadow-radius`
