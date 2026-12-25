const Review = require('../Models/Review');
const Product = require('../Models/Product');
const mongoose = require('mongoose');

exports.createReview = async (req, res, next) => {
  try {
    const description = String(req.body.description || '').trim();
    const rate = Number(req.body.rate);
    const product = req.body.product;
    if (description.length < 5 || description.length > 1000) {
      return res.status(400).json({
        status: 'fail',
        message: 'Review text must be between 5 and 1000 characters.',
      });
    }
    if (!Number.isInteger(rate) || rate < 1 || rate > 5) {
      return res.status(400).json({
        status: 'fail',
        message: 'Rating must be a whole number from 1 to 5.',
      });
    }
    if (!mongoose.isValidObjectId(product)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Choose a valid product to review.',
      });
    }
    if (!(await Product.exists({ _id: product }))) {
      return res.status(404).json({
        status: 'fail',
        message: 'The product you selected no longer exists.',
      });
    }

    const newReview = await Review.create({
      description,
      rate,
      product,
      user: req.user._id,
      status: 'pending',
    });
    await newReview.populate([
      { path: 'user', select: 'name email photo' },
      { path: 'product', select: 'name image' },
    ]);
    res.status(201).json({
      status: 'success',
      data: newReview,
    });
  } catch (err) {
    const isValidationError = err.name === 'ValidationError' || err.name === 'CastError';
    return res.status(isValidationError ? 400 : 500).json({
      status: 'fail',
      message: isValidationError ? err.message : 'Could not save your review. Please try again.',
    });
  }
};

exports.getAllReviews = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    const search = String(req.query.search || '')
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2')
      .trim();

    if (search) {
      // Treat search input literally, including regex metacharacters.
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { description: { $regex: escapedSearch, $options: 'i' } },
        ...(Number.isFinite(Number(req.query.search))
          ? [{ rate: Number(req.query.search) }]
          : []),
      ];
    }
    const reviews = await Review.find(filter)
      .populate('user', 'name email photo')
      .populate('product', 'name image')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    res.status(200).json({
      message: 'success',
      data: {
        reviews,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getPublicReviews = async (req, res, next) => {
  try {
    const filter = { status: 'published' };
    if (req.query.product) filter.product = req.query.product;
    const reviews = await Review.find(filter)
      .populate('user', 'name photo')
      .populate('product', 'name image')
      .sort({ createdAt: -1 })
      .limit(20);
    res
      .status(200)
      .json({ status: 'success', results: reviews.length, data: { reviews } });
  } catch (error) {
    next(error);
  }
};

exports.getSpecificReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      res.status(400).json({
        status: 'fail',
        message: 'Review With This Id NOt found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: review,
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.updateReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!review) {
      res.status(400).json({
        status: 'fail',
        message: 'Review With This Id NOt found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: review,
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      res.status(400).json({
        status: 'fail',
        message: 'Review With This Id NOt found',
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
