const express = require('express');
const { protect } = require('../utils/authorization');
const cartController = require('../Controllers/cartController');

const router = express.Router();
router.use(protect);
router.get('/', cartController.getCart);
router.post('/items', cartController.addItem);
router.patch('/items/:productId', cartController.updateItem);
router.delete('/items/:productId', cartController.removeItem);
router.delete('/', cartController.clearCart);

module.exports = router;
