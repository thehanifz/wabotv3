const { WhatsAppAccount } = require('../models');

const getDashboardPage = async (req, res) => {
    try {
        const accounts = await WhatsAppAccount.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'DESC']],
        });
        
        // ================== PERBAIKAN UTAMA DI SINI ==================
        // Pastikan sessionLimit memiliki nilai default jika tidak ada di data user
        const sessionLimit = req.user.sessionLimit || 1; 
        const currentAccountCount = accounts.length;
        const canAddAccount = currentAccountCount < sessionLimit;
        
        // Pastikan semua variabel ini dikirim ke view
        res.render('dashboard', {
            user: req.user,
            accounts: accounts,
            canAddAccount: canAddAccount,
            currentAccountCount: currentAccountCount,
            sessionLimit: sessionLimit,
        });
        // =============================================================

    } catch (error) {
        console.error("Error saat merender dashboard:", error);
        req.flash('error_msg', 'Gagal memuat dashboard.');
        res.redirect('/auth/login');
    }
};

module.exports = {
    getDashboardPage,
};

