const express = require('express');
const multer = require('multer');
const router = express.Router();
const productController = require('../Controllers/productController');
const { protect, isAdmin } = require('../utils/authorization');

router.get('/admin/all', protect, isAdmin, (req, res, next) => {
  req.adminProducts = true;
  next();
}, productController.getAllProducts);

// Cloudinary uploads from a local temporary file, so use disk storage here.
const upload = multer({ dest: 'uploads/' });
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
