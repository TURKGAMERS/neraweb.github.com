import { NERA_CONFIG } from "../Ayarlar/config.js";
import type {
    DiscordInviteResponse,
    DiscordWidgetChannel,
    DiscordWidgetMember,
    DiscordWidgetResponse,
    LocalVerifyRecord,
    MemberStatus
} from "./types.js";

const STORAGE_COOLDOWN_KEY = "nera_son_aktiflik_zaman";
const STORAGE_RECORDS_KEY = "nera_gercek_onay_kayitlari";

let tumAktifUyeler: DiscordWidgetMember[] = [];

function getEl<T extends HTMLElement>(id: string): T | null {
    return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
}

function escapeHtml(str: string): string {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function temizDavetKoduAl(girdi: string): string {
    if (!girdi || girdi === "DAVET_KODUNU_YAZ") return "";
    let temiz = girdi.trim();
    temiz = temiz.replace(/^https?:\/\/(www\.)?(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\//i, "");
    return temiz.split("?")[0].split("/")[0].trim();
}

function temizSunucuIDAl(girdi: string): string {
    if (!girdi || girdi === "SUNUCU_ID_YAZ") return "";
    const eslesme = girdi.trim().match(/\d{17,20}/);
    return eslesme ? eslesme[0] : "";
}

function kalanBeklemeDakika(): number {
    const kayit = localStorage.getItem(STORAGE_COOLDOWN_KEY);
    if (!kayit) return 0;
    const sonZaman = Number(kayit);
    if (Number.isNaN(sonZaman)) return 0;

    const gecenMs = Date.now() - sonZaman;
    const beklemeMs = (NERA_CONFIG.beklemeDakika || 60) * 60 * 1000;
    return gecenMs < beklemeMs ? Math.ceil((beklemeMs - gecenMs) / 60000) : 0;
}

function kayitlariOku(): LocalVerifyRecord[] {
    try {
        const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as unknown;
        return Array.isArray(parsed) ? (parsed as LocalVerifyRecord[]) : [];
    } catch {
        return [];
    }
}

function kayitEkle(record: LocalVerifyRecord): void {
    const liste = kayitlariOku();
    liste.unshift(record);
    localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(liste.slice(0, 15)));
}

function onayKayitlariniCiz(): void {
    const liste = kayitlariOku();
    setText("local-verify-count", String(liste.length));

    const container = getEl<HTMLDivElement>("verifyHistoryList");
    if (!container) return;

    if (liste.length === 0) {
        container.innerHTML = `<div class="empty-state">Henüz bu cihazdan onay kaydı yok. İlk aktiflik onayını sen ver!</div>`;
        return;
    }

    container.innerHTML = liste
        .slice(0, 5)
        .map((item) => {
            const saat = new Date(item.timestamp).toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit"
            });
            const basHarf = item.nick.charAt(0).toUpperCase() || "N";
            return `
            <div class="event-row">
                <div class="ev-left">
                    <div class="ev-badge">${escapeHtml(basHarf)}</div>
                    <div>
                        <div class="ev-title">Aktiflik Onaylandı: <strong>${escapeHtml(item.nick)}</strong></div>
                        <div class="ev-sub">${escapeHtml(item.bolge)}</div>
                    </div>
                </div>
                <span class="ev-time">${saat}</span>
            </div>`;
        })
        .join("");
}

function durumMesajiGoster(tip: "success" | "error" | "info", html: string): void {
    const box = getEl<HTMLDivElement>("verifyStatusBox");
    if (!box) return;
    box.className = `verify-status ${tip}`;
    box.innerHTML = html;
    box.classList.remove("hidden");
}

function aktifimButonGuncelle(): void {
    const btn = getEl<HTMLButtonElement>("aktifimBtn");
    const nickInput = getEl<HTMLInputElement>("discordNick");
    const kalan = kalanBeklemeDakika();
    if (!btn) return;

    if (kalan > 0) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>Aktiflik Onaylandı (${kalan} dk)</span>`;
        if (nickInput) nickInput.disabled = true;
    } else {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-bolt"></i><span>Aktifim</span>`;
        if (nickInput) nickInput.disabled = false;
    }
}

async function aktiflikGonder(e: SubmitEvent): Promise<void> {
    e.preventDefault();

    const nickInput = getEl<HTMLInputElement>("discordNick");
    const bolgeSelect = getEl<HTMLSelectElement>("bolgeSecim");
    const btn = getEl<HTMLButtonElement>("aktifimBtn");
    if (!nickInput || !btn) return;

    const nick = nickInput.value.trim();
    const bolge = bolgeSelect?.value ?? "Genel";

    if (nick.length < 2) {
        durumMesajiGoster("error", `<i class="fa-solid fa-circle-exclamation"></i> Geçerli bir Discord kullanıcı adı yaz.`);
        return;
    }

    const kalan = kalanBeklemeDakika();
    if (kalan > 0) {
        durumMesajiGoster("info", `<i class="fa-solid fa-clock"></i> ${kalan} dakika sonra tekrar onaylayabilirsin.`);
        aktifimButonGuncelle();
        return;
    }

    const webhook = NERA_CONFIG.aktiflikWebhookURL.trim();
    if (!webhook || webhook === "BURAYA_WEBHOOK_URL_YAPISTIR") {
        durumMesajiGoster(
            "error",
            `<i class="fa-solid fa-triangle-exclamation"></i> Webhook ayarlanmamış! <code>Ayarlar/config.ts</code> içine Webhook URL'ni ekleyip <code>npx tsc</code> çalıştır.`
        );
        return;
    }

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>Onaylanıyor...</span>`;

    const simdi = new Date();
    const tarihStr = simdi.toLocaleString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });

    const payload = {
        username: `${NERA_CONFIG.sunucuAdi} Aktiflik Onay`,
        embeds: [
            {
                title: "✅ Aktiflik Doğrulandı",
                color: 11032055,
                fields: [
                    { name: "Discord Kullanıcısı", value: `**${nick}**`, inline: true },
                    { name: "Bölge / Kategori", value: bolge, inline: true },
                    { name: "Durum", value: "Aktifim 🟢", inline: true },
                    { name: "Onay Zamanı", value: tarihStr, inline: false }
                ],
                footer: { text: `${NERA_CONFIG.sunucuAdi} Community Hub` },
                timestamp: simdi.toISOString()
            }
        ]
    };

    try {
        const res = await fetch(webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            throw new Error(`Discord Webhook hatası (HTTP ${res.status})`);
        }

        const nowMs = Date.now();
        localStorage.setItem(STORAGE_COOLDOWN_KEY, String(nowMs));
        kayitEkle({ nick, bolge, timestamp: nowMs });
        onayKayitlariniCiz();

        nickInput.value = "";
        durumMesajiGoster(
            "success",
            `<i class="fa-solid fa-circle-check"></i> Teşekkürler <strong>${escapeHtml(nick)}</strong>, aktifliğin Discord'a iletildi!`
        );
    } catch (err) {
        const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
        if (msg.toLowerCase().includes("failed to fetch")) {
            durumMesajiGoster(
                "error",
                `<i class="fa-solid fa-wifi"></i> Discord'a ulaşılamadı. İnternetini veya VPN/DNS ayarını kontrol et.`
            );
        } else {
            durumMesajiGoster("error", `<i class="fa-solid fa-circle-xmark"></i> Hata: ${escapeHtml(msg)}`);
        }
    } finally {
        aktifimButonGuncelle();
    }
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

function sosyalMedyaKur(davetKodu: string): void {
    const container = getEl<HTMLDivElement>("socialLinks");
    if (!container) return;

    container.innerHTML = "";
    const inviteUrl = davetKodu ? `https://discord.gg/${davetKodu}` : "";

    const liste = [
        { url: inviteUrl, cls: "discord", icon: '<i class="fa-brands fa-discord"></i>', title: "Discord" },
        { url: NERA_CONFIG.sosyalMedya.youtube, cls: "youtube", icon: '<i class="fa-brands fa-youtube"></i>', title: "YouTube" },
        { url: NERA_CONFIG.sosyalMedya.kick, cls: "kick", icon: "K", title: "Kick" },
        { url: NERA_CONFIG.sosyalMedya.instagram, cls: "insta", icon: '<i class="fa-brands fa-instagram"></i>', title: "Instagram" },
        { url: NERA_CONFIG.sosyalMedya.tiktok, cls: "tiktok", icon: '<i class="fa-brands fa-tiktok"></i>', title: "TikTok" },
        { url: NERA_CONFIG.sosyalMedya.website, cls: "web", icon: '<i class="fa-solid fa-globe"></i>', title: "Web" }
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
    setText("shown-members-count", `${liste.length} Aktif`);
    if (!container) return;

    if (liste.length === 0) {
        container.innerHTML = `<div class="empty-state">Eşleşen veya görüntülenebilen aktif üye yok.</div>`;
        return;
    }

    container.innerHTML = liste
        .slice(0, 30)
        .map((m) => {
            const avatar = m.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png";
            const oyun = m.game?.name
                ? `<i class="fa-solid fa-gamepad"></i> ${escapeHtml(m.game.name)}`
                : durumMetni(m.status);

            return `
            <div class="member-row">
                <div class="m-avatar-wrap">
                    <img src="${escapeHtml(avatar)}" alt="${escapeHtml(m.username)}" loading="lazy">
                    <span class="m-status ${m.status}"></span>
                </div>
                <div class="m-info">
                    <div class="m-name">${escapeHtml(m.username)}</div>
                    <div class="m-game">${oyun}</div>
                </div>
            </div>`;
        })
        .join("");
}

function sesKanallariniListele(kanallar: DiscordWidgetChannel[], uyeler: DiscordWidgetMember[]): void {
    const container = getEl<HTMLDivElement>("voiceList");
    if (!container) return;

    const aktifSes = kanallar
        .map((ch) => ({
            kanal: ch,
            kisiler: uyeler.filter((m) => m.channel_id === ch.id)
        }))
        .sort((a, b) => a.kanal.position - b.kanal.position);

    if (aktifSes.length === 0) {
        container.innerHTML = `<div class="empty-state">Widget'ta ses kanalı bulunamadı.</div>`;
        return;
    }

    container.innerHTML = aktifSes
        .map(({ kanal, kisiler }) => {
            const chipler =
                kisiler.length > 0
                    ? `<div class="v-members">` +
                      kisiler
                          .map(
                              (k) => `
                        <div class="v-chip">
                            <img src="${escapeHtml(k.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png")}" alt="${escapeHtml(k.username)}">
                            <span>${escapeHtml(k.username)}</span>
                        </div>`
                          )
                          .join("") +
                      `</div>`
                    : "";

            return `
            <div class="voice-card-row">
                <div class="voice-head">
                    <span><i class="fa-solid fa-volume-high"></i> ${escapeHtml(kanal.name)}</span>
                    <span class="v-count">${kisiler.length} kişi</span>
                </div>
                ${chipler}
            </div>`;
        })
        .join("");
}

function barGuncelle(barId: string, valId: string, sayi: number, toplam: number): void {
    setText(valId, String(sayi));
    const bar = getEl<HTMLDivElement>(barId);
    if (bar) {
        const yuzde = toplam > 0 ? Math.min(100, Math.round((sayi / toplam) * 100)) : 0;
        bar.style.width = `${yuzde}%`;
    }
}

async function discordVerileriniCek(): Promise<void> {
    const davetKodu = temizDavetKoduAl(NERA_CONFIG.davetKodu);
    const sunucuID = temizSunucuIDAl(NERA_CONFIG.sunucuID);

    sosyalMedyaKur(davetKodu);

    const joinBtn = getEl<HTMLAnchorElement>("heroJoinBtn");
    if (joinBtn) {
        joinBtn.href = davetKodu ? `https://discord.gg/${davetKodu}` : "#aktiflik";
    }

    if (!davetKodu && !sunucuID) {
        setText("statusText", "Hazır");
        setText("totalMembersText", "-");
        setText("onlineMembersText", "-");
        const membersList = getEl<HTMLDivElement>("membersList");
        if (membersList) {
            membersList.innerHTML = `<div class="empty-state">Canlı Discord üyeleri için <code>Ayarlar/config.ts</code> içine <code>davetKodu</code> ve <code>sunucuID</code> girin.</div>`;
        }
        return;
    }

    let davetBasarili = false;
    const apiHatalari: string[] = [];

    if (davetKodu) {
        try {
            const res = await fetch(
                `https://discord.com/api/v10/invites/${encodeURIComponent(davetKodu)}?with_counts=true`
            );
            if (!res.ok) throw new Error(`Davet kodu geçersiz veya süresi dolmuş (HTTP ${res.status})`);

            const data = (await res.json()) as DiscordInviteResponse;
            const g = data.guild;
            davetBasarili = true;

            document.title = `${g.name} | Community Hub`;
            setText("navBrandName", g.name);
            setText("heroTitle", g.name);
            setText("aboutTitle", `${g.name} Hakkında`);

            const aciklama = g.description || NERA_CONFIG.hakkindaMetni;
            setText("aboutDesc", aciklama);

            setText("totalMembersText", (data.approximate_member_count ?? 0).toLocaleString("tr-TR"));
            setText("onlineMembersText", (data.approximate_presence_count ?? 0).toLocaleString("tr-TR"));
            setText("statusText", "Aktif");

            if (g.icon) {
                const ext = g.icon.startsWith("a_") ? "gif" : "png";
                const iconUrl = `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${ext}?size=256`;
                const navIcon = getEl<HTMLImageElement>("navServerIcon");
                if (navIcon) {
                    navIcon.src = iconUrl;
                    navIcon.classList.remove("hidden");
                    getEl<HTMLElement>("navDefaultSvg")?.classList.add("hidden");
                }
            }

            const bannerImg = g.banner || g.splash;
            const heroBg = getEl<HTMLElement>("heroSection");
            if (bannerImg && heroBg) {
                const folder = g.banner ? "banners" : "splashes";
                const ext = bannerImg.startsWith("a_") ? "gif" : "png";
                const bannerUrl = `https://cdn.discordapp.com/${folder}/${g.id}/${bannerImg}.${ext}?size=1024`;
                heroBg.style.backgroundImage = `linear-gradient(90deg, rgba(6,4,14,0.92), rgba(6,4,14,0.72)), url('${bannerUrl}')`;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
            if (msg.toLowerCase().includes("failed to fetch")) {
                apiHatalari.push("Tarayıcın discord.com'a erişemiyor (Türkiye erişim engeli için VPN/DNS açık olmalı).");
            } else {
                apiHatalari.push(`Davet API: ${escapeHtml(msg)}`);
            }
        }
    }

    if (sunucuID) {
        try {
            const wRes = await fetch(`https://discord.com/api/guilds/${encodeURIComponent(sunucuID)}/widget.json`);
            if (!wRes.ok) throw new Error(`Widget kapalı veya ID hatalı (HTTP ${wRes.status})`);

            const wData = (await wRes.json()) as DiscordWidgetResponse;
            tumAktifUyeler = wData.members ?? [];

            if (!davetBasarili) {
                document.title = `${wData.name} | Community Hub`;
                setText("navBrandName", wData.name);
                setText("heroTitle", wData.name);
                setText("aboutTitle", `${wData.name} Hakkında`);
                setText("onlineMembersText", (wData.presence_count ?? tumAktifUyeler.length).toLocaleString("tr-TR"));
                setText("statusText", "Aktif");
                if (wData.instant_invite && joinBtn) {
                    joinBtn.href = wData.instant_invite;
                }
            }

            let cOnline = 0;
            let cIdle = 0;
            let cDnd = 0;
            let cGame = 0;
            let cVoice = 0;

            for (const m of tumAktifUyeler) {
                if (m.status === "online") cOnline++;
                else if (m.status === "idle") cIdle++;
                else if (m.status === "dnd") cDnd++;
                if (m.game) cGame++;
                if (m.channel_id) cVoice++;
            }

            const refToplam = Math.max(tumAktifUyeler.length, 1);
            barGuncelle("bar-online", "val-online", cOnline, refToplam);
            barGuncelle("bar-idle", "val-idle", cIdle, refToplam);
            barGuncelle("bar-dnd", "val-dnd", cDnd, refToplam);
            barGuncelle("bar-game", "val-game", cGame, refToplam);
            barGuncelle("bar-voice", "val-voice", cVoice, refToplam);

            uyeleriListele(tumAktifUyeler);
            sesKanallariniListele(wData.channels ?? [], tumAktifUyeler);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Widget hatası";
            const membersList = getEl<HTMLDivElement>("membersList");
            const voiceList = getEl<HTMLDivElement>("voiceList");

            if (msg.toLowerCase().includes("failed to fetch")) {
                apiHatalari.push("Widget API'sine ulaşılamadı (Tarayıcıda Discord erişimi yok).");
                if (membersList) membersList.innerHTML = `<div class="empty-state">Tarayıcıda discord.com erişimi yok (VPN/DNS gerekli).</div>`;
                if (voiceList) voiceList.innerHTML = `<div class="empty-state">Discord erişimi engelli.</div>`;
            } else {
                apiHatalari.push(`Widget: ${escapeHtml(msg)}`);
                if (membersList) membersList.innerHTML = `<div class="empty-state">Discord Sunucu Ayarları &gt; Widget'ı etkinleştirin.</div>`;
                if (voiceList) voiceList.innerHTML = `<div class="empty-state">Widget kapalı.</div>`;
            }
        }
    } else {
        const membersList = getEl<HTMLDivElement>("membersList");
        const voiceList = getEl<HTMLDivElement>("voiceList");
        if (membersList) membersList.innerHTML = `<div class="empty-state">Widget verisi için <code>sunucuID</code> girin.</div>`;
        if (voiceList) voiceList.innerHTML = `<div class="empty-state">Ses kanalları için <code>sunucuID</code> girin.</div>`;
    }

    if (apiHatalari.length > 0 && !davetBasarili) {
        setText("statusText", "Bağlantı Yok");
        durumMesajiGoster("error", apiHatalari.join("<br>"));
    }
}

function eventleriBagla(): void {
    document.querySelectorAll(".top-nav-link").forEach((link) => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".top-nav-link").forEach((l) => l.classList.remove("active"));
            link.classList.add("active");
        });
    });

    const navMenu = getEl<HTMLElement>("topNavMenu");
    getEl<HTMLButtonElement>("mobileNavToggle")?.addEventListener("click", () => {
        navMenu?.classList.toggle("open");
    });

    const searchInput = getEl<HTMLInputElement>("memberSearchInput");
    searchInput?.addEventListener("input", () => {
        const q = searchInput.value.toLowerCase().trim();
        const filtreli = tumAktifUyeler.filter(
            (m) =>
                m.username.toLowerCase().includes(q) ||
                (m.game && m.game.name.toLowerCase().includes(q))
        );
        uyeleriListele(filtreli);
    });

    const tabOnay = getEl<HTMLButtonElement>("tabOnayBtn");
    const tabSes = getEl<HTMLButtonElement>("tabSesBtn");
    const onayList = getEl<HTMLDivElement>("verifyHistoryList");
    const voiceList = getEl<HTMLDivElement>("voiceList");

    tabOnay?.addEventListener("click", () => {
        tabOnay.classList.add("active");
        tabSes?.classList.remove("active");
        onayList?.classList.remove("hidden");
        voiceList?.classList.add("hidden");
    });

    tabSes?.addEventListener("click", () => {
        tabSes.classList.add("active");
        tabOnay?.classList.remove("active");
        voiceList?.classList.remove("hidden");
        onayList?.classList.add("hidden");
    });

    getEl<HTMLButtonElement>("refreshAllBtn")?.addEventListener("click", () => {
        void discordVerileriniCek();
    });

    getEl<HTMLFormElement>("aktiflikForm")?.addEventListener("submit", (e) => {
        void aktiflikGonder(e);
    });
}

function baslat(): void {
    setText("navBrandName", NERA_CONFIG.sunucuAdi);
    setText("heroTitle", NERA_CONFIG.sunucuAdi);
    setText("heroSub", NERA_CONFIG.altBaslik);
    setText("heroSlogan", NERA_CONFIG.slogan);
    setText("aboutTitle", `${NERA_CONFIG.sunucuAdi} Hakkında`);
    setText("aboutDesc", NERA_CONFIG.hakkindaMetni);

    const ayStr = new Date().toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
    setText("currentDateBadge", ayStr.charAt(0).toUpperCase() + ayStr.slice(1));

    onayKayitlariniCiz();
    aktifimButonGuncelle();
    eventleriBagla();
    void discordVerileriniCek();

    setInterval(() => {
        aktifimButonGuncelle();
    }, 30000);

    setInterval(() => {
        void discordVerileriniCek();
    }, (NERA_CONFIG.yenilemeSuresiSn || 60) * 1000);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", baslat);
} else {
    baslat();
}