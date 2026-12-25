const express = require('express');
const router = express.Router();
const authcontroller = require('../Controllers/authController');
const { protect } = require('../utils/authorization');
router.post('/signup', authcontroller.signup);
router.post('/login', authcontroller.login);
router.post('/logout', authcontroller.logout);
router.patch('/updatepassword', protect, authcontroller.updatePassword);
router.post('/forgotpassword', authcontroller.forgotPassword);
router.patch('/resetpassword/:token', authcontroller.resetPassword);

module.exports = router;
