import { DISCORD_CONFIG } from "../Ayarlar/config.js";
import type {
    DiscordInviteResponse,
    DiscordWidgetChannel,
    DiscordWidgetMember,
    DiscordWidgetResponse,
    MemberStatus
} from "./types.js";

let tumAktifUyeler: DiscordWidgetMember[] = [];

function getEl<T extends HTMLElement>(id: string): T | null {
    return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
}

function uyariGoster(mesajHtml: string): void {
    const box = getEl<HTMLDivElement>("setupAlert");
    const textBox = getEl<HTMLDivElement>("setupAlertText");
    if (box && textBox) {
        textBox.innerHTML = mesajHtml;
        box.classList.remove("hidden");
    }
}

function uyariGizle(): void {
    const box = getEl<HTMLDivElement>("setupAlert");
    if (box) box.classList.add("hidden");
}

function durumMetni(status: MemberStatus): string {
    switch (status) {
        case "online":
            return "Çevrimiçi";
        case "idle":
            return "Boşta";
        case "dnd":
            return "Rahatsız Etmeyin";
        default:
            return "Aktif";
    }
}

function escapeHtml(str: string): string {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function sosyalMedyaKur(): void {
    const container = getEl<HTMLDivElement>("socialLinks");
    if (!container) return;

    container.innerHTML = "";
    const inviteUrl = `https://discord.gg/${DISCORD_CONFIG.davetKodu}`;

    const liste = [
        { url: inviteUrl, cls: "discord", icon: '<i class="fa-brands fa-discord"></i>', title: "Discord" },
        { url: DISCORD_CONFIG.sosyalMedya.youtube, cls: "youtube", icon: '<i class="fa-brands fa-youtube"></i>', title: "YouTube" },
        { url: DISCORD_CONFIG.sosyalMedya.kick, cls: "kick", icon: "K", title: "Kick" },
        { url: DISCORD_CONFIG.sosyalMedya.instagram, cls: "insta", icon: '<i class="fa-brands fa-instagram"></i>', title: "Instagram" },
        { url: DISCORD_CONFIG.sosyalMedya.tiktok, cls: "tiktok", icon: '<i class="fa-brands fa-tiktok"></i>', title: "TikTok" }
    ];

    for (const item of liste) {
        if (item.url && item.url.trim() !== "") {
            const a = document.createElement("a");
            a.href = item.url;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.className = `soc-btn ${item.cls}`;
            a.title = item.title;
            a.innerHTML = item.icon;
            container.appendChild(a);
        }
    }
}

function uyeleriListele(liste: DiscordWidgetMember[]): void {
    const container = getEl<HTMLDivElement>("membersList");
    setText("shown-members-count", `${liste.length} Kişi`);
    if (!container) return;

    if (liste.length === 0) {
        container.innerHTML = `<div class="empty-state">Eşleşen veya görüntülenebilen aktif üye bulunamadı.</div>`;
        return;
    }

    container.innerHTML = liste
        .map((m) => {
            const oyunBilgisi = m.game
                ? `<i class="fa-solid fa-gamepad"></i> ${escapeHtml(m.game.name)}`
                : durumMetni(m.status);

            return `
            <div class="member-item">
                <div class="m-avatar-wrap">
                    <img src="${escapeHtml(m.avatar_url)}" alt="${escapeHtml(m.username)}" loading="lazy">
                    <span class="m-status ${m.status}"></span>
                </div>
                <div class="m-info">
                    <div class="m-name">${escapeHtml(m.username)}</div>
                    <div class="m-game">${oyunBilgisi}</div>
                </div>
            </div>`;
        })
        .join("");
}

function sesKanallariniListele(kanallar: DiscordWidgetChannel[], uyeler: DiscordWidgetMember[]): void {
    const vList = getEl<HTMLDivElement>("voiceList");
    setText("voice-count", `${kanallar.length} Kanal`);
    if (!vList) return;

    if (kanallar.length === 0) {
        vList.innerHTML = `<div class="empty-state">Widget'ta görüntülenen ses kanalı yok.</div>`;
        return;
    }

    const siraliKanallar = [...kanallar].sort((a, b) => a.position - b.position);

    vList.innerHTML = siraliKanallar
        .map((ch) => {
            const kisiler = uyeler.filter((m) => m.channel_id === ch.id);
            const kisiHtml =
                kisiler.length > 0
                    ? `<div class="v-members">` +
                      kisiler
                          .map(
                              (k) => `
                        <div class="v-member-chip">
                            <img src="${escapeHtml(k.avatar_url)}" alt="${escapeHtml(k.username)}">
                            <span>${escapeHtml(k.username)}</span>
                        </div>`
                          )
                          .join("") +
                      `</div>`
                    : "";

            return `
            <div class="voice-item-wrap">
                <div class="voice-row">
                    <div class="v-name"><i class="fa-solid fa-volume-high"></i> ${escapeHtml(ch.name)}</div>
                    <span class="v-users">${kisiler.length} kişi</span>
                </div>
                ${kisiHtml}
            </div>`;
        })
        .join("");
}

async function verileriCek(): Promise<void> {
    const { davetKodu, sunucuID } = DISCORD_CONFIG;

    if (!davetKodu || davetKodu === "DAVET_KODUNU_YAZ") {
        uyariGoster(
            "<strong>Kurulum Gerekli:</strong> <code>Ayarlar/config.ts</code> dosyasını açıp <code>davetKodu</code> ve <code>sunucuID</code> alanlarını doldurun, ardından terminalde <code>npx tsc</code> çalıştırın."
        );
        setText("sync-text", "Ayarlar Eksik");
        return;
    }

    uyariGizle();
    setText("sync-text", "Güncelleniyor...");

    const davetLink = `https://discord.gg/${davetKodu}`;
    const heroJoinBtn = getEl<HTMLAnchorElement>("hero-join-btn");
    const topJoinBtn = getEl<HTMLAnchorElement>("top-join-btn");
    if (heroJoinBtn) heroJoinBtn.href = davetLink;
    if (topJoinBtn) topJoinBtn.href = davetLink;

    // 1. DISCORD DAVET API'Sİ
    try {
        const invRes = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(davetKodu)}?with_counts=true`);
        if (!invRes.ok) {
            throw new Error("Davet kodu geçersiz veya süresi dolmuş.");
        }

        const invData = (await invRes.json()) as DiscordInviteResponse;
        const g = invData.guild;

        document.title = `${g.name} | Discord Hub`;
        setText("side-name", g.name);
        setText("hero-title", g.name);
        setText("about-title", `${g.name} Hakkında`);
        setText("meta-id", g.id);

        const aciklama = g.description || `${g.name} resmi Discord topluluk merkezi.`;
        setText("hero-desc", aciklama);
        setText("about-desc", aciklama);

        setText("total-members", invData.approximate_member_count.toLocaleString("tr-TR"));
        setText("online-members", invData.approximate_presence_count.toLocaleString("tr-TR"));
        setText("boost-count", String(g.premium_subscription_count ?? 0));

        setText("server-status-text", "Aktif");
        getEl<HTMLSpanElement>("server-status-dot")?.classList.add("online");

        if (g.icon) {
            const ext = g.icon.startsWith("a_") ? "gif" : "png";
            const iconUrl = `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${ext}?size=256`;

            ["side-icon", "hero-icon"].forEach((id) => {
                const img = getEl<HTMLImageElement>(id);
                if (img) {
                    img.src = iconUrl;
                    img.classList.remove("hidden");
                }
            });
            getEl<HTMLDivElement>("side-icon-placeholder")?.classList.add("hidden");
            getEl<HTMLDivElement>("hero-icon-placeholder")?.classList.add("hidden");
        }

        const bannerImg = g.banner || g.splash;
        const heroBanner = getEl<HTMLDivElement>("heroBanner");
        if (bannerImg && heroBanner) {
            const folder = g.banner ? "banners" : "splashes";
            const ext = bannerImg.startsWith("a_") ? "gif" : "png";
            const bannerUrl = `https://cdn.discordapp.com/${folder}/${g.id}/${bannerImg}.${ext}?size=1024`;
            heroBanner.style.backgroundImage = `linear-gradient(90deg, rgba(10,6,20,0.92), rgba(10,6,20,0.72)), url('${bannerUrl}')`;
        }
    } catch (err) {
        const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
        uyariGoster(`<strong>Davet API Hatası:</strong> ${escapeHtml(msg)}`);
    }

    // 2. DISCORD WIDGET API'Sİ
    if (sunucuID && sunucuID !== "SUNUCU_ID_YAZ") {
        try {
            const wRes = await fetch(`https://discord.com/api/guilds/${encodeURIComponent(sunucuID)}/widget.json`);
            if (!wRes.ok) {
                throw new Error("Widget kapalı veya Sunucu ID hatalı.");
            }

            const wData = (await wRes.json()) as DiscordWidgetResponse;
            tumAktifUyeler = wData.members ?? [];

            let cOnline = 0;
            let cIdle = 0;
            let cDnd = 0;
            let cGame = 0;

            for (const m of tumAktifUyeler) {
                if (m.status === "online") cOnline++;
                else if (m.status === "idle") cIdle++;
                else if (m.status === "dnd") cDnd++;
                if (m.game) cGame++;
            }

            setText("count-online", String(cOnline));
            setText("count-idle", String(cIdle));
            setText("count-dnd", String(cDnd));
            setText("count-playing", String(cGame));

            uyeleriListele(tumAktifUyeler);
            sesKanallariniListele(wData.channels ?? [], tumAktifUyeler);
        } catch {
            const membersList = getEl<HTMLDivElement>("membersList");
            const voiceList = getEl<HTMLDivElement>("voiceList");
            if (membersList) {
                membersList.innerHTML = `<div class="empty-state">Canlı üye listesi için Discord Sunucu Ayarları &gt; Widget'ı etkinleştirin ve <code>config.ts</code> içine ID'yi yazın.</div>`;
            }
            if (voiceList) {
                voiceList.innerHTML = `<div class="empty-state">Widget kapalı.</div>`;
            }
        }
    } else {
        const membersList = getEl<HTMLDivElement>("membersList");
        const voiceList = getEl<HTMLDivElement>("voiceList");
        if (membersList) membersList.innerHTML = `<div class="empty-state"><code>config.ts</code> içine <code>sunucuID</code> ekleyin.</div>`;
        if (voiceList) voiceList.innerHTML = `<div class="empty-state">Sunucu ID girilmedi.</div>`;
    }

    const simdi = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    setText("meta-time", simdi);
    setText("sync-text", `Bağlı (${simdi})`);
    getEl<HTMLSpanElement>("sync-dot")?.classList.add("online");
}

function eventleriBagla(): void {
    const sidebar = getEl<HTMLElement>("sidebar");
    const mobileMenuBtn = getEl<HTMLButtonElement>("mobileMenuBtn");

    mobileMenuBtn?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
    });

    document.querySelectorAll(".side-nav .nav-item").forEach((link) => {
        link.addEventListener("click", () => {
            if (window.innerWidth <= 992) {
                sidebar?.classList.remove("open");
            }
        });
    });

    const searchInput = getEl<HTMLInputElement>("memberSearch");
    searchInput?.addEventListener("input", () => {
        const q = searchInput.value.toLowerCase().trim();
        const filtreli = tumAktifUyeler.filter(
            (m) =>
                m.username.toLowerCase().includes(q) ||
                (m.game && m.game.name.toLowerCase().includes(q))
        );
        uyeleriListele(filtreli);
    });

    getEl<HTMLButtonElement>("refreshBtn")?.addEventListener("click", () => {
        void verileriCek();
    });

    const copyBtn = getEl<HTMLButtonElement>("copyInviteBtn");
    copyBtn?.addEventListener("click", async () => {
        const link = `https://discord.gg/${DISCORD_CONFIG.davetKodu}`;
        await navigator.clipboard.writeText(link);
        const eski = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Kopyalandı!';
        setTimeout(() => {
            copyBtn.innerHTML = eski;
        }, 2500);
    });
}

// Başlat
document.addEventListener("DOMContentLoaded", () => {
    eventleriBagla();
    sosyalMedyaKur();
    void verileriCek();
    setInterval(() => {
        void verileriCek();
    }, (DISCORD_CONFIG.yenilemeSuresiSn || 60) * 1000);
});