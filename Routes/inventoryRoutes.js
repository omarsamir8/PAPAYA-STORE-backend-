const express = require('express');
const router = express.Router();
const { protect, isAdmin } = require('../utils/authorization');
const inventoryController = require('../Controllers/inventoryController');
router.get('/', protect, isAdmin, inventoryController.getInventoryDetails);
module.exports = router;
