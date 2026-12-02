import type { PerfStartOptions, Reporter } from './types';
export declare const bus: {
    setReporter(r: Reporter | undefined): void;
    start(startedAt: number, options?: PerfStartOptions): void;
    end(endedAt: number, reporter?: Reporter): void;
    isRecording(): boolean;
    pushAggr(name: string, dur: number): void;
    pushMark(name: string, getTimestamp: () => number, info?: unknown): void;
    reserveTrace(name: string, getStartedAt: () => number): number;
    finishTrace(eventIndex: number, endedAt: number, info?: unknown): void;
};
