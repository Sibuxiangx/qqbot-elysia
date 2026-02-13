// ============================================================
// QQ Bot SDK — 消息匹配器
// ============================================================

export interface MatchResult {
    matched: boolean;
    /** 匹配后剩余的内容 */
    rest: string;
}

/**
 * 命令匹配器 — 匹配 /cmd 或 cmd 开头的消息
 * 对应 Cocotst 的 QCommandMatcher
 */
export function matchCommand(content: string, command: string): MatchResult {
    const prefixes = [` /${command}`, `/${command}`, ` ${command}`, command];

    for (const prefix of prefixes) {
        if (content.startsWith(prefix)) {
            const rest = content.slice(prefix.length).replace(/^ /, "");
            return { matched: true, rest };
        }
    }

    return { matched: false, rest: content };
}

/**
 * 前缀匹配器 — 匹配消息开头
 * 对应 Cocotst 的 DetectPrefix
 */
export function matchPrefix(
    content: string,
    prefixes: string | string[]
): MatchResult {
    const list = Array.isArray(prefixes) ? prefixes : [prefixes];

    for (const prefix of list) {
        if (content.startsWith(prefix)) {
            const rest = content.slice(prefix.length).replace(/^ /, "");
            return { matched: true, rest };
        }
    }

    return { matched: false, rest: content };
}

/**
 * 后缀匹配器 — 匹配消息结尾
 * 对应 Cocotst 的 DetectSuffix
 */
export function matchSuffix(
    content: string,
    suffixes: string | string[]
): MatchResult {
    const list = Array.isArray(suffixes) ? suffixes : [suffixes];

    for (const suffix of list) {
        if (content.endsWith(suffix)) {
            const rest = content.slice(0, -suffix.length).replace(/ $/, "");
            return { matched: true, rest };
        }
    }

    return { matched: false, rest: content };
}

/**
 * 关键词匹配器 — 匹配消息中是否包含关键词
 * 对应 Cocotst 的 ContainKeyword
 */
export function matchKeyword(content: string, keyword: string): MatchResult {
    if (content.includes(keyword)) {
        return { matched: true, rest: content };
    }
    return { matched: false, rest: content };
}
