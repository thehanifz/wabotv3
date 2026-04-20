const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { WhatsAppAccount, Message } = require('../../models');
const logger = require('../../config/logger');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');
const { sendWebhook } = require('../webhook.service');
const { emitToUser } = require('../socket.service');

const messageQueue = [];
let isProcessingQueue = false;

const processSingleMessage = async (messageData, accountId, emitSocketEvent) => {
    try {
        // logger.info(`[processSingleMessage] START: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}, accountId=${accountId}`);

        // ================== PERBAIKAN UTAMA ==================
        // Cari pesan berdasarkan messageId DAN sessionId
        // Setiap session punya record sendiri di database
        // logger.info(`[processSingleMessage] Mencari di database: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}`);

        const [dbMessage, created] = await Message.findOrCreate({
            where: {
                messageId: messageData.messageId,
                sessionId: messageData.sessionId  // ← PENTING: setiap session punya record sendiri
            },
            defaults: messageData
        });

        // logger.info(`[processSingleMessage] findOrCreate result: created=${created}, dbMessage.id=${dbMessage?.id}`);

        // Ambil userId dari akun terkait untuk mengirim ke pengguna yang benar
        const account = await WhatsAppAccount.findByPk(accountId);
        // logger.info(`[processSingleMessage] Account found: ${account ? 'YES' : 'NO'}, userId=${account?.userId}, name=${account?.name}`);

        // Logging untuk debug
        // logger.info(`[DEBUG] processSingleMessage: accountId=${accountId}, sessionId=${messageData.sessionId}, account.userId=${account?.userId}, account.name=${account?.name}, messageId=${messageData.messageId}, created=${created}`);

        if (!account) {
            logger.warn(`[SOCKET] Account ${accountId} tidak ditemukan, kirim ke semua pengguna`);
            emitSocketEvent('new-message', dbMessage.toJSON());
            return;
        }

        // Selalu kirim socket event ke userId pemilik akun, terlepas dari apakah pesan baru atau sudah ada
        // logger.info(`[SOCKET] Mengirim new-message ke userId=${account.userId} untuk accountId=${accountId}, messageId=${dbMessage.messageId}, created=${created}`);
        // logger.info(`[SOCKET] Data yang dikirim:`, { accountId: dbMessage.accountId, from: dbMessage.from, type: dbMessage.type });
        emitToUser(account.userId, 'new-message', dbMessage.toJSON());

        // ================== PERBAIKAN WEBHOOK ==================
        // Kirim webhook jika pesan baru ATAU webhook belum dikirim untuk session ini
        // Ini memastikan setiap session mengirim webhook sendiri
        if (created || !dbMessage.webhookSent) {
            logger.info(`Mengirim webhook untuk pesan: ID=${dbMessage.messageId}, SessionId=${dbMessage.sessionId}, Dari=${dbMessage.from}, Jenis=${dbMessage.type}`);
            await sendWebhook('message.incoming', dbMessage.toJSON());

            // Tandai webhook sudah dikirim untuk session ini
            // logger.info(`[processSingleMessage] Updating webhookSent=true untuk messageId=${messageData.messageId}, sessionId=${messageData.sessionId}`);
            try {
                await dbMessage.update({ webhookSent: true });
                logger.info(`✅ Webhook berhasil dikirim untuk session ${messageData.sessionId}`);
            } catch (updateError) {
                logger.error(`[processSingleMessage] GAGAL update webhookSent: ${updateError.message}`, updateError);
                // Jangan throw error, lanjutkan karena webhook sudah dikirim
            }
        } else {
            // logger.debug(`Pesan ${messageData.messageId} untuk session ${messageData.sessionId} sudah mengirim webhook, dilewati.`);
        }

        // logger.info(`[processSingleMessage] END: SUCCESS`);
    } catch (error) {
        logger.error(`[processSingleMessage] ERROR: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}, error=${error.message}`);
        // logger.error(`Stack trace: ${error.stack}`);
        logger.error(`Gagal memproses item antrian untuk pesan ${messageData.messageId}:`, error);
        throw error; // Re-throw untuk handle di parent function
    }
};

const processMessageQueue = async (emitSocketEvent, accountId) => {
    if (isProcessingQueue) return;
    isProcessingQueue = true;

    try {
        // ================== PERBAIKAN ANTRIAN ==================
        // Sort antrian berdasarkan sessionId + timestamp
        // Ini memastikan setiap session punya antrian sendiri dan diproses berurutan
        messageQueue.sort((a, b) => {
            if (a.messageData.sessionId !== b.messageData.sessionId) {
                return a.messageData.sessionId.localeCompare(b.messageData.sessionId);
            }
            // Jika sessionId sama, urutkan berdasarkan timestamp
            return a.timestamp - b.timestamp;
        });
        // ======================================================

        // logger.info(`[QUEUE] Memproses ${messageQueue.length} pesan dalam antrian`);

        while (messageQueue.length > 0) {
            const { messageData, accountId: itemAccountId } = messageQueue.shift();
            // logger.info(`[QUEUE] Memproses pesan: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}, accountId=${itemAccountId}`);

            try {
                // Gunakan accountId dari queue item, bukan dari parameter
                await processSingleMessage(messageData, itemAccountId, emitSocketEvent);
                // logger.info(`[QUEUE] ✅ Berhasil memproses pesan: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}`);
            } catch (error) {
                // Tangkap error per pesan agar queue tidak berhenti
                logger.error(`[QUEUE] ❌ Gagal memproses pesan: messageId=${messageData.messageId}, sessionId=${messageData.sessionId}`, error);
                // Lanjutkan ke pesan berikutnya, jangan stop queue
            }
        }
    } catch (error) {
        logger.error('Error saat memproses queue:', error);
    } finally {
        isProcessingQueue = false;
        // Proses sisa pesan jika ada yang masuk saat processing
        if (messageQueue.length > 0) {
            processMessageQueue(emitSocketEvent, accountId);
        }
    }
};

/**
 * Hapus file-file sementara secara berkala
 */
const cleanupTempFiles = () => {
    const tempDir = path.join(__dirname, '..', '..', 'public', 'temp');
    if (!fs.existsSync(tempDir)) return;

    fs.readdir(tempDir, (err, files) => {
        if (err) {
            logger.error('Gagal membaca direktori temp:', err);
            return;
        }

        files.forEach(file => {
            const filePath = path.join(tempDir, file);
            // Hapus file yang lebih lama dari 5 menit
            const stats = fs.statSync(filePath);
            const now = new Date();
            const fileTime = new Date(stats.mtime);
            const diffMs = now - fileTime;
            const diffMins = Math.floor(diffMs / 60000);
            
            if (diffMins > 5) {
                fs.unlinkSync(filePath);
            }
        });
    });
};

// Panggil fungsi pembersihan saat modul dimuat
cleanupTempFiles();

// Atur pembersihan otomatis setiap 6 jam
setInterval(cleanupTempFiles, 21600000); // 6 jam = 21600000 ms

// Fungsi bantu untuk mengambil media dari berbagai struktur pesan kompleks
const getMediaFromMessage = (message, messageType) => {
    if (!message || !messageType) return null;
    
    // Ambil objek dari tipe pesan
    let media = message[messageType];
    
    // Jika tipe pesan adalah WithCaptionMessage, cek struktur bersarang
    if (messageType.includes('WithCaptionMessage')) {
        if (media?.message) {
            // Cek apakah ada media langsung di dalam nested message
            const nestedType = messageType.replace('WithCaptionMessage', 'Message');
            if (media.message[nestedType]) {
                return media.message[nestedType];
            }
            
            // Jika tidak, cek semua kunci dalam nested message untuk menemukan media
            for (const key in media.message) {
                if (media.message[key] && 
                    (media.message[key].url || media.message[key].mediaKey || media.message[key].mimetype || 
                     media.message[key].fileSha256 || media.message[key].fileEncSha256)) {
                    return media.message[key];
                }
            }
        }
    }
    
    // Jika media ditemukan dan memiliki properti media, kembalikan
    if (media && (media.url || media.mediaKey || media.mimetype || media.fileSha256 || media.fileEncSha256)) {
        return media;
    }
    
    // Jika bukan WithCaptionMessage tetapi tetap tidak ditemukan, kembalikan nilai aslinya
    return media;
};

// ================== FUNGSI BARU YANG LEBIH PINTAR ==================
/**
 * Secara cerdas mendeteksi tipe konten utama dari sebuah pesan.
 * Memprioritaskan tipe media yang dikenal, lalu teks, sebelum fallback.
 * @param {object} message - Objek msg.message dari Baileys.
 * @returns {string|null} Tipe pesan utama atau null jika tidak valid.
 */
const getMessageType = (message) => {
    if (!message) return null;

    // Fungsi bantu untuk mengecek apakah objek media valid
    const isValidMediaObject = (obj) => {
        return obj && (obj.url || obj.mediaKey || obj.mimetype || obj.fileSha256 || obj.fileEncSha256);
    };

    // Periksa tipe media yang didukung secara spesifik
    const mediaTypes = [
        'imageMessage', 'videoMessage', 'documentMessage', 'audioMessage',
        'documentWithCaptionMessage', 'imageWithCaptionMessage', 'videoWithCaptionMessage'
    ];
    
    // Urutkan berdasarkan prioritas dan cek yang paling relevan lebih dulu
    for (const type of mediaTypes) {
        if (message[type]) {
            // Pastikan bahwa objek media benar-benar ada dan bukan hanya property kosong
            if (isValidMediaObject(message[type])) {
                return type;
            }
            
            // For compound types like documentWithCaptionMessage, check nested structure
            if (type.includes('WithCaptionMessage') && message[type]?.message) {
                const nestedType = type.replace('WithCaptionMessage', 'Message');
                if (message[type].message[nestedType]) {
                    if (isValidMediaObject(message[type].message[nestedType])) {
                        return type;
                    }
                }
                
                // Coba cek semua kunci dalam nested message untuk menemukan media
                for (const key in message[type].message) {
                    if (mediaTypes.includes(key) && isValidMediaObject(message[type].message[key])) {
                        return type;
                    }
                }
            }
        }
    }
    
    // Jika tidak ada media yang ditemukan, cek tipe teks
    if (message.extendedTextMessage) return 'extendedTextMessage';
    if (message.conversation) return 'conversation';

    // Jika tidak ditemukan tipe media atau teks yang jelas, cari tipe media di dalam struktur yang kompleks
    // Ini untuk menangani kasus di mana media disembunyikan di dalam struktur seperti senderKeyDistributionMessage
    for (const key in message) {
        if (typeof message[key] === 'object' && message[key] !== null) {
            // Rekursi ke dalam struktur untuk mencari media
            const nestedMediaType = getMessageType(message[key]);
            if (mediaTypes.includes(nestedMediaType)) {
                return nestedMediaType;
            }
        }
    }

    // Sebagai fallback, ambil kunci pertama jika ada (misal: messageContextInfo, dll)
    // Tapi hanya jika bukan hanya info konteks tanpa konten sebenarnya
    const keys = Object.keys(message);
    for (const key of keys) {
        if (!['messageContextInfo', 'mentionedJid', 'stanzaId', 'participant', 'senderKeyDistributionMessage'].includes(key)) {
            return key;
        }
    }
    return keys.length > 0 ? keys[0] : null;
};
// ===================================================================


/**
 * Fungsi untuk menangani pesan yang masuk (termasuk dari grup)
 * 
 * Catatan untuk debugging:
 * - Jika perlu melihat detail proses pesan dari grup,
 *   uncomment logging yang telah dikomentari di dalam fungsi ini
 * - Ini akan menampilkan informasi tambahan di log tentang penerimaan dan pengiriman webhook pesan grup
 */
const handleMessageUpsert = async (m, sock, accountId, emitSocketEvent) => {
    try {
        const msg = m.messages[0];

        if (!msg || !msg.key || !msg.key.remoteJid) {
            // logger.debug(`[DEBUG] Pesan ditolak: key atau remoteJid kosong, accountId=${accountId}`);
            return;
        }
        if (msg.key.remoteJid === 'status@broadcast') {
            // logger.debug(`[DEBUG] Pesan ditolak: status broadcast, accountId=${accountId}`);
            return;
        }
        if (!msg.message) {
            // logger.debug(`[DEBUG] Pesan ditolak: message kosong, accountId=${accountId}`);
            return;
        }

        // Cek apakah ini pesan dari grup atau pribadi
        const isGroupMessage = msg.key.remoteJid.includes('@g.us');
        const sender = isGroupMessage ? msg.key.participant : msg.key.remoteJid;
        const isFromSelf = msg.key.fromMe;

        // Logging untuk debug
        // logger.info(`[DEBUG] Pesan masuk: ID=${msg.key.id}, remoteJid=${msg.key.remoteJid}, fromMe=${msg.key.fromMe}, participant=${msg.key.participant || 'N/A'}, type=${m.type}, isGroup=${isGroupMessage}, accountId=${accountId}`);
        // logger.info(`[DEBUG] isFromSelf=${isFromSelf}, m.type=${m.type}`);

        // Untuk grup: terima semua pesan kecuali dari diri sendiri
        // Untuk pribadi: terima hanya jika bukan dari diri sendiri
        if (isFromSelf) {
            // logger.warn(`[DEBUG] ❌ Pesan DITOLAK: fromMe=true (pesan dari bot sendiri), accountId=${accountId}, participant=${msg.key.participant}`);
            return;
        }

        if (m.type !== 'notify' && m.type !== 'append') {
            // logger.warn(`[DEBUG] ❌ Pesan DITOLAK: type=${m.type} bukan notify/append, accountId=${accountId}`);
            return;
        }

        // logger.info(`[DEBUG] ✅ Pesan DITERIMA untuk diproses, accountId=${accountId}`);

        // Gunakan fungsi baru yang lebih pintar
        const messageType = getMessageType(msg.message);
        if (!messageType) {
            logger.warn(`Pesan ${msg.key.id} tidak memiliki tipe konten yang bisa diproses, diabaikan.`);
            return;
        }

        const account = await WhatsAppAccount.findByPk(accountId);
        if (!account) {
            logger.warn(`Akun dengan ID ${accountId} tidak ditemukan saat memproses pesan masuk.`);
            return;
        }

        let content = msg.message.conversation || msg.message.extendedTextMessage?.text || null;
        let mediaUrl = null;
        let mediaOriginalName = null;

        // Check if this is a media message type (including compound types like documentWithCaptionMessage)
        const mediaMessageTypes = [
            'imageMessage', 'videoMessage', 'documentMessage', 'audioMessage',
            'documentWithCaptionMessage', 'imageWithCaptionMessage', 'videoWithCaptionMessage'
        ];

        if (mediaMessageTypes.includes(messageType)) {
            // Determine the actual media object based on the message type
            let media = getMediaFromMessage(msg.message, messageType);

            if (!media) {
                logger.warn(`Pesan ${msg.key.id} terdeteksi sebagai media (${messageType}) tapi objek medianya kosong, diabaikan.`);
                return;
            }

            content = media.caption || content || (msg.message[messageType]?.message?.extendedTextMessage?.text) || null;
            mediaOriginalName = media.fileName || (media.originalFilename) || 'file';

            try {
                const buffer = await downloadMediaMessage(msg, 'buffer', {});
                const tempDir = path.join(__dirname, '..', '..', 'public', 'temp');
                if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

                let extension = 'bin';
                if (media.mimetype && typeof media.mimetype === 'string') {
                    extension = mime.extension(media.mimetype) || 'bin';
                }
                // Check file extension from filename if MIME type detection failed
                else if (media.fileName) {
                    // Handle common file extensions based on filename
                    const lowerFileName = media.fileName.toLowerCase();
                    if (lowerFileName.endsWith('.xlsx')) extension = 'xlsx';
                    else if (lowerFileName.endsWith('.xls')) extension = 'xls';
                    else if (lowerFileName.endsWith('.docx')) extension = 'docx';
                    else if (lowerFileName.endsWith('.doc')) extension = 'doc';
                    else if (lowerFileName.endsWith('.pdf')) extension = 'pdf';
                    else if (lowerFileName.endsWith('.jpg') || lowerFileName.endsWith('.jpeg')) extension = 'jpg';
                    else if (lowerFileName.endsWith('.png')) extension = 'png';
                    else if (lowerFileName.endsWith('.gif')) extension = 'gif';
                    else if (lowerFileName.endsWith('.mp4')) extension = 'mp4';
                    else if (lowerFileName.endsWith('.avi')) extension = 'avi';
                    else if (lowerFileName.endsWith('.mov')) extension = 'mov';
                    else if (lowerFileName.endsWith('.mp3')) extension = 'mp3';
                    else if (lowerFileName.endsWith('.wav')) extension = 'wav';
                    else if (lowerFileName.endsWith('.json')) extension = 'json';
                    else if (lowerFileName.endsWith('.txt')) extension = 'txt';
                    else if (lowerFileName.endsWith('.csv')) extension = 'csv';
                }
                else if (media.originalFilename) {
                    // Handle common file extensions based on original filename
                    const lowerOriginalFilename = media.originalFilename.toLowerCase();
                    if (lowerOriginalFilename.endsWith('.xlsx')) extension = 'xlsx';
                    else if (lowerOriginalFilename.endsWith('.xls')) extension = 'xls';
                    else if (lowerOriginalFilename.endsWith('.docx')) extension = 'docx';
                    else if (lowerOriginalFilename.endsWith('.doc')) extension = 'doc';
                    else if (lowerOriginalFilename.endsWith('.pdf')) extension = 'pdf';
                    else if (lowerOriginalFilename.endsWith('.jpg') || lowerOriginalFilename.endsWith('.jpeg')) extension = 'jpg';
                    else if (lowerOriginalFilename.endsWith('.png')) extension = 'png';
                    else if (lowerOriginalFilename.endsWith('.gif')) extension = 'gif';
                    else if (lowerOriginalFilename.endsWith('.mp4')) extension = 'mp4';
                    else if (lowerOriginalFilename.endsWith('.avi')) extension = 'avi';
                    else if (lowerOriginalFilename.endsWith('.mov')) extension = 'mov';
                    else if (lowerOriginalFilename.endsWith('.mp3')) extension = 'mp3';
                    else if (lowerOriginalFilename.endsWith('.wav')) extension = 'wav';
                    else if (lowerOriginalFilename.endsWith('.json')) extension = 'json';
                    else if (lowerOriginalFilename.endsWith('.txt')) extension = 'txt';
                    else if (lowerOriginalFilename.endsWith('.csv')) extension = 'csv';
                }

                const fileName = `${Date.now()}-${msg.key.id.substring(0, 10)}.${extension}`;
                const tempFilePath = path.join(tempDir, fileName);

                fs.writeFileSync(tempFilePath, buffer);
                mediaUrl = `${process.env.BASE_URL}/temp/${fileName}`;

                // Hapus file setelah 6 jam
                setTimeout(() => {
                    if (fs.existsSync(tempFilePath)) {
                        try {
                            fs.unlinkSync(tempFilePath);
                            logger.info(`File sementara dihapus: ${tempFilePath}`);
                        } catch (unlinkError) {
                            logger.error(`Gagal menghapus file sementara ${tempFilePath}:`, unlinkError);
                        }
                    }
                }, 21600000); // 6 jam = 21600000 ms

            } catch (error) {
                logger.error(`Gagal mengunduh media untuk pesan ${msg.key.id}:`, error);
            }
        }

        const messageData = {
            messageId: msg.key.id,
            direction: 'incoming',
            from: msg.key.remoteJid,
            to: sock.user?.id.split(':')[0] + '@s.whatsapp.net',
            content: content,
            type: messageType,
            status: 'received',
            timestamp: new Date(msg.messageTimestamp * 1000),
            accountId: accountId,
            sessionId: account.sessionId, // Menambahkan sessionId ke data
            
            // ================== FIELD BARU ==================
            // Simpan groupId dan senderId untuk tracking pesan grup
            groupId: isGroupMessage ? msg.key.remoteJid : null,
            senderId: isGroupMessage ? msg.key.participant : msg.key.remoteJid,
            webhookSent: false, // Default false, akan diupdate setelah webhook dikirim
            // =================================================

            mediaUrl: mediaUrl,
            mediaOriginalName: mediaOriginalName,
        };

        // Logging untuk track pesan yang masuk
        // logger.info(`Memasukkan pesan ke antrian: ID=${messageData.messageId}, Dari=${messageData.from}, SessionId=${messageData.sessionId}, Grup=${isGroupMessage}, SenderId=${messageData.senderId}, accountId=${accountId}`);

        // Simpan ke queue dengan timestamp untuk sorting
        // ================== PERBAIKAN ANTRIAN ==================
        // Tambahkan timestamp untuk sorting yang lebih akurat
        messageQueue.push({
            messageData,
            accountId,
            timestamp: Date.now() // Timestamp saat pesan masuk ke queue
        });
        // ======================================================

        processMessageQueue(emitSocketEvent, accountId);
    } catch (error) {
        logger.error('Terjadi error tak terduga di handleMessageUpsert:', error);
    }
};

module.exports = { handleMessageUpsert };
