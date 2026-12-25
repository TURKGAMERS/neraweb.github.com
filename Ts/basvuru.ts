import { DISCORD_CONFIG } from "../Ayarlar/config.js";

function getInput(id: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
    return document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("basvuruForm") as HTMLFormElement | null;
    const durumEl = document.getElementById("formDurum") as HTMLDivElement | null;
    const submitBtn = document.getElementById("submitBtn") as HTMLButtonElement | null;

    if (!form || !durumEl || !submitBtn) return;

    form.addEventListener("submit", async (e: SubmitEvent) => {
        e.preventDefault();

        const webhookUrl = DISCORD_CONFIG.basvuruWebhookURL.trim();
        if (!webhookUrl) {
            durumEl.className = "form-status error";
            durumEl.innerText = "Sistem yöneticisi henüz Discord Webhook URL'sini config.ts dosyasına eklememiş.";
            return;
        }

        const discordAd = getInput("discordAd")?.value.trim() ?? "";
        const yas = getInput("yas")?.value.trim() ?? "";
        const pozisyon = getInput("pozisyon")?.value ?? "";
        const aktiflik = getInput("aktiflik")?.value.trim() ?? "";
        const neden = getInput("neden")?.value.trim() ?? "";

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gönderiliyor...';
        durumEl.className = "form-status";
        durumEl.innerText = "";

        const payload = {
            username: "Yetkili Başvuru Sistemi",
            embeds: [
                {
                    title: "Yeni Yetkili Başvurusu",
                    color: 11032055, // Mor (#a855f7)
                    fields: [
                        { name: "Discord Kullanıcı Adı", value: discordAd, inline: true },
                        { name: "Yaş", value: yas, inline: true },
                        { name: "Başvurulan Rol", value: pozisyon, inline: true },
                        { name: "Günlük Aktiflik", value: aktiflik, inline: false },
                        { name: "Açıklama & Tecrübe", value: neden, inline: false }
                    ],
                    timestamp: new Date().toISOString()
                }
            ]
        };

        try {
            const res = await fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                throw new Error("Discord Webhook isteği reddedildi.");
            }

            durumEl.className = "form-status success";
            durumEl.innerText = "Başvurun başarıyla Discord yönetici kanalına iletildi!";
            form.reset();
        } catch (err) {
            durumEl.className = "form-status error";
            durumEl.innerText = err instanceof Error ? err.message : "Gönderim sırasında hata oluştu.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Başvuruyu Gönder';
        }
    });
});