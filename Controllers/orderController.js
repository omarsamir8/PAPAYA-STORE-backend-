const Order = require('../Models/Order');
const Cart = require('../Models/Cart');
const Product = require('../Models/Product');
const Coupon = require('../Models/Coupon');
const { isValidPhoneNumber } = require('libphonenumber-js/max');

const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
};

exports.getMyOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = { user: req.user._id };
    const [orders, totalOrders] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('products.product', 'name image slug'),
      Order.countDocuments(filter),
    ]);

    res.status(200).json({
      status: 'success',
      results: orders.length,
      pagination: {
        totalOrders,
        totalPages: Math.ceil(totalOrders / limit),
        currentPage: page,
        limit,
      },
      data: { orders },
    });
  } catch (error) {
    next(error);
  }
};

exports.getAllOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const [orders, totalOrders] = await Promise.all([
      Order.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email')
        .populate('products.product', 'name image slug'),
      Order.countDocuments(),
    ]);

    res.status(200).json({
      status: 'success',
      results: orders.length,
      pagination: {
        totalOrders,
        totalPages: Math.ceil(totalOrders / limit),
        currentPage: page,
        limit,
      },
      data: { orders },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateOrderStatus = async (req, res, next) => {
  try {
    const allowedStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!allowedStatuses.includes(req.body.status)) {
      return res.status(400).json({ status: 'fail', message: 'Invalid order status.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ status: 'fail', message: 'Order not found.' });
    }
    const previousStatus = order.status;
    const changedStock = [];
    if (req.body.status === 'cancelled' && previousStatus !== 'cancelled') {
      for (const item of order.products) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
        changedStock.push(item);
      }
    } else if (previousStatus === 'cancelled' && req.body.status !== 'cancelled') {
      for (const item of order.products) {
        const result = await Product.updateOne(
          { _id: item.product, active: true, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
        );
        if (result.modifiedCount !== 1) {
          await Promise.all(changedStock.map((reserved) =>
            Product.updateOne({ _id: reserved.product }, { $inc: { stock: reserved.quantity } }),
          ));
          return res.status(400).json({
            status: 'fail',
            message: 'There is not enough stock to reopen this cancelled order.',
          });
        }
        changedStock.push(item);
      }
    }
    try {
      const updateResult = await Order.updateOne(
        { _id: order._id },
        { $set: { status: req.body.status } },
        { runValidators: true },
      );
      if (updateResult.matchedCount !== 1) {
        throw new Error('Order not found.');
      }
    } catch (error) {
      const stockChange = previousStatus === 'cancelled' ? 1 : -1;
      await Promise.all(changedStock.map((item) =>
        Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity * stockChange } },
        ),
      ));
      throw error;
    }
    const updatedOrder = await Order.findById(order._id)
      .populate('user', 'name email photo')
      .populate('products.product', 'name image');
    res.status(200).json({ status: 'success', data: { order: updatedOrder } });
  } catch (error) {
    next(error);
  }
};

exports.createOrder = async (req, res, next) => {
  const reservedItems = [];
  let createdOrder;

  try {
    const { shippingAddress, paymentMethod, couponCode } = req.body;
    const normalizedPhone =
      typeof shippingAddress?.phone === 'string'
        ? shippingAddress.phone.replace(/[\s().-]/g, '')
        : '';
    if (!isValidPhoneNumber(normalizedPhone)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Enter a complete valid phone number with its country code.',
      });
    }
    if (paymentMethod && paymentMethod !== 'cash') {
      return res.status(400).json({
        status: 'fail',
        message:
          paymentMethod === 'card'
            ? 'Card payments are temporarily unavailable.'
            : 'Invalid payment method.',
      });
    }
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart || cart.items.length === 0) {
      return res
        .status(400)
        .json({ status: 'fail', message: 'Your cart is empty.' });
    }

    let totalPrice = 0;

    const orderProducts = await Promise.all(
      cart.items.map(async (item) => {
        const product = await Product.findById(item.product);

        if (!product || !product.active) {
          throw new Error('A product in your cart is no longer available.');
        }

        if (product.stock < item.quantity) {
          throw new Error(`Not enough stock for ${product.name}`);
        }

        totalPrice += product.price * item.quantity;

        return {
          product: product._id,
          quantity: item.quantity,
          price: product.price,
        };
      }),
    );
    const subtotal = Math.round(totalPrice * 100) / 100;

    let discount = 0;
    let appliedCouponCode;
    let shippingCost = 40;
    if (couponCode?.trim()) {
      const normalizedCode = couponCode.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const coupon = await Coupon.findOne({
        code: { $regex: `^${normalizedCode}$`, $options: 'i' },
      });

      if (!coupon || !coupon.active || !coupon.isValid()) {
        return res.status(400).json({
          status: 'fail',
          message: 'Coupon is invalid or expired.',
        });
      }

      if (
        !Number.isFinite(coupon.value) ||
        (coupon.type !== 'free_shipping' && coupon.value <= 0) ||
        (coupon.type === 'percentage' && coupon.value > 100) ||
        (coupon.type === 'free_shipping' && coupon.value !== 0)
      ) {
        return res.status(400).json({
          status: 'fail',
          message: 'Coupon has an invalid discount value.',
        });
      }

      if (coupon.type === 'free_shipping' || (coupon.type === 'percentage' && coupon.value === 100)) {
        shippingCost = 0;
      }
      if (coupon.type === 'percentage') discount = (subtotal * coupon.value) / 100;
      else if (coupon.type === 'fixed') discount = Math.min(coupon.value, subtotal);
      discount = Math.round(discount * 100) / 100;
      appliedCouponCode = coupon.code;
    }

    const finalTotal = Math.max(0, Math.round((subtotal - discount + shippingCost) * 100) / 100);

    // Atomically reserve stock so two concurrent checkouts cannot oversell it.
    for (const item of orderProducts) {
      const result = await Product.updateOne(
        { _id: item.product, active: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
      );

      if (result.modifiedCount !== 1) {
        const product = await Product.findById(item.product).select('name');
        throw new Error(
          product
            ? `Not enough stock for ${product.name}`
            : 'A product in your cart is no longer available.',
        );
      }

      reservedItems.push(item);
    }

    createdOrder = await Order.create({
      user: req.user._id,
      cart: cart._id,
      products: orderProducts,
      subtotal,
      discount,
      shippingCost,
      couponCode: appliedCouponCode,
      totalPrice: finalTotal,
      shippingAddress: { ...shippingAddress, phone: normalizedPhone },
      paymentMethod: 'cash',
    });

    cart.items = [];
    await cart.save();

    res.status(201).json({
      status: 'success',
      data: {
        order: createdOrder,
      },
    });
  } catch (error) {
    // Restore any stock already reserved if checkout did not complete.
    if (createdOrder) {
      await Order.findByIdAndDelete(createdOrder._id).catch(() => {});
    }
    await Promise.all(
      reservedItems.map((item) =>
        Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity } },
        ),
      ),
    ).catch(() => {});
    next(error);
  }
};
