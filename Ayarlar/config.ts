export interface SocialLinksConfig {
    youtube: string;
    kick: string;
    instagram: string;
    tiktok: string;
    website: string;
}

export interface NeraConfig {
    sunucuAdi: string;
    altBaslik: string;
    slogan: string;
    hakkindaMetni: string;
    davetKodu: string;
    sunucuID: string;
    aktiflikWebhookURL: string;
    beklemeDakika: number;
    yenilemeSuresiSn: number;
    sosyalMedya: SocialLinksConfig;
}

export const NERA_CONFIG: NeraConfig = {
    sunucuAdi: "NERA",
    altBaslik: "C O M M U N I T Y   H U B",
    slogan: "Her şeyin birleştiği bir merkez.",
    hakkindaMetni:
        "NERA, dünyanın dört bir yanından oyuncuları, geliştiricileri ve içerik üreticilerini bir araya getiren topluluk merkezidir.",

    davetKodu: "https://discord.gg/wk3QkKYVyG",
    sunucuID: "1392028747842195456",
    aktiflikWebhookURL: "https://discord.com/api/webhooks/1586010599916314667/bCA5cxnfit21FYmpwLK9QAM2om_tHF0pSu86AXyxY3cbjY6wXGCgHqvcmuYI99ehCMdA",

    beklemeDakika: 60,
    yenilemeSuresiSn: 60,

    sosyalMedya: {
        youtube: "",
        kick: "",
        instagram: "",
        tiktok: "",
        website: ""
    }
};