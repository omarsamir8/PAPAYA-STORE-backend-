const express = require('express');
const router = express.Router();
const categorycontroller = require('../Controllers/categoryController');
const { protect, isAdmin } = require('../utils/authorization');

router.post('/create', protect, isAdmin, categorycontroller.createCategory);
router.get('/getAll', categorycontroller.getAllCategories);
router.get('/:id', protect, categorycontroller.getSpecialCategory);
router.patch('/:id', protect, isAdmin, categorycontroller.updateCategory);
router.delete('/:id', protect, isAdmin, categorycontroller.deleteCategory);
module.exports = router;
