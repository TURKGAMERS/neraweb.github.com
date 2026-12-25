export interface AktiflikConfig {
    sunucuAdi: string;
    altBaslik: string;
    davetLinki: string;
    aktiflikWebhookURL: string;
    beklemeDakika: number;
}

export const NERA_CONFIG: AktiflikConfig = {
    sunucuAdi: "NERA",
    altBaslik: "Community Hub • Aktiflik Onay",
    davetLinki: "https://discord.gg/wk3QkKYVyG",

    // Discord Kanal Ayarları > Entegrasyonlar > Webhooklar > Webhook URL'sini Kopyala
    aktiflikWebhookURL: "https://discord.com/api/webhooks/1585996637040545792/Jhc2MDWp7YRBeL3gDjJrFboxEZWgga1JyXMyzmwkc_7mxBBY72cAjGjdJre5vVsgx9af",

    // Aynı kişinin tekrar basabilmesi için bekleme süresi (dakika). Örn: 60 dk veya 1440 (24 saat)
    beklemeDakika: 60
};