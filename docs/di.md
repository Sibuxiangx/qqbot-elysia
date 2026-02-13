# 依赖注入 (DI) 系统指南

本 SDK 提供了一套基于装饰器和 `reflect-metadata` 的依赖注入系统，允许你在事件处理器中声明式地获取参数。

## 1. 核心概念

在模块化的处理器中，你可以直接通过参数类型声明来注入你需要的对象，而不需要从完整的 `ctx` 中手动提取。

```typescript
@OnCommand("echo")
async onEcho(ctx: MessageContext, content: Content) {
    // content 会被自动注入为匹配后的文本内容
    await ctx.reply(content);
}
```

## 2. 内置注入类型

你可以从 `@src` (或项目根目录的 `./src`) 导入以下标记类：

| 类型 | 说明 | 注入内容 | 备注 |
| :--- | :--- | :--- | :--- |
| `Content` | 匹配后的内容 | `string` (包装类) | 去除了触发指令/前缀后的剩余文本 |
| `RawContent` | 原始完整内容 | `string` (包装类) | 原始用户输入的完整字符串 |
| `AttachmentList` | 消息附件列表 | `Attachment[]` | 若消息中无附件，且参数非可选，将**跳过**逻辑执行 |
| `AuthorInfo` | 发送者信息 | `Author` | 包含 `username`, `avatar`, `openid` 等 |
| `GroupInfo` | 群信息 | `GroupInfo` | 仅在群聊事件中有效 |
| `MemberInfo` | 群成员信息 | `GroupMember` | 仅在群聊事件中有效 (openid) |
| `MessageContext` | 原始上下文 | `Context` 对象 | 完整的事件上下文 |

## 3. 运行逻辑与 "Skip Logic"

- **参数顺序**：注入器会扫描你的方法签名，根据参数的类型 (Type) 进行匹配，顺序不限。
- **Skip Logic (跳过逻辑)**：对于部分类型 (如 `AttachmentList`)，如果当前事件中不包含这些数据，SDK 会认为该处理器不满足执行条件，**自动跳过**该处理器的调用。这可以让你免去 `if (!ctx.attachments) return` 之类的样板代码。

## 4. 自定义注入器

你可以通过 `bot.registerInjector` 扩展系统，注入自己的服务或对象：

### 示例：注入数据库连接

1. **定义标识类 (Markers)**:
```typescript
class Database { } // 仅作为标识，不需要实现
```

2. **注册注入器**:
```typescript
bot.registerInjector("Database", (ctx) => {
    return myDbInstance; // 返回你想注入的实际对象
});
```

3. **在处理器中使用**:
```typescript
class MyModule extends BotModule {
    @OnCommand("db-test")
    async test(ctx: MessageContext, db: Database) {
        // db 将会是 myDbInstance
        const data = await db.query(...);
        await ctx.reply("查询成功");
    }
}
```

## 5. 提示

- 确保你的 `tsconfig.json` 开启了 `emitDecoratorMetadata` 和 `experimentalDecorators`。
- 自定义注入时的名称字符串必须与你在参数中声明的**类名**完全一致。
