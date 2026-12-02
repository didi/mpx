import type { PerfStartOptions, Reporter } from './types';
/**
 * 起一段聚合统计，默认返回 id 句柄；useName 为 true 时改用 name 配对。
 * 录制态下也仅做：状态判断、freeList/aggrTop 取 id、一次 now()、两次数组下标写。
 * 全程无对象 / 闭包分配——这是高频 render 场景的核心优化。
 */
export declare function aggrStart(name: string, useName?: false): number;
export declare function aggrStart(name: string, useName: true): void;
export declare function aggrStart(name: string, useName: boolean): number | void;
/**
 * 关闭 id 或 name 对应的聚合区段，把时长累加进同名桶。
 */
export declare function aggrEnd(target: number | string): void;
/**
 * 向当前录制窗口追加一条有序时间线事件；未录制时不读取时钟。
 */
export declare function mark(name: string, info?: unknown): void;
export declare function traceStart(name: string, useName?: false): number;
export declare function traceStart(name: string, useName: true): void;
export declare function traceStart(name: string, useName: boolean): number | void;
/**
 * 结束 id 或 name 对应的 trace，回填 duration 与可选 info。
 */
export declare function traceEnd(target: number | string, info?: unknown): void;
export declare function scopeStart(name: string): number;
export declare function scopeEnd(id: number): void;
export declare function measureStart(name: string): void;
export declare function measureEnd(name: string): void;
export declare const start: (options?: PerfStartOptions) => void;
export declare const end: (reporter?: Reporter) => void;
export declare const setReporter: (r: Reporter) => void;
export declare const clearReporter: () => void;
