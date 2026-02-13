import { Content, RawContent, AttachmentList, GroupInfo, AuthorInfo, MemberInfo } from "./markers";

export type InjectorFn = (ctx: any) => any;

export class InjectorRegistry {
    private injectors = new Map<string, InjectorFn>();

    constructor() {
        this.registerDefaultInjectors();
    }

    private registerDefaultInjectors() {
        this.register("Content", (ctx) => new Content(ctx.content));
        this.register("RawContent", (ctx) => new RawContent(ctx.rawContent));
        this.register("AttachmentList", (ctx) => {
            if (!ctx.attachments || ctx.attachments.length === 0) {
                return null; // Signals skip if non-optional
            }
            return ctx.attachments;
        });
        this.register("GroupInfo", (ctx) => ctx.group ? new GroupInfo(ctx.group) : null);
        this.register("AuthorInfo", (ctx) => ctx.author ? new AuthorInfo(ctx.author) : null);
        this.register("MemberInfo", (ctx) => ctx.member ? new MemberInfo(ctx.member) : null);

        // Context 注入 (如果类名包含 Context 或为 Object)
        this.register("MessageContext", (ctx) => ctx);
        this.register("GroupMessageContext", (ctx) => ctx);
        this.register("C2CMessageContext", (ctx) => ctx);
        this.register("ChannelMessageContext", (ctx) => ctx);
        this.register("DirectMessageContext", (ctx) => ctx);
        this.register("Object", (ctx) => ctx);
    }

    register(name: string, injector: InjectorFn) {
        this.injectors.set(name, injector);
    }

    get(name: string): InjectorFn | undefined {
        return this.injectors.get(name);
    }
}

export const defaultRegistry = new InjectorRegistry();
