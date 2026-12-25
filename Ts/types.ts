export interface DiscordGuildInfo {
    id: string;
    name: string;
    icon: string | null;
    splash: string | null;
    banner: string | null;
    description: string | null;
    premium_subscription_count?: number;
}

export interface DiscordInviteResponse {
    code: string;
    guild: DiscordGuildInfo;
    approximate_member_count: number;
    approximate_presence_count: number;
}

export type MemberStatus = "online" | "idle" | "dnd";

export interface DiscordWidgetMember {
    id: string;
    username: string;
    discriminator: string;
    avatar: string | null;
    status: MemberStatus;
    avatar_url: string;
    channel_id?: string;
    game?: {
        name: string;
    };
}

export interface DiscordWidgetChannel {
    id: string;
    name: string;
    position: number;
}

export interface DiscordWidgetResponse {
    id: string;
    name: string;
    instant_invite: string | null;
    channels: DiscordWidgetChannel[];
    members: DiscordWidgetMember[];
    presence_count: number;
}

export interface LocalVerifyRecord {
    nick: string;
    bolge: string;
    timestamp: number;
}