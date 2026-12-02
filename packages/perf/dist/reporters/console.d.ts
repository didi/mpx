import type { Reporter } from '../types';
export interface ConsoleReporterOptions {
    /** 排序字段，默认按 sum 降序 */
    sortBy?: 'sum' | 'avg' | 'max' | 'count';
    /** 仅打印事件名匹配该正则 / 字符串前缀的数据 */
    filter?: RegExp | string;
    /** 是否带 console.group 头，默认 true */
    header?: boolean;
}
/**
 * 工厂函数：根据 options 生成一个 console reporter。
 *
 * 聚合结果按配置排序；trace 与 mark 保持采集顺序。输出使用对齐字符串，
 * 避免 React Native 远程调试 / Hermes inspector 对 console.table 的兼容差异。
 */
export declare function createConsoleReporter(options?: ConsoleReporterOptions): Reporter;
/** 默认 reporter，行为等价于 createConsoleReporter()。 */
export declare const consoleReporter: Reporter;
