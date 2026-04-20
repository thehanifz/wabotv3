const pino = require('pino');
const path = require('path');
const fs = require('fs');

const isProduction = process.env.NODE_ENV === 'production';

// Tentukan target logging berdasarkan environment
let transport;
if (isProduction) {
    // Di produksi, gunakan pino-roll untuk rotasi log otomatis
    transport = pino.transport({
        targets: [
            {
                level: 'info',
                target: 'pino-roll',
                options: {
                    file: path.join(__dirname, '..', 'app.log'),
                    size: '100M', // Ukuran maksimum file log sebelum rotasi
                    maxFiles: 7   // Maksimal 7 file log yang disimpan (sekitar 1 minggu jika ukuran penuh)
                }
            },
            {
                level: 'error',
                target: 'pino-roll',
                options: {
                    file: path.join(__dirname, '..', 'error.log'),
                    size: '100M',
                    maxFiles: 7
                }
            }
        ]
    });
} else {
    // Di development, log ke console dengan format yang rapi
    transport = pino.transport({
        target: 'pino-pretty',
        options: {
            colorize: true,
            translateTime: 'SYS:dd-mm-yyyy HH:MM:ss',
            ignore: 'pid,hostname'
        }
    });
}

// Perbaikan: Set level log secara eksplisit. 'debug' untuk development, 'info' untuk produksi.
const logger = pino({
    level: isProduction ? 'info' : 'debug',
}, transport);

module.exports = logger;

