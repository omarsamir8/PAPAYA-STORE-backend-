const express = require('express');
const multer = require('multer');
const router = express.Router();
const productController = require('../Controllers/productController');
const { protect, isAdmin } = require('../utils/authorization');

router.get('/admin/all', protect, isAdmin, (req, res, next) => {
  req.adminProducts = true;
  next();
}, productController.getAllProducts);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith('image/')) return callback(new Error('Please upload an image file.'));
    callback(null, true);
  },
});
router.get('/', productController.getAllProducts);
router.get('/special/:id', productController.getSpecialProduct);

router.post(
  '/create',
  protect,
  isAdmin,
  upload.single('image'),
  productController.createProduct,
);

router.patch(
  '/update/:id',
  protect,
  isAdmin,
  upload.single('image'),
  productController.updateProduct,
);

router.delete('/delete/:id', protect, isAdmin, productController.deleteProduct);

module.exports = router;
