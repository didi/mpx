# Mpx2RN 文字样式透传与消费修复计划（P0 / P1）

四项修复已实施，已通过 TypeScript 编译、ESLint 和 Jest 回归。iOS、Android、Harmony 的原生排版和交互仍待真机验证。

## 1. 目标与范围

以 [文本样式继承规则](../docs-vitepress/guide/rn/style.md#inheritance-rule) 为基准，沿用 [按需透传方案](./rn-text-pass-through-optimization.md) 和 [字号与行高百分比方案](./rn-text-percent-pass-through.md)。本次补齐四处缺口，不新增对外配置。

| 优先级 | 问题 | 修复后的可观察结果 |
| --- | --- | --- |
| P0 | `input`、`textarea` 只处理本地通用样式 | 输入文字继承祖先文字样式，本地声明优先，传给 `TextInput` 的相对字号和行高均已转为数值 |
| P1 | `checkbox-group`、`radio-group`、`movable-area` 未提供本层文字上下文 | 容器本地文字样式能传给子树，外层未被覆盖的值继续生效 |
| P1 | `scroll-view` 自定义刷新区域绕过 `wrapChildren` | 刷新区域与正文可读取同一层文字样式和 CSS 变量 |
| P1 | 容器上的截断属性会影响后代组件 | `numberOfLines` 和 `ellipsizeMode` 仅复制给直接包裹的裸文本 |

**不支持项**

`font-size` 和 `line-height` 不支持在 `calc()` 中使用百分比，例如 `font-size: calc(50% + 2px)`、`line-height: calc(150% + 2px)`。这类表达式在合并继承样式前求值，无法可靠使用父级或最终字号。本次保留现有求值逻辑，不新增编译或运行时诊断。直接声明的百分比字号、百分比行高和无单位行高仍在修复范围内。其他属性的 `calc()` 和无百分比的文字 `calc()` 行为保持不变。

本次不涉及 P2 的富文本 HTML 样式注入、Picker 弹层、导航栏、Toast 等内部原生文字，也不扩展占位文字样式、第三方 RN 组件或 `is-simple` 的本地 CSS 解析能力。

## 2. 复现与统一规则

```html
<view style="font-size: 20px; color: red;">
  <text style="font-size: 50%; line-height: 1.5;">对照</text>
  <input value="单行" style="font-size: 50%; line-height: 1.5;" />
  <textarea value="多行" style="font-size: 50%; line-height: 1.5;" />
</view>
```

前期 Jest 模拟检查了组件传给 RN 的 props。对照文本得到红色、字号 `10`、行高 `15`，两个输入框均保留了 `'50%'` 和 `'150%'` 且缺少颜色。这些是修复前的 JS 层结果，原生排版另做真机验证。

统一按以下顺序处理。

1. `useTransformStyle` 只转换本地样式。祖先已经处理过的变量、单位和简写不再转换。普通容器继续由 `useTextPassThrough` 按首次渲染状态决定是否订阅，禁止在通用样式转换中增加文字上下文订阅。
2. 相对字号在声明节点按父级已解析字号计算，缺省基准为 `16`。向下传递计算后的字号，子节点不能再次按比例缩放同一条声明。
3. 祖先文字样式先合并，本地声明覆盖同名字段。相对行高保留到各最终消费节点，按最终字号计算，缺少字号时用 `16`。该基准只参与计算，不向未声明字号的节点写入默认字号。
4. 样式表中的无单位行高和 `font` 简写中的倍率沿用现有百分比中间值。运行时数值型 `lineHeight` 表示绝对值，包括 `0`。不得修改祖先上下文、原始 props 或兄弟节点共用的对象。

## 3. 实施步骤

[RN 运行时组件](../packages/webpack-plugin/lib/runtime/components/react/)负责文字样式继承，[模板编译器](../packages/webpack-plugin/lib/template-compiler/compiler.js)负责裸文本的截断属性迁移。编译器和运行时需同步升级，并重新编译模板。

### 3.1 P0 · 为输入框补齐文字样式消费

改动入口为 [mpx-input.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-input.tsx#L201)。[mpx-textarea.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-textarea.tsx#L44) 已复用 Input，保留现有宽高和多行配置。

- 在 Input 顶层稳定读取 `TextPassThroughContext` 中的样式。沿用 [mpx-text.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-text.tsx#L99) 的顺序，先用 `resolveTextFontSizePercentStyle` 处理本地 `normalStyle`，再合并继承值和本地样式，最后调用 `resolveTextLineHeightPercentStyle`。没有继承值时直接复用本次转换产生的样式对象。
- 输入框保留完整的本地布局、边框、背景和内边距。用同一份 `finalStyle` 登记 `useNodesRef`、判断 Android 单行居中占位符分支。传给 `TextInput` 时使用 `layoutStyle ? extendObject({}, finalStyle, layoutStyle) : finalStyle`，避免输入、选区变化时无条件再复制一份样式。每次转换都会生成新的 `normalStyle`，不以它作为 `useMemo` 缓存依据。
- 输入框不创建子级 Provider。保留本地 `numberOfLines`、`multiline`、`textAlignVertical`、`auto-height` 与 `allowFontScaling` 规则。占位符仍只通过 `placeholderTextColor` 独立指定颜色。
- 复用 [utils.tsx](../packages/webpack-plugin/lib/runtime/components/react/utils.tsx#L1457) 已有纯函数。若抽取公共合并逻辑，只处理最终样式合并与行高求值，避免把嵌套 Text 的子级上下文构造引入 Input。

**兼容与性能边界**

输入框继承祖先文字样式后，需要检查固定高度裁切、多行自动增高和 Android 光标位置。显式声明在输入框上的 `numberOfLines` 继续沿用 RN 输入框行数语义，Android 居中占位符修正仍优先。祖先用于文本截断的同名属性不迁移到输入框。

### 3.2 P1 · 补齐三个容器

参照 [mpx-form.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-form.tsx#L29)，同步调整 [mpx-checkbox-group.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-checkbox-group.tsx)、[mpx-radio-group.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-radio-group.tsx) 和 [mpx-movable-area.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-movable-area.tsx)。

1. 补齐 `enable-text-pass-through` 类型并读取该属性。保留事件、表单注册、ref 和布局计算所需的其余 props。
2. 对 `normalStyle` 调用 `splitStyle`，用 `textStyle` 和启用标记调用现有 `useTextPassThrough`。三个容器均不支持背景图片，遇到 `backgroundStyle` 时调用 `warn` 提示并过滤这些字段。原生 View 保留 `backgroundColor` 等容器样式及布局覆盖。
3. 在原有 `wrapChildren` 参数中补入 `textPassThrough`。保留 Group、MovableArea、变量和 Portal 的上下文层级，不新增原生 View。保留分组默认布局、选择状态和移动区域的尺寸计算。
4. 首次无文字样式且未启用透传时保持零文字订阅。后续动态增加声明仍须在首帧设置 `enable-text-pass-through`。

### 3.3 P1 · 补齐自定义刷新区域

[mpx-scroll-view.tsx](../packages/webpack-plugin/lib/runtime/components/react/mpx-scroll-view.tsx#L899) 在开启自定义刷新时将 `slot="refresher"` 从正文中拆出。保留现有插槽识别，在刷新区域的 `Animated.View` 内对 `refresherContent` 调用 `wrapChildren`，与正文共用当前的 `hasVarDec`、`varContext` 和 `textPassThrough`。

只在自定义刷新分支执行这次包裹。保留正文的 `ScrollViewContext.Provider` 边界、刷新头测高、动画和手势结构。不要对刷新头重复调用样式 Hook，也不要在识别插槽之前包裹整个 children。

### 3.4 P1 · 编译期仅迁移直接裸文本的截断属性

```html
<view numberOfLines="{{lines}}" ellipsizeMode="tail">
  {{message}}
  <text numberOfLines="{{2}}">独立标题</text>
  <view>内层内容</view>
</view>
```

只有 `message` 使用外层容器声明的行数和截断方式。标题自行限制为两行，内层内容不受影响。

1. [processWrapTextReact](../packages/webpack-plugin/lib/template-compiler/compiler.js#L2354) 为每个裸文本片段生成独立的 `mpx-inline-text`。遍历直接父节点的 `attrsList` 时，沿用 `data-*` 和 `parentId` 的复制流程，将直接父节点的截断属性加入 `inheritAttrs`，交给 `processAttrs` 解析动态绑定。
2. 父节点始终保留原属性，无需提前暂存或在闭合时清理。没有直接裸文本时不复制。自定义组件及自定义内建组件直接包裹的插槽裸文本沿用相同规则。多个裸文本片段分别截断，不共享行数。
3. [TextPassThroughContext](../packages/webpack-plugin/lib/runtime/components/react/context.ts) 只保存 `TextStyle | null`。容器不再遍历 props 拆分截断属性，Text 也不再为截断属性创建隔离 Provider。只在需要向子级传递本地文字样式时合并样式并复用值相同的引用。仅动态改变行数或截断方式无需预声明 `enable-text-pass-through`。
4. **兼容性变更**　旧模板若依赖容器控制后代显式文本，需要将截断属性移至对应 `text`。需要整体截断多段文字时，将它们放入一个共同的外层 `text` 并在该节点指定截断属性。

## 4. 验收计划

| 场景 | 验收标准 |
| --- | --- |
| 输入框与多行输入框继承红色、字号 20，本地字号 50%、行高 150% | 字号 10、行高 15，本地颜色可覆盖。没有继承字号时按 16 计算，数值行高保持绝对值 |
| 三个容器和自定义刷新区域 | 文字样式可继承，本地属性优先，刷新区域和正文均能使用容器的 CSS 变量 |
| 内建容器直接包裹静态文本、插值或混合内容 | 容器保留原属性，每段直接裸文本各获得一份。循环项表达式和条件属性正常生效，显式文本及更深层文字不接收复制值 |
| 显式文本、输入框及自定义组件 | 原节点保留同名属性。直接插槽裸文本与普通裸文本一样获得截断属性、`data-*` 和 `parentId` |
| 动态修改裸文本行数 | 文字上下文不变，引用稳定的嵌套文本无需重渲染或重挂载，修改颜色后仍可正常更新 |
| 容器首帧无文字样式，显式启用后动态增删样式 | 新增时生效，移除时恢复祖先值，子树保持挂载 |

### 检查与交付

- [x] 运行变更源码及测试的 ESLint，并在仓库根目录执行以下 Jest 回归。

  ```sh
  ./node_modules/.bin/jest --config packages/webpack-plugin/jest.config.json --watchman=false --runInBand \
    packages/webpack-plugin/test/runtime/react-native/ \
    packages/webpack-plugin/test/platform/wx/style/ \
    packages/webpack-plugin/test/template-compiler/ \
    packages/webpack-plugin/test/platform/wx/template/
  ```

- [ ] 在 iOS、Android、Harmony 验证输入框居中占位符、光标、固定高度裁切、多行自动增高及刷新头交互。核对分组选择与移动区域尺寸没有回归。记录未覆盖的平台。
- [x] 同步 [RN 样式文档](../docs-vitepress/guide/rn/style.md)、[组件文档](../docs-vitepress/guide/rn/component.md) 和 Mpx Skill 的 [RN 样式参考](../.agents/skills/mpx/references/rn/rn-style-reference.md)、[模板参考](../.agents/skills/mpx/references/rn/rn-template-reference.md)，说明输入框继承、普通百分比计算基准、动态启用条件及截断边界，并将字号和行高中含百分比的 `calc()` 列为不支持项。现有页面与索引路径未变。
- [x] 各项修复保留[独立回归用例](../packages/webpack-plugin/test/runtime/react-native/text-style-coverage.spec.tsx)。若输入框继承影响已有布局，可单独回退继承字段的合并，保留本地相对值解析。

### 验证记录

[编译测试](../packages/webpack-plugin/test/template-compiler/rn-template.spec.js)覆盖三个 RN 目标的裸文本绑定及组件边界。[运行时测试](../packages/webpack-plugin/test/runtime/react-native/text-style-coverage.spec.tsx)使用真实 React Hooks 和模拟的原生组件。子元素引用稳定时，动态改变裸文本行数不会触发嵌套探针重新渲染或卸载，祖先颜色变化仍会更新嵌套文本。
