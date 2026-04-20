const express = require('express');
const router = express.Router();
const passport = require('passport');
const { getLoginPage, logout, getTermsPage, acceptTerms } = require('../controllers/auth.controller');
const { ensureGuest, ensureAuthenticated } = require('../middleware/auth.middleware');

router.get('/login', ensureGuest, getLoginPage);

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// ================== LOGIKA BARU SETELAH LOGIN ==================
router.get(
    '/google/callback',
    passport.authenticate('google', { failureRedirect: '/auth/login', failureFlash: true }),
    (req, res) => {
        // Cek apakah pengguna sudah menyetujui syarat
        if (req.user.hasAcceptedTerms) {
            req.flash('success_msg', 'Anda berhasil login.');
            res.redirect('/dashboard');
        } else {
            // Jika belum, arahkan ke halaman syarat dan ketentuan
            res.redirect('/auth/terms');
        }
    }
);
// ==============================================================

// Rute baru untuk halaman syarat dan ketentuan
router.get('/terms', ensureAuthenticated, getTermsPage);
router.post('/terms', ensureAuthenticated, acceptTerms);

router.post('/logout', ensureAuthenticated, logout);

module.exports = router;

