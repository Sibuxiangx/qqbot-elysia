// ============================================================
// QQ Bot SDK — 装饰器
// ============================================================

import "reflect-metadata";
import type { HandlerMeta } from "./types/types";

/**
 * 存储装饰器元数据的 Symbol key
 */
export const HANDLER_META_KEY = Symbol("handler_meta");

/**
 * 获取类实例上所有已注册的处理器元数据
 */
export function getHandlerMetas(target: any): HandlerMeta[] {
    return target[HANDLER_META_KEY] ?? [];
}

/**
 * 向类原型上追加或合并处理器元数据
 */
function addHandlerMeta(
    target: any,
    meta: Partial<HandlerMeta>
): void {
    if (!target[HANDLER_META_KEY]) {
        target[HANDLER_META_KEY] = [];
    }

    const metas = target[HANDLER_META_KEY] as HandlerMeta[];
    const propertyKey = meta.propertyKey!;

    // 寻找该方法是否已有元数据 (为了支持组合)
    let existing = metas.find(m => m.propertyKey === propertyKey);

    if (!existing) {
        // 获取参数类型
        const paramTypes = Reflect.getMetadata("design:paramtypes", target, propertyKey);
        meta.paramTypes = paramTypes;

        // 新建
        metas.push(meta as HandlerMeta);
    } else {
        // 合并事件类型
        if (meta.eventTypes) {
            existing.eventTypes = [...new Set([...(existing.eventTypes || []), ...meta.eventTypes])];
        }
        // 合并匹配器
        if (meta.matcherType) existing.matcherType = meta.matcherType;
        if (meta.matcherValue) existing.matcherValue = meta.matcherValue;
    }
}

// ─── 事件监听装饰器 (作用域过滤器) ──────────────────────────

/**
 * 限制为群消息
 */
export function OnGroup(): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            eventTypes: ["GROUP_AT_MESSAGE_CREATE"],
        });
    };
}

/**
 * 限制为 C2C 私聊
 */
export function OnC2C(): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            eventTypes: ["C2C_MESSAGE_CREATE"],
        });
    };
}

/**
 * 基础监听 (保持兼容)
 */
export function OnGroupMessage() { return OnGroup(); }
export function OnC2CMessage() { return OnC2C(); }
export function OnChannelMessage() { return OnChannel(); }
export function OnDirectMessage() { return OnDirect(); }

/**
 * 监听频道消息
 */
export function OnChannel(): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            eventTypes: ["AT_MESSAGE_CREATE"],
        });
    };
}

/**
 * 监听频道私聊
 */
export function OnDirect(): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            eventTypes: ["DIRECT_MESSAGE_CREATE"],
        });
    };
}

/**
 * 监听原始事件
 */
export function OnEvent(eventType: string): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            eventTypes: [eventType],
        });
    };
}

// ─── 匹配器装饰器 (逻辑匹配) ───────────────────────────────────

/**
 * 核心匹配器工厂
 */
function createMatcherDecorator(
    type: "command" | "prefix" | "suffix" | "keyword",
    value: string | string[]
): MethodDecorator {
    return (target, propertyKey) => {
        addHandlerMeta(target, {
            propertyKey: String(propertyKey),
            matcherType: type,
            matcherValue: value,
        });
    };
}

// ─── 统一匹配器 (@OnCommand 等) ────────────────────────────────

/**
 * 命令匹配 (默认支持群聊和私聊)
 */
export function OnCommand(command: string): MethodDecorator {
    return createMatcherDecorator("command", command);
}

/**
 * 前缀匹配
 */
export function OnPrefix(prefix: string | string[]): MethodDecorator {
    return createMatcherDecorator("prefix", prefix);
}

/**
 * 后缀匹配
 */
export function OnSuffix(suffix: string | string[]): MethodDecorator {
    return createMatcherDecorator("suffix", suffix);
}

/**
 * 关键词匹配
 */
export function OnKeyword(keyword: string): MethodDecorator {
    return createMatcherDecorator("keyword", keyword);
}

// ─── 旧版兼容 (标记为弃用或保持现状) ──────────────────────────

export function OnC2CCommand(command: string): MethodDecorator {
    return (t, k, d) => { OnC2C()(t, k, d); OnCommand(command)(t, k, d); };
}
export function OnChannelCommand(command: string): MethodDecorator {
    return (t, k, d) => { OnChannel()(t, k, d); OnCommand(command)(t, k, d); };
}
export function OnC2CPrefix(prefix: string | string[]): MethodDecorator {
    return (t, k, d) => { OnC2C()(t, k, d); OnPrefix(prefix)(t, k, d); };
}
export function OnC2CSuffix(suffix: string | string[]): MethodDecorator {
    return (t, k, d) => { OnC2C()(t, k, d); OnSuffix(suffix)(t, k, d); };
}
export function OnC2CKeyword(keyword: string): MethodDecorator {
    return (t, k, d) => { OnC2C()(t, k, d); OnKeyword(keyword)(t, k, d); };
}
