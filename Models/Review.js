const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, 'A category must have a name'],
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A review must belong to a customer'],
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'A review must reference a product'],
    },
    rate: {
      type: Number,
      required: [true, 'Review Must Have Rate'],
      min: 1,
      max: 5,
    },
    status: {
      type: String,
      enum: ['pending', 'published', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

const Review = mongoose.model('Review', reviewSchema);
module.exports = Review;
