// ============================================================
// QQ Bot SDK — 类型定义
// ============================================================

// ─── 配置 ────────────────────────────────────────────────────

export interface BotConfig {
    /** QQ 开放平台 AppID */
    appId: string;
    /** QQ 开放平台 ClientSecret */
    clientSecret: string;
    /** Webhook 监听端口 */
    port?: number;
    /** Webhook 监听 host */
    host?: string;
    /** Webhook 路由路径 */
    postEventPath?: string;
    /** 是否沙箱环境 */
    isSandbox?: boolean;
    /** 是否随机 msg_seq */
    randomMsgSeq?: boolean;
    /** 是否打印调试日志 */
    debug?: boolean;
}

// ─── Access Token ────────────────────────────────────────────

export interface AccessToken {
    access_token: string;
    expires_in: number;
}

// ─── OpenAPI ─────────────────────────────────────────────────

export interface OpenAPIError {
    code: number;
    message: string;
}

export interface MessageSentResult {
    id: string;
    timestamp: string;
    /** 撤回该消息 (hideTip 仅对频道消息有效) */
    recall: (hideTip?: boolean) => Promise<boolean>;
}

export type OpenAPIResponse = Record<string, any>;

// ─── Target ──────────────────────────────────────────────────

export interface Target {
    /** 精确 openid (群 openid / 用户 openid / channel_id 等) */
    targetUnit: string;
    /** 被动回复消息时的 msg_id */
    targetId: string;
    /** 非用户主动事件触发时的 event_id */
    eventId: string;
}

// ─── Webhook Payload ─────────────────────────────────────────

export interface Author {
    id?: string;
    union_openid?: string;
    username?: string;
    avatar?: string;
    bot?: boolean;
    member_openid?: string;
    user_openid?: string;
}

export interface Attachment {
    id?: string;
    url: string;
    filename: string;
    width?: number;
    height?: number;
    size: number;
    content_type: string;
}

export interface Mention {
    id: string;
    username: string;
    avatar: string;
    bot: boolean;
}

export interface MessageScene {
    source: string;
}

export interface GroupInfo {
    group_id: string;
    group_openid: string;
}

export interface GroupMember {
    member_openid: string;
}

export interface GuildMember {
    nick?: string;
    roles?: string[];
    joined_at?: string;
}

export interface PayloadData {
    id?: string;
    timestamp?: string | number;
    content?: string;
    author?: Author;
    member?: GroupMember | GuildMember;
    attachments?: Attachment[];
    mentions?: Mention[];
    message_scene?: MessageScene;
    // 群
    group_id?: string;
    group_openid?: string;
    op_member_openid?: string;
    // C2C
    openid?: string;
    // Guild
    channel_id?: string;
    guild_id?: string;
    seq?: number;
    seq_in_channel?: number;
    // DMS
    direct_message?: boolean;
    src_guild_id?: string;
}

export interface Payload {
    op: number;
    id?: string;
    d: PayloadData;
    t: string;
}

// ─── 消息元素 ────────────────────────────────────────────────

export type MediaType = "image" | "video" | "voice" | "file";

export interface MediaElement {
    type: MediaType;
    url?: string;
    data?: Uint8Array;
    path?: string;
}

export interface Markdown {
    content?: string;
    custom_template_id?: string;
    params?: Array<{ key: string; values: string[] }>;
}

export interface KeyboardButtonRenderData {
    label: string;
    visited_label: string;
    style: number;
}

export interface KeyboardButtonPermission {
    type: number;
    specify_user_ids?: string[];
    specify_role_ids?: string[];
}

export interface KeyboardButtonAction {
    type: number;
    permission: KeyboardButtonPermission;
    data: string;
    reply?: boolean;
    enter?: boolean;
    anchor?: number;
    unsupport_tips: string;
}

export interface KeyboardButton {
    id?: string;
    render_data: KeyboardButtonRenderData;
    action: KeyboardButtonAction;
}

export interface KeyboardRow {
    buttons: KeyboardButton[];
}

export interface KeyboardContent {
    rows: KeyboardRow[];
}

export interface Keyboard {
    id?: string;
    content?: KeyboardContent;
}

export interface Ark { }

export interface Embed { }

export interface Image extends MediaElement {
    type: "image";
}

// ─── 消息发送 Options ────────────────────────────────────────

export interface SendMessageOptions {
    content?: string | String;
    /** @deprecated 使用 image/video/voice/file 替代 */
    mediaElement?: MediaElement;
    image?: string | Uint8Array | Image;
    video?: string | Uint8Array | MediaElement;
    voice?: string | Uint8Array | MediaElement;
    file?: string | Uint8Array | MediaElement;
    markdown?: Markdown;
    keyboard?: Keyboard;
    ark?: Ark;
    proactive?: boolean;
    is_wakeup?: boolean;
}

export interface SendGuildMessageOptions {
    content?: string;
    image?: Image;
    markdown?: Markdown;
    ark?: Ark;
    embed?: Embed;
    proactive?: boolean;
    is_wakeup?: boolean;
}

// ─── 事件类型 ────────────────────────────────────────────────

export const EventType = {
    GROUP_AT_MESSAGE_CREATE: "GROUP_AT_MESSAGE_CREATE",
    C2C_MESSAGE_CREATE: "C2C_MESSAGE_CREATE",
    AT_MESSAGE_CREATE: "AT_MESSAGE_CREATE",
    DIRECT_MESSAGE_CREATE: "DIRECT_MESSAGE_CREATE",
    GROUP_ADD_ROBOT: "GROUP_ADD_ROBOT",
    GROUP_DEL_ROBOT: "GROUP_DEL_ROBOT",
    FRIEND_ADD: "FRIEND_ADD",
    FRIEND_DEL: "FRIEND_DEL",
    GROUP_MSG_RECEIVE: "GROUP_MSG_RECEIVE",
    GROUP_MSG_REJECT: "GROUP_MSG_REJECT",
    C2C_MSG_RECEIVE: "C2C_MSG_RECEIVE",
    C2C_MSG_REJECT: "C2C_MSG_REJECT",
} as const;

export type EventTypeKey = keyof typeof EventType;

// ─── 事件上下文 ──────────────────────────────────────────────

/** 基础消息上下文 (所有场景共有) */
export interface BaseMessageContext {
    /** 事件类型 */
    type: EventTypeKey;
    /** 消息场景 */
    scene: "group" | "c2c" | "channel" | "dms";
    /** 消息 ID */
    id: string;
    /** 消息内容 (已去除 @机器人 部分) */
    content: string;
    /** 原始消息内容 */
    rawContent: string;
    /** 消息时间戳 */
    timestamp: string;
    /** 发送者 ID (openid) */
    userId: string;
    /** 发送者信息 */
    author?: Author;
    /** 附件 */
    attachments?: Attachment[];
    /** 
     * 原始数据对象 (Payload.d)
     */
    data: PayloadData;
    /** 快捷回复 */
    reply: (content: string | String, options?: Omit<SendMessageOptions, "content">) => Promise<MessageSentResult | OpenAPIError>;
    /** 目标信息 */
    target: Target;
}

export interface GroupMessageContext extends BaseMessageContext {
    scene: "group";
    /** 群信息 */
    group: GroupInfo;
    /** 群成员信息 */
    member: GroupMember;
    /** 群 openid */
    groupOpenid: string;
}

export interface C2CMessageContext extends BaseMessageContext {
    scene: "c2c";
}

export interface ChannelMessageContext extends BaseMessageContext {
    scene: "channel";
    guildId: string;
    channelId: string;
}

export interface DirectMessageContext extends BaseMessageContext {
    scene: "dms";
    guildId: string;
    channelId: string;
}

/** 统一消息上下文 (联合类型) */
export type MessageContext =
    | GroupMessageContext
    | C2CMessageContext
    | ChannelMessageContext
    | DirectMessageContext;

// ─── 注入类型 ────────────────────────────────────────────────

/** Bot 事件（非消息类） */
export interface BotEventContext {
    id: string;
    timestamp: number;
}

export interface GroupRobotEventContext extends BotEventContext {
    groupOpenid: string;
    opMemberOpenid: string;
}

export interface FriendEventContext extends BotEventContext {
    userOpenid: string;
}

export interface ProactiveGroupEventContext extends BotEventContext {
    groupOpenid: string;
    opMemberOpenid: string;
}

export interface ProactiveC2CEventContext extends BotEventContext {
    userOpenid: string;
}

// ─── 装饰器元数据 ────────────────────────────────────────────

export interface HandlerMeta {
    /** 支持的事件类型 (可多个) */
    eventTypes?: string[];
    /** 匹配器类型 */
    matcherType?: "command" | "prefix" | "suffix" | "keyword";
    /** 匹配值 */
    matcherValue?: string | string[];
    /** 方法名 */
    propertyKey: string;
    /** 参数类型 (用于注入) */
    paramTypes?: any[];
}

// ─── MessageTarget enum (for recall) ────────────────────────

export enum MessageTarget {
    GROUP = "/v2/groups/{target_id}/messages/{message_id}",
    C2C = "/v2/users/{target_id}/messages/{message_id}",
    CHANNEL = "/channels/{target_id}/messages/{message_id}",
    DMS = "/dms/{target_id}/messages/{message_id}",
}
