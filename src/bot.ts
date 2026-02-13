// ============================================================
// QQ Bot SDK — 核心 Bot 类
// ============================================================

import { Elysia } from "elysia";
import { QQAPI, isOpenAPIError, getMsgType } from "./api";
import { startTokenRefresh, stopTokenRefresh } from "./auth";
import { handleSignatureVerify } from "./sign";
import {
    EventEmitter,
    createGroupMessageContext,
    createC2CMessageContext,
    createChannelMessageContext,
    createDirectMessageContext,
    createGroupRobotEventContext,
    createFriendEventContext,
    createProactiveGroupEventContext,
    createProactiveC2CEventContext,
} from "./events";
import {
    matchCommand,
    matchPrefix,
    matchSuffix,
    matchKeyword,
} from "./matchers";
import { BotModule } from "./module";
import {
    botLogger,
    webhookLogger,
    printBanner,
    logEventFlow,
    eventLogger,
} from "./logger";
import type {
    BotConfig,
    Payload,
    Target,
    SendMessageOptions,
    SendGuildMessageOptions,
    MessageSentResult,
    OpenAPIError,
    MessageContext,
    MediaElement,
    Image,
} from "./types/types";
import { defaultRegistry } from "./di/registry";
import type { InjectorFn } from "./di/registry";

export class Bot {
    private config: Required<
        Pick<BotConfig, "appId" | "clientSecret" | "port" | "host" | "postEventPath" | "isSandbox" | "randomMsgSeq" | "debug">
    >;
    private api: QQAPI;
    private emitter = new EventEmitter();
    private elysia: Elysia;
    private modules: BotModule[] = [];

    constructor(config: BotConfig) {
        this.config = {
            appId: config.appId,
            clientSecret: config.clientSecret,
            port: config.port ?? 2099,
            host: config.host ?? "0.0.0.0",
            postEventPath: config.postEventPath ?? "/postevent",
            isSandbox: config.isSandbox ?? false,
            randomMsgSeq: config.randomMsgSeq ?? true,
            debug: config.debug ?? false,
        };

        this.api = new QQAPI(
            this.config.appId,
            this.config.clientSecret,
            this.config.isSandbox
        );

        this.elysia = new Elysia();
        this.setupWebhook();
    }

    // ─── Webhook 路由 ──────────────────────────────────────────

    private setupWebhook(): void {
        this.elysia.post(this.config.postEventPath, async ({ body }) => {
            try {
                const data = body as Payload;

                if (this.config.debug) {
                    webhookLogger.debug("收到请求:", JSON.stringify(data, null, 2));
                }

                const op = (data as any).op;

                // op=0: 事件推送
                if (op === 0) {
                    return await this.handleEvent(data);
                }

                // op=13: 签名验证
                if (op === 13) {
                    webhookLogger.info("🔐 收到签名验证请求");
                    const d = (data as any).d;
                    const result = await handleSignatureVerify(
                        this.config.clientSecret,
                        d.plain_token,
                        d.event_ts
                    );
                    webhookLogger.info("🔐 签名验证完成");
                    return result;
                }

                webhookLogger.warn(`未知 op: ${op}`);
                return { error: "未知操作类型" };
            } catch (e) {
                webhookLogger.error("处理请求出错:", e);
                return { error: "内部服务器错误" };
            }
        });
    }

    // ─── 事件处理 ──────────────────────────────────────────────

    private async handleEvent(payload: Payload): Promise<{ status: string }> {
        const eventType = payload.t;

        let ctx: any;

        // 消息类事件 — 需要构建上下文并注入 reply 方法
        switch (eventType) {
            case "GROUP_AT_MESSAGE_CREATE":
                ctx = createGroupMessageContext(payload, (target, content, opts) =>
                    this.sendGroupMessage(target, content, opts)
                );
                logEventFlow(eventType, `群:${ctx.group.group_openid}`, `用户:${ctx.member.member_openid} 说: ${ctx.content}`);
                break;

            case "C2C_MESSAGE_CREATE":
                ctx = createC2CMessageContext(payload, (target, content, opts) =>
                    this.sendC2CMessage(target, content, opts)
                );
                logEventFlow(eventType, `用户:${ctx.author.user_openid ?? "?"}`, `说: ${ctx.content}`);
                break;

            case "AT_MESSAGE_CREATE":
                ctx = createChannelMessageContext(payload, (target, content, opts) =>
                    this.sendChannelMessage(target, content, opts)
                );
                logEventFlow(eventType, `频道:${ctx.channelId}`, `${ctx.author.username ?? "?"} 说: ${ctx.content}`);
                break;

            case "DIRECT_MESSAGE_CREATE":
                ctx = createDirectMessageContext(payload, (target, content, opts) =>
                    this.sendDmsMessage(target, content, opts)
                );
                logEventFlow(eventType, `私信:${ctx.guildId}`, `${ctx.author.username ?? "?"} 说: ${ctx.content}`);
                break;

            // 非消息类事件
            case "GROUP_ADD_ROBOT":
                ctx = createGroupRobotEventContext(payload);
                logEventFlow(eventType, `群:${ctx.groupOpenid}`, `操作者:${ctx.opMemberOpenid} 入群`);
                break;
            case "GROUP_DEL_ROBOT":
                ctx = createGroupRobotEventContext(payload);
                logEventFlow(eventType, `群:${ctx.groupOpenid}`, `操作者:${ctx.opMemberOpenid} 移群`);
                break;

            case "FRIEND_ADD":
                ctx = createFriendEventContext(payload);
                logEventFlow(eventType, `用户:${ctx.userOpenid}`, "成为好友");
                break;
            case "FRIEND_DEL":
                ctx = createFriendEventContext(payload);
                logEventFlow(eventType, `用户:${ctx.userOpenid}`, "删除好友");
                break;

            case "GROUP_MSG_RECEIVE":
                ctx = createProactiveGroupEventContext(payload);
                logEventFlow(eventType, `群:${ctx.groupOpenid}`, "开启主动消息");
                break;
            case "GROUP_MSG_REJECT":
                ctx = createProactiveGroupEventContext(payload);
                logEventFlow(eventType, `群:${ctx.groupOpenid}`, "关闭主动消息");
                break;

            case "C2C_MSG_RECEIVE":
                ctx = createProactiveC2CEventContext(payload);
                logEventFlow(eventType, `用户:${ctx.userOpenid}`, "开启主动消息");
                break;
            case "C2C_MSG_REJECT":
                ctx = createProactiveC2CEventContext(payload);
                logEventFlow(eventType, `用户:${ctx.userOpenid}`, "关闭主动消息");
                break;

            default:
                webhookLogger.warn(`未知事件类型: ${eventType}`);
                return { status: "unknown_event" };
        }

        // 分发事件
        await this.emitter.emit(eventType, ctx);
        return { status: "ok" };
    }

    // ─── 模块注册 ──────────────────────────────────────────────

    /**
     * 注册一个 BotModule，自动扫描其装饰器并绑定事件
     */
    async use(module: BotModule): Promise<this> {
        const handlers = module.collectHandlers();
        const moduleName = module.constructor.name;

        for (const { meta, handler } of handlers) {
            const handlerName = `${moduleName}.${meta.propertyKey}`;

            // 如果没有指定事件类型，默认支持群聊和私聊
            const eventTypes = meta.eventTypes && meta.eventTypes.length > 0
                ? meta.eventTypes
                : ["GROUP_AT_MESSAGE_CREATE", "C2C_MESSAGE_CREATE"];

            const wrappedWithLogging = async (ctx: any) => {
                try {
                    // 如果有参数元数据，尝试注入
                    if (meta.paramTypes && meta.paramTypes.length > 0) {
                        const args = [];
                        if (this.config.debug) {
                            eventLogger.debug(`[DI] [${handlerName}] 开始注入，参数数量: ${meta.paramTypes.length}`);
                        }

                        for (let i = 0; i < meta.paramTypes.length; i++) {
                            const type = meta.paramTypes[i];
                            const typeName = type?.name || "Unknown";
                            const injector = defaultRegistry.get(typeName);

                            if (injector) {
                                const injected = injector(ctx);
                                if (this.config.debug) {
                                    eventLogger.debug(`[DI] 参数[${i}]: type=${typeName} -> 使用注入器`);
                                }
                                // 特殊处理 Skip Logic
                                if (typeName === "AttachmentList" && injected === null) {
                                    if (this.config.debug) eventLogger.debug(`[DI] [${handlerName}] 跳过执行: 缺少必要附件`);
                                    return;
                                }
                                args.push(injected);
                            } else {
                                if (this.config.debug) {
                                    eventLogger.debug(`[DI] 参数[${i}]: type=${typeName} -> (无注入器)`);
                                }
                                // 默认行为: 如果是 Object 或 Context 相关，注入 ctx
                                if (typeName === "Object" || typeName?.includes("Context") || typeName === "Unknown") {
                                    if (this.config.debug) eventLogger.debug(`[DI] 参数[${i}]: 注入 Context`);
                                    args.push(ctx);
                                } else {
                                    if (this.config.debug) eventLogger.debug(`[DI] 参数[${i}]: 注入 undefined`);
                                    args.push(undefined);
                                }
                            }
                        }
                        await handler(...args);
                    } else {
                        await handler(ctx);
                    }
                } catch (e) {
                    eventLogger.error(`处理器 [${handlerName}] 执行出错:`, e);
                    throw e; // 交给 emitter 继续处理
                }
            };

            for (const et of eventTypes) {
                if (meta.matcherType) {
                    const wrappedWithMatcher = this.wrapWithMatcher(wrappedWithLogging, meta, handlerName);
                    this.emitter.on(et, wrappedWithMatcher);
                } else {
                    this.emitter.on(et, wrappedWithLogging);
                }
            }
        }

        this.modules.push(module);
        await module.onLoad();

        botLogger.info(
            `📦 已注册模块: ${moduleName} (${handlers.length} 个处理器)`
        );
        return this;
    }

    /**
     * 直接监听事件（非模块化用法）
     */
    on(eventType: string, handler: (ctx: any) => void | Promise<void>): this {
        this.emitter.on(eventType, handler);
        return this;
    }

    /**
     * 注册自定义参数注入器
     * @param name 注入标识符 (类名)
     * @param injector 注入逻辑
     */
    registerInjector(name: string, injector: InjectorFn): this {
        defaultRegistry.register(name, injector);
        return this;
    }

    /**
     * 包装带匹配器的处理器
     */
    private wrapWithMatcher(
        handler: (ctx: any) => Promise<void>,
        meta: { matcherType?: string; matcherValue?: string | string[] },
        handlerName: string
    ): (ctx: any) => Promise<void> {
        return async (ctx: any) => {
            if (!("content" in ctx)) return;

            const content: string = ctx.content ?? "";
            let result;

            switch (meta.matcherType) {
                case "command":
                    result = matchCommand(content, meta.matcherValue as string);
                    break;
                case "prefix":
                    result = matchPrefix(content, meta.matcherValue as string | string[]);
                    break;
                case "suffix":
                    result = matchSuffix(content, meta.matcherValue as string | string[]);
                    break;
                case "keyword":
                    result = matchKeyword(content, meta.matcherValue as string);
                    break;
                default:
                    return;
            }

            if (result?.matched) {
                eventLogger.debug(`匹配器命中 [${meta.matcherType}:${meta.matcherValue}] ━━▶ 调用 [${handlerName}]`);
                const enrichedCtx = { ...ctx, content: result.rest, rawContent: content };
                await handler(enrichedCtx);
            }
        };
    }

    /**
     * 规范化媒体参数
     */
    private normalizeMedia(options?: SendMessageOptions): MediaElement | undefined {
        if (options?.mediaElement) return options.mediaElement;

        const { image, video, voice, file } = options || {};

        if (image) return this.toMediaElement("image", image);
        if (video) return this.toMediaElement("video", video);
        if (voice) return this.toMediaElement("voice", voice);
        if (file) return this.toMediaElement("file", file);

        return undefined;
    }

    private toMediaElement(type: any, val: any): MediaElement {
        if (typeof val === "string") return { type, url: val.startsWith("http") ? val : undefined, path: val.startsWith("http") ? undefined : val };
        if (val instanceof Uint8Array) return { type, data: val };
        return val as MediaElement;
    }

    // ─── 消息发送 ──────────────────────────────────────────────

    async sendGroupMessage(
        target: Target,
        content: string = " ",
        options?: Omit<SendMessageOptions, "content">
    ): Promise<MessageSentResult | OpenAPIError> {
        const msgSeq = this.config.randomMsgSeq
            ? Math.floor(Math.random() * 100) + 1
            : undefined;

        const proactive = options?.proactive ?? false;
        const isWakeup = options?.is_wakeup ?? false;

        // 互斥逻辑：如果是互动召回 (isWakeup) 或主动消息 (proactive)，则不传 msgId 和 eventId
        const eventId = (proactive || isWakeup) ? undefined : target.eventId || undefined;
        const msgId = (proactive || isWakeup) ? undefined : target.targetId || undefined;

        const media = this.normalizeMedia(options as any);
        const msgType = getMsgType(content, {
            media,
            markdown: options?.markdown,
            ark: options?.ark,
        });

        const messageData = this.api.prepareMessageData({
            content, msgType, eventId, msgId, msgSeq,
            markdown: options?.markdown,
            keyboard: options?.keyboard,
            ark: options?.ark,
            isWakeup: isWakeup,
        });

        const resp = await this.api.sendMessage("group", target.targetUnit, messageData, media);
        if (isOpenAPIError(resp)) return resp;
        return {
            id: resp.id,
            timestamp: resp.timestamp,
            recall: () => this.recallGroupMessage(target.targetUnit, resp.id!),
        };
    }

    async sendC2CMessage(
        target: Target,
        content: string = " ",
        options?: Omit<SendMessageOptions, "content">
    ): Promise<MessageSentResult | OpenAPIError> {
        const msgSeq = this.config.randomMsgSeq
            ? Math.floor(Math.random() * 100) + 1
            : undefined;

        const proactive = options?.proactive ?? false;
        const isWakeup = options?.is_wakeup ?? false;

        // 互斥逻辑：如果是互动召回 (isWakeup) 或主动消息 (proactive)，则不传 msgId 和 eventId
        const eventId = (proactive || isWakeup) ? undefined : target.eventId || undefined;
        const msgId = (proactive || isWakeup) ? undefined : target.targetId || undefined;

        const media = this.normalizeMedia(options as any);
        const msgType = getMsgType(content, {
            media,
            markdown: options?.markdown,
            ark: options?.ark,
        });

        const messageData = this.api.prepareMessageData({
            content, msgType, eventId, msgId, msgSeq,
            markdown: options?.markdown,
            keyboard: options?.keyboard,
            ark: options?.ark,
            isWakeup: isWakeup,
        });

        const resp = await this.api.sendMessage("c2c", target.targetUnit, messageData, media);
        if (isOpenAPIError(resp)) return resp;
        return {
            id: resp.id,
            timestamp: resp.timestamp,
            recall: () => this.recallC2CMessage(target.targetUnit, resp.id!),
        };
    }

    async sendChannelMessage(
        target: Target,
        content: string = " ",
        options?: Omit<SendGuildMessageOptions, "content">
    ): Promise<MessageSentResult | OpenAPIError> {
        const proactive = options?.proactive ?? false;
        const msgId = proactive ? undefined : target.targetId || undefined;
        const eventId = proactive ? undefined : target.eventId || undefined;

        const imageElement = (typeof options?.image === "string")
            ? { type: "image" as const, url: (options.image as string).startsWith("http") ? (options.image as string) : undefined, path: (options.image as string).startsWith("http") ? undefined : (options.image as string) }
            : (options?.image as Image);

        const messageData = this.api.prepareGuildMessageData({
            content, image: imageElement?.url, msgId, eventId,
            markdown: options?.markdown, ark: options?.ark, embed: options?.embed,
        });

        // 频道发送也可以带 is_wakeup
        (messageData as any).is_wakeup = (options as any)?.is_wakeup;

        const resp = await this.api.sendGuildMessage("channel", target.targetUnit, messageData, imageElement as any);
        if (isOpenAPIError(resp)) return resp;
        return {
            id: resp.id,
            timestamp: resp.timestamp,
            recall: (hideTip?: boolean) => this.recallChannelMessage(target.targetUnit, resp.id!, hideTip),
        };
    }

    async sendDmsMessage(
        target: Target,
        content: string = " ",
        options?: Omit<SendGuildMessageOptions, "content">
    ): Promise<MessageSentResult | OpenAPIError> {
        const proactive = options?.proactive ?? false;
        const msgId = proactive ? undefined : target.targetId || undefined;
        const eventId = proactive ? undefined : target.eventId || undefined;

        const imageElement = (typeof options?.image === "string")
            ? { type: "image" as const, url: (options.image as string).startsWith("http") ? (options.image as string) : undefined, path: (options.image as string).startsWith("http") ? undefined : (options.image as string) }
            : (options?.image as Image);

        const messageData = this.api.prepareGuildMessageData({
            content, image: imageElement?.url, msgId, eventId,
            markdown: options?.markdown, ark: options?.ark, embed: options?.embed,
        });

        // 频道发送也可以带 is_wakeup
        (messageData as any).is_wakeup = (options as any)?.is_wakeup;

        const resp = await this.api.sendGuildMessage("dms", target.targetUnit, messageData, imageElement as any);
        if (isOpenAPIError(resp)) return resp;
        return {
            id: resp.id,
            timestamp: resp.timestamp,
            recall: (hideTip?: boolean) => this.recallDmsMessage(target.targetUnit, resp.id!, hideTip),
        };
    }

    /**
     * 统一发送接口 — 根据消息上下文自动路由
     */
    async sendMessage(
        ctx: MessageContext,
        content: string = " ",
        options?: Omit<SendMessageOptions, "content">
    ): Promise<MessageSentResult | OpenAPIError> {
        switch (ctx.type) {
            case "GROUP_AT_MESSAGE_CREATE":
                return this.sendGroupMessage(ctx.target, content, options);
            case "C2C_MESSAGE_CREATE":
                return this.sendC2CMessage(ctx.target, content, options);
            case "AT_MESSAGE_CREATE":
                return this.sendChannelMessage(ctx.target, content, options as any);
            case "DIRECT_MESSAGE_CREATE":
                return this.sendDmsMessage(ctx.target, content, options as any);
            default:
                throw new Error(`不支持的消息类型: ${(ctx as any).type}`);
        }
    }

    // ─── 消息撤回 ──────────────────────────────────────────────

    async recallGroupMessage(targetId: string, messageId: string): Promise<boolean> {
        return this.api.recallMessage("group", targetId, messageId);
    }

    async recallC2CMessage(targetId: string, messageId: string): Promise<boolean> {
        return this.api.recallMessage("c2c", targetId, messageId);
    }

    async recallChannelMessage(
        channelId: string,
        messageId: string,
        hideTip: boolean = false
    ): Promise<boolean> {
        return this.api.recallMessage("channel", channelId, messageId, hideTip);
    }

    async recallDmsMessage(
        guildId: string,
        messageId: string,
        hideTip: boolean = false
    ): Promise<boolean> {
        return this.api.recallMessage("dms", guildId, messageId, hideTip);
    }

    // ─── 启动 ──────────────────────────────────────────────────

    async start(): Promise<void> {
        printBanner();
        botLogger.info("QQ Bot SDK 启动中...");

        // 1. 获取 Access Token (失败不阻塞服务启动)
        try {
            await startTokenRefresh(this.config.appId, this.config.clientSecret);
        } catch (e) {
            botLogger.warn("Access Token 获取失败，消息发送功能暂不可用。请检查 appId 和 clientSecret。");
            botLogger.debug("错误详情:", e);
        }

        // 2. 启动 Elysia HTTP 服务
        this.elysia.listen({
            port: this.config.port,
            hostname: this.config.host,
        });

        botLogger.info(`🌐 Webhook: http://${this.config.host}:${this.config.port}${this.config.postEventPath}`);
        botLogger.info(`🏖️  沙箱模式: ${this.config.isSandbox ? "开启" : "关闭"}`);
        botLogger.info(`🐛 调试模式: ${this.config.debug ? "开启" : "关闭"}`);
        botLogger.info("🦊 QQ Bot 就绪!");
    }

    /**
     * 停止 Bot
     */
    async stop(): Promise<void> {
        stopTokenRefresh();
        for (const module of this.modules) {
            await module.onUnload();
        }
        this.elysia.stop();
        botLogger.info("🦊 QQ Bot 已停止");
    }
}
