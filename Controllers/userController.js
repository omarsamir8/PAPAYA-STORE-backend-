const User = require('../Models/User');
const AppError = require('../utils/appError');
const cloudinary = require('../utils/cloudinary');
const fs = require('fs/promises');

exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('wishlist', 'name image price slug');
    res.status(200).json({ status: 'success', data: { user } });
  } catch (error) { next(error); }
};

exports.updateMe = async (req, res, next) => {
  try {
    const allowed = ['name', 'email', 'phone'];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    if (req.file) {
      try {
        const image = await cloudinary.uploader.upload(req.file.path, { folder: 'papaya/users' });
        updates.photo = image.secure_url;
      } finally {
        await fs.unlink(req.file.path).catch(() => {});
      }
    }
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.status(200).json({ status: 'success', data: { user } });
  } catch (error) { next(error); }
};

exports.getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('wishlist', 'name image price slug stock active');
    res.status(200).json({ status: 'success', data: { wishlist: user.wishlist } });
  } catch (error) { next(error); }
};

exports.updateWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (req.method === 'POST') {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { wishlist: productId } }, { runValidators: true });
    } else {
      await User.findByIdAndUpdate(req.user._id, { $pull: { wishlist: productId } });
    }
    return exports.getWishlist(req, res, next);
  } catch (error) { next(error); }
};

exports.addAddress = async (req, res, next) => {
  try {
    const { label, street, city, phone, isDefault } = req.body;
    if (!street || !city) return next(new AppError('Street and city are required.', 400));
    const user = await User.findById(req.user._id);
    if (isDefault) user.addresses.forEach((address) => { address.isDefault = false; });
    user.addresses.push({ label, street, city, phone, isDefault: Boolean(isDefault) || user.addresses.length === 0 });
    await user.save({ validateBeforeSave: false });
    res.status(201).json({ status: 'success', data: { addresses: user.addresses } });
  } catch (error) { next(error); }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const address = user.addresses.id(req.params.addressId);
    if (!address) return next(new AppError('Address not found.', 404));
    address.deleteOne();
    await user.save({ validateBeforeSave: false });
    res.status(200).json({ status: 'success', data: { addresses: user.addresses } });
  } catch (error) { next(error); }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let filter = {};
    const search = String(req.query.search || '')
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2')
      .trim();

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).skip(skip).limit(limit);
    res.status(200).json({
      status: 'success',
      results: users.length,
      data: { users },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }
    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};
