const express = require('express');
const controller = require('../Controllers/publicController');
const router = express.Router();

router.post('/contact', controller.contact);

module.exports = router;
