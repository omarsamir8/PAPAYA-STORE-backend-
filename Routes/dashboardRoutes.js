const express = require('express');
const { protect, isAdmin } = require('../utils/authorization');
const dashboardController = require('../Controllers/dashboardController');

const router = express.Router();
router.get('/overview', protect, isAdmin, dashboardController.getOverview);

module.exports = router;
