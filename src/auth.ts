// ============================================================
// QQ Bot SDK — Access Token 管理
// ============================================================

import type { AccessToken } from "./types/types";
import { authLogger } from "./logger";

let currentToken: AccessToken | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 获取 Access Token
 */
export async function getAccessToken(
    appId: string,
    clientSecret: string
): Promise<AccessToken> {
    authLogger.debug("正在获取 Access Token...");

    const resp = await fetch("https://bots.qq.com/app/getAppAccessToken", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appId, clientSecret }),
    });

    if (!resp.ok) {
        authLogger.error(`获取 Access Token 失败: ${resp.status} ${resp.statusText}`);
        throw new Error(`获取 Access Token 失败: ${resp.status} ${resp.statusText}`);
    }

    // 确保返回的是 JSON 而非 HTML
    const contentType = resp.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
        authLogger.error(`服务器返回了非 JSON 响应 (${contentType})`);
        throw new Error(`获取 Access Token 失败: 服务器返回了非 JSON 响应 (${contentType})`);
    }

    const data = (await resp.json()) as AccessToken;

    if (!data.access_token || !data.expires_in) {
        authLogger.error(`Access Token 响应格式异常: ${JSON.stringify(data)}`);
        throw new Error(`Access Token 响应格式异常: ${JSON.stringify(data)}`);
    }

    currentToken = data;
    authLogger.info(`✅ Access Token 获取成功, 有效期: ${data.expires_in}s`);
    return data;
}

/**
 * 启动 token 自动刷新循环
 */
export async function startTokenRefresh(
    appId: string,
    clientSecret: string
): Promise<void> {
    authLogger.info("启动 Token 自动刷新...");

    // 首次获取
    const token = await getAccessToken(appId, clientSecret);

    // 定时刷新 (提前 60 秒, 最小 60 秒间隔)
    const calcInterval = (expiresIn: number) => {
        const val = (expiresIn - 60) * 1000;
        return Number.isFinite(val) && val > 0 ? val : 60_000;
    };

    const scheduleRefresh = () => {
        const interval = calcInterval(token.expires_in);
        authLogger.debug(`下次 Token 刷新: ${Math.round(interval / 1000)}s 后`);

        refreshTimer = setTimeout(async () => {
            try {
                authLogger.info("🔄 正在刷新 Access Token...");
                const newToken = await getAccessToken(appId, clientSecret);
                const nextInterval = calcInterval(newToken.expires_in);
                authLogger.info(`✅ Token 刷新成功, 下次刷新: ${Math.round(nextInterval / 1000)}s`);
                scheduleRefresh();
            } catch (e) {
                authLogger.error("Token 刷新失败:", e);
                authLogger.warn("将在 30 秒后重试...");
                refreshTimer = setTimeout(scheduleRefresh, 30_000);
            }
        }, interval);
    };

    scheduleRefresh();
}

/**
 * 获取当前有效的 token
 */
export function getCurrentToken(): string {
    if (!currentToken) {
        throw new Error("Access Token 尚未初始化");
    }
    return currentToken.access_token;
}

/**
 * 停止 token 刷新
 */
export function stopTokenRefresh(): void {
    if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
        authLogger.info("Token 自动刷新已停止");
    }
}
