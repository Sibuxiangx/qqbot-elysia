// ============================================================
// QQ Bot SDK — 事件系统
// ============================================================

import type {
    Payload,
    PayloadData,
    GroupMessageContext,
    C2CMessageContext,
    ChannelMessageContext,
    DirectMessageContext,
    GroupRobotEventContext,
    FriendEventContext,
    ProactiveGroupEventContext,
    ProactiveC2CEventContext,
    Target,
    GroupInfo,
    GroupMember,
    Author,
    MessageContext,
} from "./types/types";
import { eventLogger } from "./logger";

// ─── EventEmitter ────────────────────────────────────────────

type EventHandler = (ctx: any) => void | Promise<void>;

export class EventEmitter {
    private listeners = new Map<string, EventHandler[]>();

    on(event: string, handler: EventHandler): void {
        const existing = this.listeners.get(event) ?? [];
        existing.push(handler);
        this.listeners.set(event, existing);
    }

    async emit(event: string, data: any): Promise<void> {
        const handlers = this.listeners.get(event);
        if (!handlers || handlers.length === 0) return;

        for (const handler of handlers) {
            try {
                await handler(data);
            } catch (e) {
                eventLogger.error(`处理 ${event} 事件时出错:`, e);
            }
        }
    }

    off(event: string, handler?: EventHandler): void {
        if (!handler) {
            this.listeners.delete(event);
        } else {
            const existing = this.listeners.get(event);
            if (existing) {
                this.listeners.set(
                    event,
                    existing.filter((h) => h !== handler)
                );
            }
        }
    }
}

// ─── 事件上下文构造 ──────────────────────────────────────────

/**
 * 根据 Webhook Payload 构造群消息上下文
 */
export function createGroupMessageContext(
    payload: Payload,
    replyFn: (target: Target, content: string, options?: any) => Promise<any>
): GroupMessageContext {
    const d = payload.d;
    const target: Target = {
        targetUnit: d.group_openid ?? "",
        targetId: d.id ?? "",
        eventId: payload.id ?? "",
    };

    const group: GroupInfo = {
        group_id: d.group_id ?? "",
        group_openid: d.group_openid ?? "",
    };

    const member: GroupMember = {
        member_openid: d.author?.member_openid ?? "",
    };

    return {
        type: "GROUP_AT_MESSAGE_CREATE",
        scene: "group",
        id: d.id ?? "",
        content: d.content?.trim() ?? "",
        rawContent: d.content ?? "",
        timestamp: String(d.timestamp ?? ""),
        userId: d.author?.member_openid ?? "",
        author: d.author,
        attachments: d.attachments,
        target,
        data: d,
        reply: (content, options) => replyFn(target, String(content), options),
        group,
        member,
        groupOpenid: d.group_openid ?? "",
    };
}

/**
 * 构造 C2C 消息上下文
 */
export function createC2CMessageContext(
    payload: Payload,
    replyFn: (target: Target, content: string, options?: any) => Promise<any>
): C2CMessageContext {
    const d = payload.d;
    const target: Target = {
        targetUnit: d.author?.user_openid ?? "",
        targetId: d.id ?? "",
        eventId: payload.id ?? "",
    };

    return {
        type: "C2C_MESSAGE_CREATE",
        scene: "c2c",
        id: d.id ?? "",
        content: d.content?.trim() ?? "",
        rawContent: d.content ?? "",
        timestamp: String(d.timestamp ?? ""),
        userId: d.author?.user_openid ?? "",
        author: d.author,
        attachments: d.attachments,
        target,
        data: d,
        reply: (content, options) => replyFn(target, String(content), options),
    };
}

/**
 * 构造频道消息上下文
 */
export function createChannelMessageContext(
    payload: Payload,
    replyFn: (target: Target, content: string, options?: any) => Promise<any>
): ChannelMessageContext {
    const d = payload.d;
    const target: Target = {
        targetUnit: d.channel_id ?? "",
        targetId: d.id ?? "",
        eventId: payload.id ?? "",
    };

    return {
        type: "AT_MESSAGE_CREATE",
        scene: "channel",
        id: d.id ?? "",
        content: d.content?.trim() ?? "",
        rawContent: d.content ?? "",
        timestamp: String(d.timestamp ?? ""),
        userId: d.author?.id ?? "",
        target,
        data: d,
        reply: (content, options) => replyFn(target, String(content), options),
        channelId: d.channel_id ?? "",
        guildId: d.guild_id ?? "",
    };
}

/**
 * 构造频道私信消息上下文
 */
export function createDirectMessageContext(
    payload: Payload,
    replyFn: (target: Target, content: string, options?: any) => Promise<any>
): DirectMessageContext {
    const d = payload.d;
    const target: Target = {
        targetUnit: d.guild_id ?? "",
        targetId: d.id ?? "",
        eventId: payload.id ?? "",
    };

    return {
        type: "DIRECT_MESSAGE_CREATE",
        scene: "dms",
        id: d.id ?? "",
        content: d.content?.trim() ?? "",
        rawContent: d.content ?? "",
        timestamp: String(d.timestamp ?? ""),
        userId: d.author?.id ?? "",
        target,
        data: d,
        reply: (content, options) => replyFn(target, String(content), options),
        channelId: d.channel_id ?? "",
        guildId: d.guild_id ?? "",
    };
}

/**
 * 构造 Bot 事件上下文（群机器人加入/移除）
 */
export function createGroupRobotEventContext(
    payload: Payload
): GroupRobotEventContext {
    const d = payload.d;
    return {
        id: payload.id ?? d.id ?? "",
        timestamp: Number(d.timestamp ?? 0),
        groupOpenid: d.group_openid ?? "",
        opMemberOpenid: d.op_member_openid ?? "",
    };
}

/**
 * 构造好友事件上下文
 */
export function createFriendEventContext(
    payload: Payload
): FriendEventContext {
    const d = payload.d;
    return {
        id: payload.id ?? d.id ?? "",
        timestamp: Number(d.timestamp ?? 0),
        userOpenid: d.openid ?? "",
    };
}

/**
 * 构造主动消息组控制事件上下文
 */
export function createProactiveGroupEventContext(
    payload: Payload
): ProactiveGroupEventContext {
    const d = payload.d;
    return {
        id: payload.id ?? d.id ?? "",
        timestamp: Number(d.timestamp ?? 0),
        groupOpenid: d.group_openid ?? "",
        opMemberOpenid: d.op_member_openid ?? "",
    };
}

/**
 * 构造主动消息 C2C 控制事件上下文
 */
export function createProactiveC2CEventContext(
    payload: Payload
): ProactiveC2CEventContext {
    const d = payload.d;
    return {
        id: payload.id ?? d.id ?? "",
        timestamp: Number(d.timestamp ?? 0),
        userOpenid: d.openid ?? "",
    };
}
