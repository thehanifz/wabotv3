const { User } = require('../models');

const getLoginPage = (req, res) => {
    res.render('login');
};

const logout = (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.flash('success_msg', 'Anda berhasil logout.');
        // ================== PERUBAHAN DI SINI ==================
        res.redirect('/'); // Arahkan ke halaman depan
        // =======================================================
    });
};

const getTermsPage = (req, res) => {
    if (req.user.hasAcceptedTerms) {
        return res.redirect('/dashboard');
    }
    res.render('terms');
};

const acceptTerms = async (req, res) => {
    try {
        await User.update({ hasAcceptedTerms: true }, { where: { id: req.user.id } });
        req.flash('success_msg', 'Terima kasih telah menyetujui syarat dan ketentuan.');
        res.redirect('/dashboard');
    } catch (error) {
        console.error('Gagal menerima syarat dan ketentuan:', error);
        req.flash('error_msg', 'Terjadi kesalahan. Silakan coba lagi.');
        res.redirect('/auth/terms');
    }
};

module.exports = {
    getLoginPage,
    logout,
    getTermsPage,
    acceptTerms,
};

