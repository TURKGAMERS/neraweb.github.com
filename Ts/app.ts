import { NERA_CONFIG } from "../Ayarlar/config.js";

const STORAGE_KEY = "nera_son_aktiflik_onay";
const STORAGE_NICK_KEY = "nera_son_onaylanan_nick";

function getEl<T extends HTMLElement>(id: string): T | null {
    return document.getElementById(id) as T | null;
}

function escapeHtml(str: string): string {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function kalanBeklemeDakika(): number {
    const kayit = localStorage.getItem(STORAGE_KEY);
    if (!kayit) return 0;

    const sonZaman = Number(kayit);
    if (Number.isNaN(sonZaman)) return 0;

    const gecenMs = Date.now() - sonZaman;
    const beklemeMs = (NERA_CONFIG.beklemeDakika || 60) * 60 * 1000;

    if (gecenMs < beklemeMs) {
        return Math.ceil((beklemeMs - gecenMs) / 60000);
    }
    return 0;
}

function durumGoster(tip: "success" | "error" | "info", mesajHtml: string): void {
    const box = getEl<HTMLDivElement>("statusBox");
    if (!box) return;

    box.className = `status-box ${tip}`;
    box.innerHTML = mesajHtml;
    box.classList.remove("hidden");
}

function butonVeKartDurumuGuncelle(): void {
    const btn = getEl<HTMLButtonElement>("aktifimBtn");
    const nickInput = getEl<HTMLInputElement>("discordNick");
    const receipt = getEl<HTMLDivElement>("receiptBox");
    const kalan = kalanBeklemeDakika();

    if (!btn) return;

    if (kalan > 0) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>Aktiflik Onaylandı (${kalan} dk)</span>`;
        if (nickInput) nickInput.disabled = true;

        const sonNick = localStorage.getItem(STORAGE_NICK_KEY);
        const sonZaman = Number(localStorage.getItem(STORAGE_KEY) || "0");
        if (receipt && sonNick && sonZaman > 0) {
            const saat = new Date(sonZaman).toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit"
            });
            receipt.innerHTML = `
                <div class="receipt-row">
                    <span><i class="fa-solid fa-user-check"></i> <strong>${escapeHtml(sonNick)}</strong></span>
                    <span class="receipt-time">${saat} • Doğrulandı</span>
                </div>
            `;
            receipt.classList.remove("hidden");
        }
    } else {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-bolt"></i><span>Aktifim</span>`;
        if (nickInput) nickInput.disabled = false;
        receipt?.classList.add("hidden");
    }
}

async function aktiflikGonder(e: SubmitEvent): Promise<void> {
    e.preventDefault();

    const nickInput = getEl<HTMLInputElement>("discordNick");
    const btn = getEl<HTMLButtonElement>("aktifimBtn");
    if (!nickInput || !btn) return;

    const nick = nickInput.value.trim();
    if (nick.length < 2) {
        durumGoster("error", `<i class="fa-solid fa-circle-exclamation"></i> Lütfen geçerli Discord kullanıcı adını yaz.`);
        return;
    }

    const kalan = kalanBeklemeDakika();
    if (kalan > 0) {
        durumGoster("info", `<i class="fa-solid fa-clock"></i> Zaten aktifliğini onayladın. ${kalan} dakika sonra tekrar basabilirsin.`);
        butonVeKartDurumuGuncelle();
        return;
    }

    const webhook = NERA_CONFIG.aktiflikWebhookURL.trim();
    if (!webhook || webhook === "BURAYA_WEBHOOK_URL_YAPISTIR") {
        durumGoster(
            "error",
            `<i class="fa-solid fa-triangle-exclamation"></i> Webhook ayarlanmamış! <code>Ayarlar/config.ts</code> içine Webhook URL'ni ekleyip <code>npx tsc</code> çalıştır.`
        );
        return;
    }

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>Doğrulanıyor...</span>`;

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
                    { name: "Durum", value: "Aktifim 🟢", inline: true },
                    { name: "Onay Zamanı", value: tarihStr, inline: false }
                ],
                footer: { text: `${NERA_CONFIG.sunucuAdi} Aktiflik Sistemi` },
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

        localStorage.setItem(STORAGE_KEY, String(Date.now()));
        localStorage.setItem(STORAGE_NICK_KEY, nick);
        nickInput.value = "";

        durumGoster(
            "success",
            `<i class="fa-solid fa-circle-check"></i> Harika <strong>${escapeHtml(nick)}</strong>, aktifliğin Discord'a iletildi!`
        );
    } catch (err) {
        const msg = err instanceof Error ? err.message : "Bilinmeyen hata";
        if (msg.toLowerCase().includes("failed to fetch")) {
            durumGoster(
                "error",
                `<i class="fa-solid fa-wifi"></i> Discord'a ulaşılamadı. İnternet bağlantını veya VPN/DNS ayarını kontrol edip tekrar dene.`
            );
        } else {
            durumGoster("error", `<i class="fa-solid fa-circle-xmark"></i> Gönderilemedi: ${escapeHtml(msg)}`);
        }
    } finally {
        butonVeKartDurumuGuncelle();
    }
}

function baslat(): void {
    const titleEl = getEl<HTMLElement>("serverTitle");
    const subEl = getEl<HTMLElement>("serverSub");
    const joinBtn = getEl<HTMLAnchorElement>("discordJoinLink");

    if (titleEl) titleEl.innerText = NERA_CONFIG.sunucuAdi;
    if (subEl) subEl.innerText = NERA_CONFIG.altBaslik;
    document.title = `${NERA_CONFIG.sunucuAdi} | Aktiflik Onay`;

    if (joinBtn) {
        if (NERA_CONFIG.davetLinki && !NERA_CONFIG.davetLinki.includes("DAVET_KODUN")) {
            joinBtn.href = NERA_CONFIG.davetLinki;
        } else {
            joinBtn.classList.add("hidden");
        }
    }

    butonVeKartDurumuGuncelle();

    setInterval(() => {
        butonVeKartDurumuGuncelle();
    }, 30000);

    const form = getEl<HTMLFormElement>("aktiflikForm");
    form?.addEventListener("submit", (e) => {
        void aktiflikGonder(e);
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", baslat);
} else {
    baslat();
}