function pad(s, width, right = false) {
    if (s.length >= width)
        return s;
    const fill = ' '.repeat(width - s.length);
    return right ? fill + s : s + fill;
}
function fmtMs(n) {
    return n.toFixed(2) + 'ms';
}
function fmtInfo(info) {
    try {
        const json = JSON.stringify(info);
        if (json !== undefined)
            return json;
    }
    catch (e) { }
    try {
        return String(info);
    }
    catch (e) {
        return '[unprintable]';
    }
}
function matchesFilter(name, filter) {
    if (!filter)
        return true;
    if (typeof filter === 'string')
        return name.startsWith(filter);
    filter.lastIndex = 0;
    return filter.test(name);
}
function formatAggrRows(rows) {
    let nameW = 'name'.length;
    let countW = 'count'.length;
    let sumW = 'sum'.length;
    let avgW = 'avg'.length;
    let maxW = 'max'.length;
    const cells = rows.map(row => {
        const cell = {
            name: row.name,
            count: String(row.count),
            sum: fmtMs(row.sum),
            avg: fmtMs(row.avg),
            max: fmtMs(row.max)
        };
        if (cell.name.length > nameW)
            nameW = cell.name.length;
        if (cell.count.length > countW)
            countW = cell.count.length;
        if (cell.sum.length > sumW)
            sumW = cell.sum.length;
        if (cell.avg.length > avgW)
            avgW = cell.avg.length;
        if (cell.max.length > maxW)
            maxW = cell.max.length;
        return cell;
    });
    const header = `${pad('name', nameW)}  ${pad('count', countW, true)}  ${pad('sum', sumW, true)}  ${pad('avg', avgW, true)}  ${pad('max', maxW, true)}`;
    const separator = `${'-'.repeat(nameW)}  ${'-'.repeat(countW)}  ${'-'.repeat(sumW)}  ${'-'.repeat(avgW)}  ${'-'.repeat(maxW)}`;
    const body = cells.map(cell => `${pad(cell.name, nameW)}  ${pad(cell.count, countW, true)}  ${pad(cell.sum, sumW, true)}  ${pad(cell.avg, avgW, true)}  ${pad(cell.max, maxW, true)}`);
    return [header, separator, ...body].join('\n');
}
function formatTraceRows(rows) {
    const showInfo = rows.some(row => row.info !== undefined);
    let indexW = 'index'.length;
    let startW = 'start'.length;
    let timestampW = 'timestamp'.length;
    let durationW = 'duration'.length;
    let nameW = 'name'.length;
    let infoW = 'info'.length;
    const cells = rows.map(row => {
        const cell = {
            index: String(row.index),
            start: fmtMs(row.start),
            timestamp: fmtMs(row.timestamp),
            duration: fmtMs(row.duration),
            name: row.name,
            info: row.info === undefined ? '' : fmtInfo(row.info)
        };
        if (cell.index.length > indexW)
            indexW = cell.index.length;
        if (cell.start.length > startW)
            startW = cell.start.length;
        if (cell.timestamp.length > timestampW)
            timestampW = cell.timestamp.length;
        if (cell.duration.length > durationW)
            durationW = cell.duration.length;
        if (cell.name.length > nameW)
            nameW = cell.name.length;
        if (cell.info.length > infoW)
            infoW = cell.info.length;
        return cell;
    });
    const infoHeader = showInfo ? `  ${pad('info', infoW)}` : '';
    const infoSeparator = showInfo ? `  ${'-'.repeat(infoW)}` : '';
    const header = `${pad('index', indexW, true)}  ${pad('start', startW, true)}  ${pad('timestamp', timestampW, true)}  ${pad('duration', durationW, true)}  ${pad('name', nameW)}${infoHeader}`;
    const separator = `${'-'.repeat(indexW)}  ${'-'.repeat(startW)}  ${'-'.repeat(timestampW)}  ${'-'.repeat(durationW)}  ${'-'.repeat(nameW)}${infoSeparator}`;
    const body = cells.map(cell => {
        const info = showInfo ? `  ${pad(cell.info, infoW)}` : '';
        return `${pad(cell.index, indexW, true)}  ${pad(cell.start, startW, true)}  ${pad(cell.timestamp, timestampW, true)}  ${pad(cell.duration, durationW, true)}  ${pad(cell.name, nameW)}${info}`;
    });
    return [header, separator, ...body].join('\n');
}
function formatMarkRows(rows) {
    const showInfo = rows.some(row => row.info !== undefined);
    let indexW = 'index'.length;
    let startW = 'start'.length;
    let timestampW = 'timestamp'.length;
    let nameW = 'name'.length;
    let infoW = 'info'.length;
    const cells = rows.map(row => {
        const cell = {
            index: String(row.index),
            start: fmtMs(row.start),
            timestamp: fmtMs(row.timestamp),
            name: row.name,
            info: row.info === undefined ? '' : fmtInfo(row.info)
        };
        if (cell.index.length > indexW)
            indexW = cell.index.length;
        if (cell.start.length > startW)
            startW = cell.start.length;
        if (cell.timestamp.length > timestampW)
            timestampW = cell.timestamp.length;
        if (cell.name.length > nameW)
            nameW = cell.name.length;
        if (cell.info.length > infoW)
            infoW = cell.info.length;
        return cell;
    });
    const infoHeader = showInfo ? `  ${pad('info', infoW)}` : '';
    const infoSeparator = showInfo ? `  ${'-'.repeat(infoW)}` : '';
    const header = `${pad('index', indexW, true)}  ${pad('start', startW, true)}  ${pad('timestamp', timestampW, true)}  ${pad('name', nameW)}${infoHeader}`;
    const separator = `${'-'.repeat(indexW)}  ${'-'.repeat(startW)}  ${'-'.repeat(timestampW)}  ${'-'.repeat(nameW)}${infoSeparator}`;
    const body = cells.map(cell => {
        const info = showInfo ? `  ${pad(cell.info, infoW)}` : '';
        return `${pad(cell.index, indexW, true)}  ${pad(cell.start, startW, true)}  ${pad(cell.timestamp, timestampW, true)}  ${pad(cell.name, nameW)}${info}`;
    });
    return [header, separator, ...body].join('\n');
}
/**
 * 工厂函数：根据 options 生成一个 console reporter。
 *
 * 聚合结果按配置排序；trace 与 mark 保持采集顺序。输出使用对齐字符串，
 * 避免 React Native 远程调试 / Hermes inspector 对 console.table 的兼容差异。
 */
export function createConsoleReporter(options = {}) {
    const { sortBy = 'sum', filter, header = true } = options;
    return (aggregates, marks, traces) => {
        const aggrRows = [];
        let totalCount = 0;
        aggregates.forEach((result, name) => {
            if (!matchesFilter(name, filter))
                return;
            totalCount += result.count;
            aggrRows.push({
                name,
                count: result.count,
                sum: result.sum,
                avg: result.avg,
                max: result.max
            });
        });
        aggrRows.sort((a, b) => b[sortBy] - a[sortBy]);
        // 兼容外部只传聚合 Map 的旧式手动调用。
        if (!marks && !traces) {
            const title = `[mpx perf] ${aggrRows.length} buckets / ${totalCount} samples`;
            const content = aggrRows.length ? formatAggrRows(aggrRows) : '(empty)';
            printConsole(title, content, header);
            return;
        }
        const traceRows = [];
        if (traces) {
            traces.events.forEach((event, index) => {
                if (!matchesFilter(event.name, filter))
                    return;
                traceRows.push({
                    index,
                    start: event.start,
                    timestamp: event.timestamp,
                    duration: event.duration,
                    name: event.name,
                    info: event.info
                });
            });
        }
        const markRows = [];
        if (marks) {
            const lastIndex = marks.events.length - 1;
            marks.events.forEach((event, index) => {
                const boundary = (index === 0 && event.name === 'start') ||
                    (index === lastIndex && event.name === 'end');
                if (!boundary && !matchesFilter(event.name, filter))
                    return;
                markRows.push({
                    index,
                    start: event.start,
                    timestamp: event.timestamp,
                    name: event.name,
                    info: event.info
                });
            });
        }
        const sections = [];
        if (aggrRows.length)
            sections.push(['aggregates', formatAggrRows(aggrRows)].join('\n'));
        if (traceRows.length)
            sections.push(['traces', formatTraceRows(traceRows)].join('\n'));
        if (markRows.length)
            sections.push(['marks', formatMarkRows(markRows)].join('\n'));
        if (marks && marks.dropped > 0) {
            sections.push(`[mpx perf] mark timeline truncated: ${marks.dropped} events dropped`);
        }
        if (traces && traces.dropped > 0) {
            sections.push(`[mpx perf] trace timeline truncated: ${traces.dropped} events dropped`);
        }
        if (traces && traces.incomplete > 0) {
            sections.push(`[mpx perf] trace timeline incomplete: ${traces.incomplete} events unfinished`);
        }
        const title = `[mpx perf] ${aggrRows.length} aggregate ${aggrRows.length === 1 ? 'bucket' : 'buckets'} / ${traceRows.length} traces / ${markRows.length} marks`;
        printConsole(title, sections.length ? sections.join('\n\n') : '(empty)', header);
    };
}
function printConsole(title, content, header) {
    const text = `${title}\n${content}`;
    /* eslint-disable no-console */
    if (header && typeof console.group === 'function') {
        console.group(title);
        console.log(content);
    }
    else {
        console.log(text);
    }
    if (header && typeof console.groupEnd === 'function') {
        console.groupEnd();
    }
    /* eslint-enable no-console */
}
/** 默认 reporter，行为等价于 createConsoleReporter()。 */
export const consoleReporter = createConsoleReporter();
