const express = require('express');
const { protect, isAdmin } = require('../utils/authorization');
const orderController = require('../Controllers/orderController');

const router = express.Router();
router.get('/my-orders', protect, orderController.getMyOrders);
router.get('/', protect, isAdmin, orderController.getAllOrders);
router.patch('/:id/status', protect, isAdmin, orderController.updateOrderStatus);
router.post('/', protect, orderController.createOrder);

module.exports = router;
