// ============================================================
// QQ Bot SDK — BotModule 基类
// ============================================================

import { getHandlerMetas } from "./decorators";
import type { HandlerMeta } from "./types/types";
import { botLogger } from "./logger";

export interface CollectedHandler {
    meta: HandlerMeta;
    handler: (...args: any[]) => any;
    moduleName: string;
}

/**
 * BotModule — 模块化开发基类
 *
 * 用法:
 * ```ts
 * class MyPlugin extends BotModule {
 *   @OnCommand("ping")
 *   async onPing(ctx: GroupMessageContext) {
 *     await ctx.reply("pong!");
 *   }
 * }
 *
 * bot.use(new MyPlugin());
 * ```
 */
export abstract class BotModule {
    /** 模块加载时的钩子 */
    async onLoad(): Promise<void> { }

    /** 模块卸载时的钩子 */
    async onUnload(): Promise<void> { }

    /**
     * 收集当前模块上所有通过装饰器注册的处理器
     */
    collectHandlers(): CollectedHandler[] {
        const metas = getHandlerMetas(Object.getPrototypeOf(this));
        const handlers: CollectedHandler[] = [];
        const moduleName = this.constructor.name;

        for (const meta of metas) {
            const method = (this as any)[meta.propertyKey];
            if (typeof method === "function") {
                handlers.push({
                    meta,
                    handler: method.bind(this),
                    moduleName,
                });
            }
        }

        return handlers;
    }
}
