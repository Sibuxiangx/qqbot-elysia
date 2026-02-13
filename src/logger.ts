// ============================================================
// QQ Bot SDK — 日志系统
// ============================================================

import log4js from "log4js";

// ─── ANSI 颜色码 ─────────────────────────────────────────────

const COLORS = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",

    // 前景色
    cyan: "\x1b[36m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    magenta: "\x1b[35m",
    blue: "\x1b[34m",
    white: "\x1b[37m",
    gray: "\x1b[90m",

    // 背景色
    bgCyan: "\x1b[46m",
    bgGreen: "\x1b[42m",
    bgYellow: "\x1b[43m",
    bgRed: "\x1b[41m",
    bgMagenta: "\x1b[45m",
    bgBlue: "\x1b[44m",
    bgWhite: "\x1b[47m",
} as const;

// ─── 模块标签颜色映射 ────────────────────────────────────────

const MODULE_COLORS: Record<string, string> = {
    Bot: `${COLORS.bold}${COLORS.bgMagenta}${COLORS.white}`,
    Auth: `${COLORS.bold}${COLORS.bgBlue}${COLORS.white}`,
    QQAPI: `${COLORS.bold}${COLORS.bgCyan}${COLORS.white}`,
    Webhook: `${COLORS.bold}${COLORS.bgGreen}${COLORS.white}`,
    Event: `${COLORS.bold}${COLORS.bgYellow}${COLORS.white}`,
    Matcher: `${COLORS.bold}${COLORS.bgWhite}${COLORS.magenta}`,
};

// ─── 自定义 Layout ───────────────────────────────────────────

log4js.addLayout("qqbot", () => {
    return (logEvent) => {
        const { level, categoryName, data } = logEvent;
        const time = new Date(logEvent.startTime);

        // 格式化时间 HH:mm:ss.SSS
        const timeStr =
            `${COLORS.gray}${String(time.getHours()).padStart(2, "0")}:` +
            `${String(time.getMinutes()).padStart(2, "0")}:` +
            `${String(time.getSeconds()).padStart(2, "0")}.` +
            `${String(time.getMilliseconds()).padStart(3, "0")}${COLORS.reset}`;

        // 等级颜色
        let levelColor: string;
        let levelIcon: string;
        switch (level.levelStr) {
            case "TRACE":
                levelColor = COLORS.gray;
                levelIcon = "🔍";
                break;
            case "DEBUG":
                levelColor = COLORS.cyan;
                levelIcon = "🐛";
                break;
            case "INFO":
                levelColor = COLORS.green;
                levelIcon = "✨";
                break;
            case "WARN":
                levelColor = COLORS.yellow;
                levelIcon = "⚠️";
                break;
            case "ERROR":
                levelColor = COLORS.red;
                levelIcon = "❌";
                break;
            case "FATAL":
                levelColor = `${COLORS.bold}${COLORS.red}`;
                levelIcon = "💀";
                break;
            default:
                levelColor = COLORS.white;
                levelIcon = "📝";
        }

        const levelStr = `${levelColor}${level.levelStr.padEnd(5)}${COLORS.reset}`;

        // 模块标签
        const modColor = MODULE_COLORS[categoryName] ?? `${COLORS.bold}${COLORS.bgBlue}${COLORS.white}`;
        const modTag = `${modColor} ${categoryName} ${COLORS.reset}`;

        // 消息内容
        const msg = data
            .map((d: any) => (typeof d === "object" ? JSON.stringify(d, null, 2) : String(d)))
            .join(" ");

        return `${timeStr} ${levelIcon} ${levelStr} ${modTag} ${msg}`;
    };
});

// ─── log4js 配置 ─────────────────────────────────────────────

log4js.configure({
    appenders: {
        console: {
            type: "stdout",
            layout: { type: "qqbot" },
        },
        file: {
            type: "file",
            filename: "logs/qqbot.log",
            maxLogSize: 10485760, // 10MB
            backups: 3,
            layout: { type: "pattern", pattern: "%d{ISO8601} [%p] [%c] %m" },
        },
    },
    categories: {
        default: { appenders: ["console", "file"], level: "trace" },
    },
});

// ─── 导出 Logger 工厂 ────────────────────────────────────────

export function getLogger(category: string): log4js.Logger {
    return log4js.getLogger(category);
}

// ─── 预定义模块 Logger ───────────────────────────────────────

export const botLogger = getLogger("Bot");
export const authLogger = getLogger("Auth");
export const apiLogger = getLogger("QQAPI");
export const webhookLogger = getLogger("Webhook");
export const eventLogger = getLogger("Event");
export const matcherLogger = getLogger("Matcher");

// ─── 启动 Banner ─────────────────────────────────────────────

export function printBanner(): void {
    const banner = `
${COLORS.bold}${COLORS.magenta}  ╔══════════════════════════════════════╗
  ║                                      ║
  ║     🦊  QQ Bot SDK (Elysia)  🦊      ║
  ║                                      ║
  ╚══════════════════════════════════════╝${COLORS.reset}
`;
    console.log(banner);
}

// ─── 事件流日志美化 ──────────────────────────────────────────

export function logEventFlow(
    eventType: string,
    source: string,
    detail: string
): void {
    const arrow = `${COLORS.cyan}━━▶${COLORS.reset}`;
    const eventColor = `${COLORS.bold}${COLORS.yellow}`;
    eventLogger.info(
        `${arrow} ${eventColor}${eventType}${COLORS.reset} ${COLORS.gray}│${COLORS.reset} ${COLORS.blue}${source}${COLORS.reset} ${arrow} ${detail}`
    );
}

export function logMessageSend(
    targetType: string,
    targetId: string,
    messageId: string
): void {
    const arrow = `${COLORS.green}◀━━${COLORS.reset}`;
    apiLogger.info(
        `${arrow} ${COLORS.bold}消息发送${COLORS.reset} ${COLORS.gray}│${COLORS.reset} ` +
        `类型: ${COLORS.cyan}${targetType}${COLORS.reset} ` +
        `目标: ${COLORS.yellow}${targetId}${COLORS.reset} ` +
        `ID: ${COLORS.magenta}${messageId}${COLORS.reset}`
    );
}

export function logRecall(
    targetType: string,
    targetId: string,
    messageId: string,
    success: boolean
): void {
    const icon = success ? `${COLORS.green}✔${COLORS.reset}` : `${COLORS.red}✘${COLORS.reset}`;
    apiLogger.info(
        `${icon} ${COLORS.bold}消息撤回${COLORS.reset} ${COLORS.gray}│${COLORS.reset} ` +
        `类型: ${COLORS.cyan}${targetType}${COLORS.reset} ` +
        `目标: ${COLORS.yellow}${targetId}${COLORS.reset} ` +
        `消息: ${COLORS.magenta}${messageId}${COLORS.reset}`
    );
}
