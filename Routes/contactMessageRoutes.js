const express = require('express');
const controller = require('../Controllers/contentAdminController');
const { protect, isAdmin } = require('../utils/authorization');

const router = express.Router();
router.use(protect, isAdmin);
router.get('/', controller.listMessages);
router.patch('/:id', controller.updateMessage);
router.delete('/:id', controller.deleteMessage);
module.exports = router;
