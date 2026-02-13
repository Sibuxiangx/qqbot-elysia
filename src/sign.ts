// ============================================================
// QQ Bot SDK — Ed25519 签名模块
// ============================================================

import * as ed from "@noble/ed25519";

/**
 * QQ 开放平台签名算法
 * 使用 Ed25519 私钥对数据进行签名
 */
export function sign(secret: string, data: string): string {
    const secretBytes = new TextEncoder().encode(secret);
    // Ed25519 私钥为 32 字节 seed
    const privateKey = secretBytes.slice(0, 32);
    // 同步签名
    const dataBytes = new TextEncoder().encode(data);
    // @noble/ed25519 v2+ 使用 sync 方式时需配置 sha512
    const signature = ed.sign(dataBytes, privateKey);
    return Buffer.from(signature).toString("hex");
}

/**
 * 处理 QQ Webhook 签名验证请求
 */
export async function handleSignatureVerify(
    secret: string,
    plainToken: string,
    eventTs: string
): Promise<{ plain_token: string; signature: string }> {
    const signature = sign(secret, eventTs + plainToken);
    return { plain_token: plainToken, signature };
}
