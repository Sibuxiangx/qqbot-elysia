<p align="center">
  <h1 align="center">🦊 qqbot-elysia</h1>
  <p align="center">
    <strong>基于 Bun + Elysia 的 QQ 开放平台 Bot SDK</strong>
  </p>
  <p align="center">
    装饰器路由 · 依赖注入 · 模块化开发
  </p>
</p>

<p align="center">
  <a href="https://github.com/Sibuxiangx/qqbot-elysia/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.npmjs.com/package/qqbot-elysia"><img src="https://img.shields.io/npm/v/qqbot-elysia.svg" alt="npm version" /></a>
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/runtime-Bun-f9f1e1?logo=bun" alt="Bun" /></a>
</p>

---

## ✨ 特性

- **🚀 极速** — 基于 [Bun](https://bun.sh) 运行时 + [Elysia](https://elysiajs.com) Web 框架
- **🎨 装饰器路由** — 用 `@OnCommand("ping")` 声明式地注册消息处理器
- **💉 依赖注入** — 在处理器参数中直接声明你需要的数据（`Content`, `AttachmentList`, `AuthorInfo`…）
- **📦 模块化** — 继承 `BotModule` 即可创建可插拔的功能模块
- **🔐 Webhook** — 原生支持 QQ 开放平台 Webhook 验签（Ed25519）
- **🌐 多场景** — 群聊、私聊 (C2C)、频道、频道私信全覆盖
- **📋 日志** — 内置漂亮的结构化日志输出

## 📦 安装

```bash
bun add qqbot-elysia
```

> **前置要求**: [Bun](https://bun.sh) >= 1.0, TypeScript >= 5

## 🚀 快速开始

```typescript
import { Bot, BotModule, OnCommand, Content } from "qqbot-elysia";
import type { MessageContext } from "qqbot-elysia";

class PingModule extends BotModule {
  @OnCommand("ping")
  async onPing(ctx: MessageContext) {
    await ctx.reply("pong! 🏓");
  }

  @OnCommand("echo")
  async onEcho(ctx: MessageContext, content: Content) {
    await ctx.reply(content || "你没有输入任何内容");
  }
}

const bot = new Bot({
  appId: process.env.APP_ID!,
  clientSecret: process.env.CLIENT_SECRET!,
  port: 2099,
  isSandbox: true,
  debug: true,
});

await bot.use(new PingModule());
await bot.start();
```

## 📖 核心概念

### 模块 (Module)

所有功能都封装在 `BotModule` 子类中：

```typescript
class MyModule extends BotModule {
  override async onLoad() {
    // 模块加载时触发
  }

  override async onUnload() {
    // 模块卸载时触发
  }
}
```

### 装饰器 (Decorators)

| 装饰器 | 说明 |
| :--- | :--- |
| `@OnCommand("cmd")` | 匹配指定命令（群 + 私聊） |
| `@OnPrefix("前缀")` | 匹配消息前缀 |
| `@OnSuffix("后缀")` | 匹配消息后缀 |
| `@OnKeyword("关键词")` | 匹配消息关键词 |
| `@OnGroup` | 仅匹配群消息 |
| `@OnC2C` | 仅匹配私聊消息 |
| `@OnChannel` | 仅匹配频道消息 |
| `@OnDirect` | 仅匹配频道私信 |
| `@OnEvent(EventType.xxx)` | 匹配指定事件类型 |

装饰器可以**组合使用**：

```typescript
@OnGroup                    // 仅群聊
@OnCommand("admin-only")    // 匹配 "admin-only" 命令
async onAdminCmd(ctx: GroupMessageContext) {
  await ctx.reply("仅群聊可用的管理命令");
}
```

### 依赖注入 (DI)

处理器参数会根据类型标记自动注入对应的数据：

| 类型 | 说明 | 备注 |
| :--- | :--- | :--- |
| `Content` | 匹配后的消息内容 | 去除了触发词后的剩余文本 |
| `RawContent` | 原始完整消息内容 | 用户输入的全部文本 |
| `AttachmentList` | 附件列表 | 若无附件则**跳过执行** |
| `AuthorInfo` | 发送者信息 | 包含 openid、用户名等 |
| `GroupInfo` | 群信息 | 仅群聊有效 |
| `MemberInfo` | 群成员信息 | 仅群聊有效 |

```typescript
import { Content, AttachmentList, AuthorInfo } from "qqbot-elysia";

@OnCommand("save-image")
async onSaveImage(ctx: MessageContext, attachments: AttachmentList) {
  // attachments 保证不为空
  // 若消息无附件，本处理器会被自动跳过
  await ctx.reply(`收到 ${attachments.length} 张图片！`);
}
```

> **⚠️ 重要**：DI 标记类（`Content`, `AttachmentList` 等）必须用普通 `import` 导入，**不要**使用 `import type`，否则运行时元数据会丢失。

#### 自定义注入器

你可以注册自己的注入器来扩展系统：

```typescript
// 定义标记类
class Database {}

// 注册注入逻辑
bot.registerInjector("Database", (ctx) => myDatabaseInstance);

// 在处理器中使用
@OnCommand("db-test")
async test(ctx: MessageContext, db: Database) {
  // db === myDatabaseInstance
}
```

### 消息发送

```typescript
// 纯文本
await ctx.reply("Hello!");

// 图片
await ctx.reply("看看这张图", {
  image: "https://example.com/image.png",
});

// Markdown (模板)
await ctx.reply("", {
  markdown: {
    custom_template_id: "your_template_id",
    params: [{ key: "title", values: ["Hello"] }],
  },
});

// 主动消息
await bot.sendGroupMessage(groupOpenid, "主动推送消息");
await bot.sendC2CMessage(userOpenid, "主动私聊消息");
```

### 事件监听

```typescript
import { OnEvent, EventType } from "qqbot-elysia";

@OnEvent(EventType.GROUP_ADD_ROBOT)
async onBotAdded(ctx: GroupRobotEventContext) {
  console.log(`Bot 被添加到群: ${ctx.groupOpenid}`);
}

@OnEvent(EventType.FRIEND_ADD)
async onFriendAdd(ctx: FriendEventContext) {
  console.log(`新好友: ${ctx.userOpenid}`);
}
```

## 🔧 配置

```typescript
const bot = new Bot({
  appId: "你的 AppID",
  clientSecret: "你的 ClientSecret",
  port: 2099,              // Webhook 监听端口 (默认 2099)
  host: "0.0.0.0",         // 监听地址 (默认 0.0.0.0)
  postEventPath: "/postevent", // Webhook 路径
  isSandbox: false,        // 沙箱模式
  randomMsgSeq: true,      // 随机 msg_seq
  debug: false,            // 调试日志
});
```

## 📁 项目结构

```
qqbot-elysia/
├── src/
│   ├── index.ts          # 统一导出
│   ├── bot.ts            # Bot 核心类
│   ├── module.ts         # BotModule 基类
│   ├── decorators.ts     # 装饰器定义
│   ├── matchers.ts       # 消息匹配器
│   ├── events.ts         # 事件系统
│   ├── api.ts            # QQ OpenAPI 客户端
│   ├── auth.ts           # Token 管理
│   ├── sign.ts           # Ed25519 验签
│   ├── logger.ts         # 日志系统
│   ├── di/
│   │   ├── markers.ts    # DI 标记类
│   │   └── registry.ts   # 注入器注册表
│   └── types/
│       └── types.ts      # TypeScript 类型定义
├── docs/
│   └── di.md             # DI 系统详细文档
├── package.json
├── tsconfig.json
├── LICENSE
└── README.md
```

## 📝 TypeScript 配置

你的 `tsconfig.json` **必须**包含以下设置：

```json
{
  "compilerOptions": {
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true
  }
}
```

## 📄 License

[MIT](LICENSE) © Sibuxiangx
