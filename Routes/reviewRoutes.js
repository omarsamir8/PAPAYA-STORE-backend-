const express = require('express');
const router = express.Router();
const reviewController = require('../Controllers/reviewController');
const { protect, isAdmin } = require('../utils/authorization');

router.get('/public', reviewController.getPublicReviews);
router.post('/create', protect, reviewController.createReview);
router.get('/', protect, isAdmin, reviewController.getAllReviews);
router.get('/:id', protect, isAdmin, reviewController.getSpecificReview);
router.patch('/:id', protect, isAdmin, reviewController.updateReview);
router.delete('/:id', protect, isAdmin, reviewController.deleteReview);
module.exports = router;
