export interface SocialLinksConfig {
    youtube: string;
    kick: string;
    instagram: string;
    tiktok: string;
}

export interface DiscordConfig {
    davetKodu: string;
    sunucuID: string;
    basvuruWebhookURL: string;
    yenilemeSuresiSn: number;
    sosyalMedya: SocialLinksConfig;
}

export const DISCORD_CONFIG: DiscordConfig = {
    // Örn: Davet linkin https://discord.gg/nera ise buraya sadece "nera" yaz
    davetKodu: "DAVET_KODUNU_YAZ",

    // Discord Sunucu Ayarları > Widget kısmından alacağın Sunucu ID'si
    sunucuID: "SUNUCU_ID_YAZ",

    // Yetkili başvurularının düşeceği Discord kanalının Webhook URL'si
    basvuruWebhookURL: "",

    // Verilerin otomatik yenilenme süresi (saniye)
    yenilemeSuresiSn: 60,

    // Sosyal medya linkleri (boş bırakılanlar sitede gizlenir)
    sosyalMedya: {
        youtube: "",
        kick: "",
        instagram: "",
        tiktok: ""
    }
};