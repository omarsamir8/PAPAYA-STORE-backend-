const Coupon = require('../Models/Coupon');
const Order = require('../Models/Order');

exports.validateCoupon = async (req, res, next) => {
  try {
    const code = String(req.body.code || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const subtotal = Number(req.body.subtotal);
    if (!code || !Number.isFinite(subtotal) || subtotal < 0) {
      return res.status(400).json({ status: 'fail', message: 'Provide a coupon code and valid subtotal.' });
    }
    const coupon = await Coupon.findOne({ code: { $regex: `^${code}$`, $options: 'i' } });
    if (!coupon || !coupon.active || !coupon.isValid()) {
      return res.status(400).json({ status: 'fail', message: 'Coupon is invalid or expired.' });
    }
    if (
      !Number.isFinite(coupon.value) ||
      (coupon.type !== 'free_shipping' && coupon.value <= 0) ||
      (coupon.type === 'percentage' && coupon.value > 100) ||
      (coupon.type === 'free_shipping' && coupon.value !== 0)
    ) {
      return res.status(400).json({ status: 'fail', message: 'Coupon discount value is invalid.' });
    }
    const shippingCost = coupon.type === 'free_shipping' || (coupon.type === 'percentage' && coupon.value === 100) ? 0 : 40;
    const discount = coupon.type === 'percentage'
      ? Math.round(subtotal * coupon.value) / 100
      : coupon.type === 'fixed'
        ? Math.min(coupon.value, subtotal)
        : 0;
    res.status(200).json({
      status: 'success',
      data: {
        coupon: { code: coupon.code, type: coupon.type, value: coupon.value },
        subtotal,
        discount: Math.round(discount * 100) / 100,
        shippingCost,
        total: Math.max(0, Math.round((subtotal - discount + shippingCost) * 100) / 100),
        isFreeOrder: subtotal - discount === 0 && shippingCost === 0,
      },
    });
  } catch (error) { next(error); }
};

exports.createCoupon = async (req, res, next) => {
  try {
    const { code, type, value, expirationDate } = req.body;
    if (!code || !type || (type !== 'free_shipping' && !value) || !expirationDate) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please Fill All Required Data',
      });
    }
    const newCoupon = await Coupon.create({
      code: code.trim().toUpperCase(),
      type,
      value: type === 'free_shipping' ? 0 : value,
      expirationDate,
    });
    res.status(201).json({
      status: 'success',
      data: {
        coupon: newCoupon,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.updateCoupon = async (req, res, next) => {
  try {
    const newCoupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!newCoupon) {
      res.status(400).json({
        status: 'fail',
        message: 'No Coupon With This Id ',
      });
    }
    res.status(200).json({
      status: 'success',
      message: 'Coupon Updated Successfully',
      data: newCoupon,
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getAllCoupons = async (req, res, next) => {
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
      filter.$or = [{ code: { $regex: escapedSearch, $options: 'i' } }];
    }

    const [coupons, usageStats] = await Promise.all([
      Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.aggregate([
        {
          $match: {
            couponCode: { $exists: true, $ne: '' },
            status: { $ne: 'cancelled' },
          },
        },
        {
          $group: {
            _id: '$couponCode',
            timesUsed: { $sum: 1 },
            discountGiven: {
              $sum: {
                $add: [
                  { $ifNull: ['$discount', 0] },
                  {
                    $cond: [
                      { $eq: ['$shippingCost', 0] },
                      40,
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),
    ]);
    const statsByCode = new Map(
      usageStats.map((stat) => [stat._id.toUpperCase(), stat]),
    );
    const couponsWithStats = coupons.map((coupon) => {
      const stats = statsByCode.get(coupon.code.toUpperCase());
      return {
        ...coupon.toObject(),
        timesUsed: stats?.timesUsed || 0,
        discountGiven: stats?.discountGiven || 0,
      };
    });
    res.status(200).json({
      message: 'success',
      data: {
        coupons: couponsWithStats,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getSpecificCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      res.status(404).json({
        status: 'fail',
        message: 'No Coupon With This Id ',
      });
    }
    res.status(200).json({
      status: 'success',
      data: {
        coupon,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) {
      res.status(404).json({
        status: 'fail',
        message: 'Coupon With this id not found',
      });
    }
    res.status(204).json({
      status: 'success',
      message: 'Coupon Deleted Successfully',
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};
