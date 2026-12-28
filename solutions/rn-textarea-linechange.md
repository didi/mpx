# Mpx2RN textarea 基于内容高度估算行数

[Textarea](../packages/webpack-plugin/lib/runtime/components/react/mpx-textarea.tsx) 通过 [Input](../packages/webpack-plugin/lib/runtime/components/react/mpx-input.tsx#L225) 接入 [useTextareaLineChange](../packages/webpack-plugin/lib/runtime/components/react/utils.tsx#L1516)。沿用一个 TextInput，不创建隐藏 Text，不修改用户排版，不增加原生依赖。目标是计算所有可编辑的行，包含自动折行和末尾空行。

## 先看实测

2026-12-22 在 mpx2rn-demo 的 RN 0.84.0 调试宿主中独立渲染多行 TextInput。iPhone 17 Pro 模拟器运行 iOS 26.2，Pixel 9 模拟器运行 Android 16，字体缩放关闭。表中为 onContentSizeChange 上报的逻辑像素，每行内容均为一个字符。

| 环境与样式 | 1 行 | 2 行 | 3 行 | 5 行 | 10 行 |
| --- | ---: | ---: | ---: | ---: | ---: |
| iOS，字号 16，默认英文 | 20 | 39 | 58 | 96 | 191 |
| Android，字号 16，默认英文 | 21.71 | 40.38 | 59.05 | 96.38 | 189.71 |
| Android，字号 16，中文 | 23.24 | 46.48 | 69.71 | 116.19 | 232.38 |
| Android，字号 16，英文，关闭 includeFontPadding | 18.67 | 37.33 | 56 | 93.33 | 186.67 |
| 两端，行高 24，上下各 8 内边距 | 40 | 64 | 88 | 136 | 256 |

## 计算与事件

首帧同时开启 `auto-height` 并绑定 `bindlinechange` 时注册原生尺寸监听。关闭自动增高或移除事件绑定时，移除原生尺寸监听，重新启用后恢复。首帧未启用的实例不注册监听，后续也不能首次开启。只有 [TextInput.onContentSizeChange](https://reactnative.dev/docs/textinput#oncontentsizechange) 驱动估算。每次计算耗时和额外存储均为 O(1)，与文本长度无关。没有文本扫描、样本校准、额外的布局监听或帧调度。

1. 忽略无效尺寸。空值固定为一行，多行占位符不计入行数。
2. 仅支持 RN 新架构（Fabric），统一从回调高度中扣除数值型上下内边距。百分比等非数值内边距不参与扣减。
3. 取输入框合并继承样式后的行高。缺少有效行高时，按字号的 1.2 倍估算，未指定字号时沿用框架的字号基准 16。开启字体缩放时计入系统缩放，Android 显式行高按物理像素向上取整。估算值只用于计数。
4. 使用 `Math.max(1, Math.round(contentHeight / lineHeight))`，首次获得结果及后续行数改变时派发事件。保留 `detail.height` 的原生上报值，兼容字段 `detail.lineHeight` 为该值除以行数。

## 验证及边界

- 用 demo 仓库 `test-results/textarea-height-20261222/heights.spec.js` 中的 20 组非空高度数据回放当前组件。每组输入对应样式，逐个核对 1、2、3、5、10 行，100 个样本中 97 个计数匹配。错误集中在 Android 字号 16、使用默认行高的中文组，实际 3、5、10 行分别估为 4、6、12 行。这里的样本覆盖有限，不能直接视为业务准确率。依赖行数时建议明确设置行高。
- 2026-12-23 用 XCUITest 在 iPhone 17 Pro 模拟器上验证显式行高带占位符、默认行高带占位符和默认行高无占位符。通过临时 Metro 入口加载本仓库编译的 Textarea。英文键盘输入、自动折行、连续回车、退格及清空共 39 个检查点，行数均匹配。无占位符组的首次内容高度为 20，外框约为 35.33。输入首字时行数未变，未重复上报。内容高度不等于外框高度。
- Jest 调用计数检查中，1 万字符连续更新 20 次，启用和禁用监听时，行数逻辑的正则扫描和帧调度次数均为 0。
- 2026-12-23 在 RN 0.84.0 Fabric 上临时放开固定高度限制，对照固定高度和自动增高两组。行高 24，上下内边距各 8，输入五行时内容高度为 136。Pixel 9（Android 16）两组均上报 136，固定高度组外框保持 80。iPhone 17 Pro（iOS 26.2）固定高度组经历 76 次输入和删除，原生只上报初始高度 24，自动增高组能上报 136。由于 iOS 固定高度时无法根据尺寸回调跟踪换行，各端统一要求开启 `auto-height`。
- 原生未上报新尺寸时不会重新计算。iOS Fabric 受控赋值有可能漏报或上报旧高度。Harmony 未验证，沿用原有条件。未验证真机、中文输入法及系统字体缩放。
