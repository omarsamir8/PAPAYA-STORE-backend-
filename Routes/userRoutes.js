const express = require('express');
const router = express.Router();
const userController = require('../Controllers/userController');
const { protect, isAdmin } = require('../utils/authorization');
const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith('image/')) {
      return callback(new Error('Please upload an image file.'));
    }
    callback(null, true);
  },
});

router.get('/', protect, isAdmin, userController.getAllUsers);
router.get('/me', protect, userController.getMe);
router.patch('/me', protect, upload.single('photo'), userController.updateMe);
router.get('/me/wishlist', protect, userController.getWishlist);
router.post('/me/wishlist/:productId', protect, userController.updateWishlist);
router.delete('/me/wishlist/:productId', protect, userController.updateWishlist);
router.post('/me/addresses', protect, userController.addAddress);
router.delete('/me/addresses/:addressId', protect, userController.deleteAddress);
router.get('/:id', protect, isAdmin, userController.getUserById);
router.delete('/:id', protect, isAdmin, userController.deleteUser);
router.patch('/:id', protect, isAdmin, userController.updateUser);

module.exports = router;
