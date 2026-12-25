const express = require('express');
const router = express.Router();
const couponController = require('../Controllers/couponController');
const { protect, isAdmin } = require('../utils/authorization');

router.post('/validate', protect, couponController.validateCoupon);
router.post('/create', protect, isAdmin, couponController.createCoupon);
router.patch('/update/:id', protect, isAdmin, couponController.updateCoupon);
router.get('/', protect, isAdmin, couponController.getAllCoupons);
router.get('/:id', protect, isAdmin, couponController.getSpecificCoupon);
router.delete('/:id', protect, isAdmin, couponController.deleteCoupon);
module.exports = router;
