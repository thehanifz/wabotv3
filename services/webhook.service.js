const axios = require('axios');
const { WhatsAppAccount } = require('../models');
const logger = require('../config/logger');

/**
 * Fungsi untuk mengirim webhook ke server tujuan dengan retry logic
 * Retry 3 kali dengan exponential backoff jika gagal
 */
const sendWebhookWithRetry = async (event, data, maxRetries = 3) => {
    const defaultUrl = process.env.N8N_WEBHOOK_URL;
    let targetUrl = defaultUrl;

    try {
        // Cek jika data memiliki accountId untuk menemukan URL webhook yang spesifik
        if (data && data.accountId) {
            const account = await WhatsAppAccount.findOne({ where: { id: data.accountId } });

            if (account && account.webhookUrl && account.webhookUrl.trim() !== '') {
                targetUrl = account.webhookUrl;
            }
        }

        if (!targetUrl) {
            if (!defaultUrl) {
                logger.warn(`Tidak ada URL webhook yang tersedia untuk event ${event}`);
                return;
            }
            targetUrl = defaultUrl;
        }

        // Buat salinan data untuk dimodifikasi sebelum dikirim
        const webhookData = { ...data };

        // Hapus accountId dari payload yang akan dikirim ke luar
        delete webhookData.accountId;

        const payload = {
            event,
            timestamp: new Date(),
            data: webhookData,
        };

        const isGroupMessage = data.from?.includes('@g.us');
        logger.info(`Mengirim webhook ke ${targetUrl} untuk event ${event}, messageId: ${data.messageId}, from: ${data.from}, type: ${data.type}, isGroup: ${isGroupMessage}`);

        // Retry loop dengan exponential backoff
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                await axios.post(targetUrl, payload, {
                    headers: { 'Content-Type': 'application/json' },
                    timeout: 10000 // Timeout 10 detik
                });

                logger.info(`Webhook berhasil dikirim untuk event ${event}, messageId: ${data.messageId}, from: ${data.from}`);
                return; // Success, keluar dari loop

            } catch (error) {
                if (attempt === maxRetries) {
                    // Sudah mencapai max retry, lempar error
                    logger.error(`Webhook GAGAL setelah ${maxRetries} percobaan untuk event ${event}, messageId: ${data.messageId}`, {
                        targetUrl,
                        errorMessage: error.message,
                        errorCode: error.code
                    });

                    if (error.response) {
                        logger.error(`Server webhook merespons dengan status ${error.response.status}:`, error.response.data);
                    } else if (error.request) {
                        logger.error(`Tidak ada respons dari webhook (${targetUrl}), kemungkinan timeout atau network error`);
                    }

                    throw error; // Re-throw untuk handle di caller
                }

                // Belum max retry, tunggu dengan exponential backoff
                const delay = 1000 * attempt; // 1s, 2s, 3s
                logger.warn(`Webhook gagal (percobaan ${attempt}/${maxRetries}), retry dalam ${delay/1000} detik...`, error.message);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

    } catch (error) {
        // Error sudah di-log di dalam loop, re-throw untuk handle di caller jika perlu
        throw error;
    }
};

/**
 * Fungsi wrapper untuk backward compatibility
 */
const sendWebhook = async (event, data) => {
    return sendWebhookWithRetry(event, data);
};

module.exports = { sendWebhook, sendWebhookWithRetry };
