import type { Attachment, Author, GroupInfo as IGroupInfo, GroupMember } from "../types/types";

/** 匹配后的消息内容 (rest) */
export class Content extends String { }
/** 原始消息内容 (rawContent) */
export class RawContent extends String { }
/** 附件列表 */
export class AttachmentList extends Array<Attachment> { }

/** 群信息 */
export class GroupInfo {
    constructor(public data: IGroupInfo) { }
}

/** 发送者信息 */
export class AuthorInfo {
    constructor(public data: Author) { }
}

/** 成员信息 (仅群聊有效) */
export class MemberInfo {
    constructor(public data: GroupMember) { }
}
