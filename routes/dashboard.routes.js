const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('../middleware/auth.middleware');
const { getDashboardPage } = require('../controllers/dashboard.controller');
const { 
    addAccount, 
    updateSettings, 
    connectAccount, 
    disconnectAccount, 
    deleteAccount,
    generateApiKey // <-- Pastikan ini diimpor
} = require('../controllers/account.controller');

// Rute utama dashboard
router.get('/', ensureAuthenticated, getDashboardPage);

// Rute untuk mengelola akun (sesi)
router.post('/accounts/add', ensureAuthenticated, addAccount);
router.post('/accounts/settings/:accountId', ensureAuthenticated, updateSettings);
router.post('/accounts/connect/:accountId', ensureAuthenticated, connectAccount);
router.post('/accounts/disconnect/:accountId', ensureAuthenticated, disconnectAccount);
router.post('/accounts/delete/:accountId', ensureAuthenticated, deleteAccount);

// Rute untuk API helper
router.get('/generate-api-key', ensureAuthenticated, generateApiKey);

module.exports = router;

