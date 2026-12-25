const mongoose = require('mongoose');
const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['percentage', 'fixed', 'free_shipping'],
    },
    value: {
      type: Number,
      required: true,
    },
    expirationDate: {
      type: Date,
      required: true,
    },
    active: { type: Boolean, default: true },
  },
  {
    timestamps: true,
  },
);

couponSchema.methods.isValid = function () {
  return this.expirationDate > new Date();
};

const Coupon = mongoose.model('Coupon', couponSchema);
module.exports = Coupon;
