require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const session = require('express-session');
const passport = require('passport');
const flash = require('connect-flash');
const helmet = require('helmet');
const csurf = require('csurf');
const cookieParser = require('cookie-parser');
const { Server } = require("socket.io");
const multer = require('multer');

const sequelize = require('./config/database');
const logger = require('./config/logger');
const SequelizeStore = require('connect-session-sequelize')(session.Store);

const { initSocket } = require('./services/socket.service');
const BaileysService = require('./services/baileys.service');
const { startQueueWorker } = require('./services/queue.service');
const apiLimiter = require('./middleware/rateLimiter.middleware');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Inisialisasi
initSocket(io);
require('./config/passport')(passport);

// Middleware untuk otentikasi socket
io.use((socket, next) => {
    const handshakeData = socket.handshake;
    // Kita akan menangani otentikasi socket di sini
    // Untuk sementara, kita biarkan semua koneksi masuk
    // dan otentikasi akan dilakukan di event handler
    next();
});

// Middleware
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(cookieParser());
app.use(helmet.contentSecurityPolicy({
    directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "connect-src": ["'self'", "ws:", "wss:"], // Tambahkan WebSocket support
    },
}));

// Sesi
const sessionStore = new SequelizeStore({ db: sequelize });
app.use(session({
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 24 * 60 * 60 * 1000 },
}));
sessionStore.sync();

app.use(passport.initialize());
app.use(passport.session());
app.use(flash());
app.set('view engine', 'ejs');

// Rute Non-CSRF (untuk API)
const apiRoutes = require('./routes/api.routes');
app.use('/api', apiLimiter, apiRoutes);

// CSRF Protection
const csrfProtection = csurf();
app.use(csrfProtection);

// Middleware Global Vars
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken();
    res.locals.success_msg = req.flash('success_msg');
    res.locals.error_msg = req.flash('error_msg');
    res.locals.error = req.flash('error');
    res.locals.adminContactInfo = process.env.ADMIN_CONTACT_INFO;
    next();
});

// Rute Aplikasi (dengan CSRF)
const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const userRoutes = require('./routes/user.routes');
const adminRoutes = require('./routes/admin.routes');
const { ensureAuthenticated, ensureTermsAccepted } = require('./middleware/auth.middleware');

app.use('/auth', authRoutes);

app.use('/dashboard', ensureAuthenticated, ensureTermsAccepted, dashboardRoutes);
app.use('/users', ensureAuthenticated, ensureTermsAccepted, userRoutes);
app.use('/admin', ensureAuthenticated, ensureTermsAccepted, adminRoutes);

// ================== PERUBAHAN ALUR UTAMA DI SINI ==================
// Halaman utama sekarang selalu dapat diakses.
// Kita teruskan data 'user' ke halaman agar tampilannya bisa menyesuaikan.
app.get('/', (req, res) => {
    res.render('landing-page', { user: req.user });
});
// ====================================================================

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: `File terlalu besar.` });
        }
        return res.status(400).json({ error: 'Terjadi masalah saat mengunggah file.' });
    }

    if (err.message && err.message.startsWith('Tipe file tidak diizinkan')) {
        return res.status(400).json({ error: 'Tipe file ini tidak didukung.' });
    }

    if (err) {
        logger.error('Terjadi error tak terduga di server:', err);
    }
    if (res.headersSent) {
        return next(err);
    }
    res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection di: ' + promise + ', reason: ' + reason);
});

process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception: ' + error);
    process.exit(1);
});

const cleanupOldFiles = () => {
    const fs = require('fs');
    const path = require('path');

    const cleanupDir = (dirPath, maxAgeHours = 24) => {
        try {
            const fullPath = path.join(__dirname, 'public', dirPath);
            if (!fs.existsSync(fullPath)) return;

            const files = fs.readdirSync(fullPath);

            files.forEach(file => {
                try {
                    const filePath = path.join(fullPath, file);
                    const stats = fs.statSync(filePath);

                    if (stats.isFile() && (Date.now() - stats.mtimeMs > maxAgeHours * 3600000)) {
                        fs.unlinkSync(filePath);
                        logger.info(`File lama dihapus: ${filePath}`);
                    }
                } catch (fileError) {
                    logger.error(`Error saat memproses file ${file}:`, fileError);
                }
            });
        } catch (dirError) {
            logger.error(`Error saat membersihkan direktori ${dirPath}:`, dirError);
        }
    };

    // Hapus file sementara dan unggahan lama
    cleanupDir('temp', 1);
    cleanupDir('uploads', 24);

    // Hapus file log lama (lebih dari 7 hari)
    cleanupLogs(7 * 24); // 7 hari dalam jam

    // Hapus pesan lama di database (lebih dari 7 hari)
    cleanupOldMessages(7); // 7 hari
};

const cleanupLogs = (maxAgeHours) => {
    const fs = require('fs');
    const path = require('path');

    try {
        // Hapus file log lama yang mungkin tersisa (dengan pola nama yang berbeda dari pino-roll)
        const logDir = __dirname;
        const files = fs.readdirSync(logDir);

        files.forEach(file => {
            if (file.endsWith('.log') && (file.startsWith('app') || file.startsWith('error'))) {
                const filePath = path.join(logDir, file);
                const stats = fs.statSync(filePath);

                // Jangan hapus file log utama yang sedang digunakan, hanya hapus file backup lama
                if (file !== 'app.log' && file !== 'error.log') {
                    if (stats.isFile() && (Date.now() - stats.mtimeMs > maxAgeHours * 3600000)) {
                        fs.unlinkSync(filePath);
                        logger.info(`File log backup lama dihapus: ${filePath}`);
                    }
                }
            }
        });
    } catch (logError) {
        logger.error('Error saat membersihkan file log:', logError);
    }
};

const cleanupOldMessages = async (maxAgeDays = 7) => {
    try {
        const { Message } = require('./models');
        const cutoffDate = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);

        const deletedCount = await Message.destroy({
            where: {
                timestamp: {
                    [require('sequelize').Op.lt]: cutoffDate
                }
            }
        });

        if (deletedCount > 0) {
            logger.info(`${deletedCount} pesan lama dihapus (lebih dari ${maxAgeDays} hari)`);
        }
    } catch (error) {
        logger.error('Error saat membersihkan pesan lama:', error);
    }
};

const { waitForDatabaseReady } = require('./services/db-health-check.service');

const PORT = process.env.PORT || 3000;

// Fungsi untuk memulai server setelah database siap
async function startServerWhenDatabaseReady() {
    // Tunggu hingga database siap
    const isDbReady = await waitForDatabaseReady();

    if (!isDbReady) {
        logger.error('Server tidak dapat dimulai karena database tidak siap. Keluar dari proses.');
        process.exit(1);
    }

    // Setelah database siap, sinkronkan dan mulai server
    sequelize.sync({ alter: true }).then(async () => {
        logger.info('Semua model berhasil disinkronkan dan database telah diperbarui.');

        cleanupOldFiles();

        server.listen(PORT, async () => {
            logger.info(`Server berjalan di ${process.env.BASE_URL || 'http://localhost:' + PORT}`);
            try {
                await BaileysService.init();
            } catch (initError) {
                logger.error('Gagal menginisialisasi layanan Baileys:', initError);
            }
            startQueueWorker();

            // Jalankan pembersihan log dan pesan lama setiap 24 jam (86400000 ms)
            setInterval(() => {
                cleanupLogs(7 * 24); // Hapus log yang lebih tua dari 7 hari
                cleanupOldMessages(7); // Hapus pesan yang lebih tua dari 7 hari
            }, 24 * 60 * 60 * 1000); // 24 jam dalam milidetik

            // Jalankan pembersihan awal setelah server siap
            cleanupOldMessages(7);
        });
    }).catch(err => {
        logger.error('Gagal sinkronisasi dengan database:', err);

        // Coba lagi setelah delay jika terjadi kesalahan koneksi
        if (err.original && (err.original.code === 'ECONNREFUSED' || err.name === 'SequelizeConnectionRefusedError')) {
            logger.info('Koneksi ke database ditolak, mencoba kembali dalam 10 detik...');
            setTimeout(startServerWhenDatabaseReady, 10000);
        } else {
            logger.error('Kesalahan sinkronisasi database tidak dapat dipulihkan:', err);
            process.exit(1);
        }
    });
}

// Mulai server hanya setelah database siap
startServerWhenDatabaseReady();

// Tangani sinyal SIGTERM untuk shutdown yang elegan
process.on('SIGTERM', () => {
    logger.info('Menerima sinyal SIGTERM, mempersiapkan shutdown...');
    server.close(() => {
        logger.info('Server ditutup dengan aman.');
        process.exit(0);
    });
});

// Tangani sinyal SIGINT (Ctrl+C)
process.on('SIGINT', () => {
    logger.info('Menerima sinyal SIGINT, mempersiapkan shutdown...');
    server.close(() => {
        logger.info('Server ditutup dengan aman.');
        process.exit(0);
    });
});

