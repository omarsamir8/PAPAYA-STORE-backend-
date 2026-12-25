const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A product must have a name'],
      unique: true,
      trim: true,
    },

    image: {
      type: String,
      required: [true, 'A product must have an image'],
      trim: true,
    },

    description: {
      type: String,
      required: [true, 'A product must have a description'],
      trim: true,
      maxlength: [500, 'A product description cannot exceed 500 characters'],
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'A product must have a category'],
    },

    price: {
      type: Number,
      required: [true, 'A product must have a price'],
      min: [0, 'Price cannot be negative'],
    },

    stock: {
      type: Number,
      required: [true, 'A product must have a stock'],
      min: [0, 'Stock cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be an integer',
      },
    },

    slug: {
      type: String,
      required: [true, 'A product must have a slug'],
      unique: true,
      trim: true,
      lowercase: true,
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
