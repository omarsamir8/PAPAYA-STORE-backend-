const express = require('express');
const multer = require('multer');
const blogController = require('../Controllers/blogController');
const { protect, isAdmin } = require('../utils/authorization');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith('image/')) return callback(new Error('Please upload an image file.'));
    callback(null, true);
  },
});

const router = express.Router();
router.get('/', blogController.listPublic);
router.get('/admin/all', protect, isAdmin, blogController.listAdmin);
router.post('/', protect, isAdmin, upload.single('imageUpload'), blogController.create);
router.patch('/:id', protect, isAdmin, upload.single('imageUpload'), blogController.update);
router.delete('/:id', protect, isAdmin, blogController.remove);
router.get('/:slug', blogController.getPublicPost);

module.exports = router;
