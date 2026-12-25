const express = require('express');
const controller = require('../Controllers/contentAdminController');
const publicController = require('../Controllers/publicController');
const { protect, isAdmin } = require('../utils/authorization');

const router = express.Router();
router.post('/', publicController.subscribe);
router.delete('/', publicController.unsubscribe);
router.get('/admin/all', protect, isAdmin, controller.listSubscribers);
router.patch('/:id', protect, isAdmin, controller.updateSubscriber);
router.delete('/:id', protect, isAdmin, controller.deleteSubscriber);
module.exports = router;
