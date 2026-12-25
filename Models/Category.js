const mongoose = require('mongoose');
const validator = require('validator');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A category must have a name'],
      unique: true,
      trim: true,
      maxlength: [
        100,
        'A category name must have less or equal than 100 characters',
      ],
    },
    description: {
      type: String,
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'A category must have a slug'],
      unique: true,
      trim: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

categorySchema.virtual('products', {
  ref: 'Product',
  localField: '_id',
  foreignField: 'category',
});

const Category = mongoose.model('Category', categorySchema);
module.exports = Category;
