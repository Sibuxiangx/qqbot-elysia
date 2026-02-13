// ============================================================
// QQ Bot SDK — QQ OpenAPI 客户端
// ============================================================

import { getCurrentToken } from "./auth";
import { apiLogger, logMessageSend, logRecall } from "./logger";
import type {
    OpenAPIResponse,
    OpenAPIError,
    MediaElement,
    Markdown,
    Keyboard,
    Ark,
    Embed,
    Image,
    MessageSentResult,
    MessageTarget,
} from "./types/types";

const MEDIA_TYPE_MAP: Record<string, number> = {
    image: 1,
    video: 2,
    voice: 3,
    file: 4,
};

export class QQAPI {
    private apiBase: string;

    constructor(
        private appId: string,
        private clientSecret: string,
        isSandbox: boolean = false
    ) {
        const host = isSandbox ? "sandbox.api.sgroup.qq.com" : "api.sgroup.qq.com";
        this.apiBase = `https://${host}`;
        apiLogger.debug(`API Base: ${this.apiBase}`);
    }

    // ─── 通用 HTTP 请求 ─────────────────────────────────────────

    async commonApi(
        path: string,
        method: string,
        data?: any
    ): Promise<OpenAPIResponse | OpenAPIError> {
        const url = `${this.apiBase}${path}`;
        const headers: Record<string, string> = {
            Authorization: `QQBot ${getCurrentToken()}`,
            "Content-Type": "application/json",
        };

        apiLogger.trace(`${method} ${path}`);

        try {
            const resp = await fetch(url, {
                method,
                headers,
                body: data ? JSON.stringify(data) : undefined,
            });

            const result = await resp.json();

            // QQ OpenAPI 错误检测
            if (result && typeof result === "object" && "code" in result) {
                const r = result as Record<string, any>;
                const err: OpenAPIError = { code: Number(r.code), message: String(r.message) };
                apiLogger.error(`OpenAPI 错误: code=${err.code}, msg=${err.message}`);
                return err;
            }

            return result as OpenAPIResponse;
        } catch (e) {
            apiLogger.error(`请求失败: ${method} ${url}`, e);
            throw e;
        }
    }

    // ─── 文件上传 ───────────────────────────────────────────────

    async uploadFile(
        targetType: "group" | "c2c",
        targetId: string,
        fileType: number,
        options: { url?: string; fileData?: Uint8Array }
    ): Promise<OpenAPIResponse> {
        apiLogger.info(`📤 上传文件 │ 类型: ${targetType} │ 目标: ${targetId} │ fileType: ${fileType}`);

        const data: Record<string, any> = {
            file_type: fileType,
            srv_send_msg: false,
        };

        if (options.url) {
            data.url = options.url;
        } else if (options.fileData) {
            data.file_data = Buffer.from(options.fileData).toString("base64");
        }

        const path =
            targetType === "group"
                ? `/v2/groups/${targetId}/files`
                : `/v2/users/${targetId}/files`;

        const resp = await this.commonApi(path, "POST", data);
        if (isOpenAPIError(resp)) {
            apiLogger.error(`文件上传失败: code=${resp.code}, msg=${resp.message}`);
            throw new Error(`文件上传失败: code=${resp.code}, msg=${resp.message}`);
        }
        apiLogger.info("📤 文件上传成功");
        return resp;
    }

    // ─── 准备消息数据 ──────────────────────────────────────────

    prepareMessageData(options: {
        content?: string;
        msgType?: number;
        eventId?: string;
        msgId?: string;
        msgSeq?: number;
        markdown?: Markdown;
        keyboard?: Keyboard;
        ark?: Ark;
        media?: any;
        isWakeup?: boolean;
    }): Record<string, any> {
        return {
            content: (options.content === "" || !options.content) ? " " : options.content,
            msg_type: options.msgType ?? 0,
            markdown: options.markdown ?? null,
            keyboard: options.keyboard ?? null,
            ark: options.ark ?? null,
            media: options.media ?? null,
            event_id: options.eventId ?? null,
            msg_id: options.msgId ?? null,
            msg_seq: options.msgSeq ?? null,
            is_wakeup: options.isWakeup ?? null,
        };
    }

    prepareGuildMessageData(options: {
        content?: string;
        embed?: Embed;
        ark?: Ark;
        image?: string;
        msgId?: string;
        eventId?: string;
        markdown?: Markdown;
    }): Record<string, any> {
        return {
            content: options.content ?? "",
            embed: options.embed ?? null,
            ark: options.ark ?? null,
            message_reference: null,
            image: options.image ?? null,
            msg_id: options.msgId ?? null,
            event_id: options.eventId ?? null,
            markdown: options.markdown ?? null,
            is_wakeup: (options as any).is_wakeup ?? null,
        };
    }

    // ─── 发送消息 (群/C2C) ─────────────────────────────────────

    async sendMessage(
        targetType: "group" | "c2c",
        targetId: string,
        messageData: Record<string, any>,
        mediaElement?: MediaElement
    ): Promise<OpenAPIResponse | OpenAPIError> {
        const pathMap = {
            group: `/v2/groups/${targetId}/messages`,
            c2c: `/v2/users/${targetId}/messages`,
        };

        // 处理媒体文件上传
        if (mediaElement) {
            const fileType = MEDIA_TYPE_MAP[mediaElement.type] ?? 1;
            let uploadData: { url?: string; fileData?: Uint8Array } = {};

            if (mediaElement.url) {
                uploadData.url = mediaElement.url;
            } else if (mediaElement.data) {
                uploadData.fileData = mediaElement.data;
            } else if (mediaElement.path) {
                const file = Bun.file(mediaElement.path);
                uploadData.fileData = new Uint8Array(await file.arrayBuffer());
            }

            const fileInfo = await this.uploadFile(targetType, targetId, fileType, uploadData);
            messageData.media = fileInfo;
            messageData.msg_type = 7;
        }

        const resp = await this.commonApi(pathMap[targetType], "POST", messageData);

        if (!isOpenAPIError(resp)) {
            logMessageSend(targetType, targetId, resp.id ?? "unknown");
        }

        return resp;
    }

    // ─── 发送频道消息 ──────────────────────────────────────────

    async sendGuildMessage(
        targetType: "channel" | "dms",
        targetId: string,
        messageData: Record<string, any>,
        image?: Image
    ): Promise<OpenAPIResponse | OpenAPIError> {
        const pathMap = {
            channel: `/channels/${targetId}/messages`,
            dms: `/dms/${targetId}/messages`,
        };
        const path = pathMap[targetType];

        let resp: any;

        if (image?.url) {
            messageData.image = image.url;
            resp = await this.commonApi(path, "POST", messageData);
        } else if (image && (image.data || image.path)) {
            let fileData: Uint8Array;
            if (image.data) {
                fileData = image.data;
            } else {
                const file = Bun.file(image.path!);
                fileData = new Uint8Array(await file.arrayBuffer());
            }

            const filteredData: Record<string, string> = {};
            for (const [k, v] of Object.entries(messageData)) {
                if (v != null) filteredData[k] = String(v);
            }

            const formData = new FormData();
            for (const [k, v] of Object.entries(filteredData)) {
                formData.append(k, v);
            }
            formData.append("file_image", new Blob([fileData]), "image.png");

            const url = `${this.apiBase}${path}`;
            const r = await fetch(url, {
                method: "POST",
                headers: { Authorization: `QQBot ${getCurrentToken()}` },
                body: formData,
            });
            resp = await r.json();
        } else {
            resp = await this.commonApi(path, "POST", messageData);
        }

        if (resp && typeof resp === "object" && "code" in resp) {
            apiLogger.error(`频道消息发送失败 │ 类型: ${targetType} │ 目标: ${targetId} │ code=${resp.code}`);
            return { code: resp.code, message: resp.message } as OpenAPIError;
        }

        logMessageSend(targetType, targetId, resp?.id ?? "unknown");
        return resp;
    }

    // ─── 消息撤回 ──────────────────────────────────────────────

    async recallMessage(
        targetType: "group" | "c2c" | "channel" | "dms",
        targetId: string,
        messageId: string,
        hideTip: boolean = false
    ): Promise<boolean> {
        const pathMap: Record<string, string> = {
            group: `/v2/groups/${targetId}/messages/${messageId}`,
            c2c: `/v2/users/${targetId}/messages/${messageId}`,
            channel: `/channels/${targetId}/messages/${messageId}`,
            dms: `/dms/${targetId}/messages/${messageId}`,
        };

        let path = pathMap[targetType]!;

        if ((targetType === "channel" || targetType === "dms") && hideTip) {
            path += "?hidetip=true";
        }

        try {
            apiLogger.debug(`撤回消息: ${targetType} │ ${targetId} │ ${messageId}`);
            const resp = await this.commonApi(path, "DELETE");

            if (isOpenAPIError(resp)) {
                const errMsg = this.getRecallErrorMessage(resp.code);
                apiLogger.error(`消息撤回失败: ${errMsg}`);
                logRecall(targetType, targetId, messageId, false);
                return false;
            }

            logRecall(targetType, targetId, messageId, true);
            return true;
        } catch (e) {
            apiLogger.error("消息撤回异常:", e);
            logRecall(targetType, targetId, messageId, false);
            return false;
        }
    }

    private getRecallErrorMessage(code: number): string {
        const map: Record<number, string> = {
            304023: "消息发送超过2分钟，无法撤回",
            304024: "没有足够的权限执行撤回操作",
            304025: "消息不存在或已被撤回",
        };
        return map[code] ?? `撤回消息失败 (错误码: ${code})`;
    }
}

// ─── 工具函数 ────────────────────────────────────────────────

export function isOpenAPIError(resp: any): resp is OpenAPIError {
    return resp && typeof resp === "object" && "code" in resp && "message" in resp;
}

export function getMsgType(
    content: string,
    options?: {
        media?: MediaElement;
        markdown?: Markdown;
        ark?: Ark;
        embed?: Embed;
    }
): number {
    if (options?.media) return 7;
    if (options?.markdown) return 2;
    if (options?.ark) return 3;
    if (options?.embed) return 4;
    return 0;
}
