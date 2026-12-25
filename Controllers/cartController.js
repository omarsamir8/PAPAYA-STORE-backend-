const Cart = require('../Models/Cart');
const Product = require('../Models/Product');

const getOrCreateCart = (userId) =>
  Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, items: [] } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

exports.getCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    await cart.populate('items.product');
    res.status(200).json({ status: 'success', data: { cart } });
  } catch (error) {
    next(error);
  }
};

exports.addItem = async (req, res, next) => {
  try {
    const { product: productId, quantity = 1 } = req.body;
    if (!productId || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        status: 'fail',
        message: 'Provide a product id and a positive integer quantity.',
      });
    }

    const product = await Product.findOne({ _id: productId, active: true });
    if (!product) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Product not found.' });
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.find((entry) => entry.product.equals(product._id));
    const nextQuantity = item ? item.quantity + quantity : quantity;
    if (nextQuantity > product.stock) {
      return res.status(400).json({
        status: 'fail',
        message: `Only ${product.stock} item(s) are currently in stock.`,
      });
    }

    if (item) item.quantity = nextQuantity;
    else cart.items.push({ product: product._id, quantity });
    await cart.save();
    await cart.populate('items.product');
    res.status(200).json({ status: 'success', data: { cart } });
  } catch (error) {
    next(error);
  }
};

exports.updateItem = async (req, res, next) => {
  try {
    const { quantity } = req.body;
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        status: 'fail',
        message: 'Quantity must be a positive integer.',
      });
    }

    const product = await Product.findOne({
      _id: req.params.productId,
      active: true,
    });
    if (!product) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Product not found.' });
    }
    if (quantity > product.stock) {
      return res.status(400).json({
        status: 'fail',
        message: `Only ${product.stock} item(s) are currently in stock.`,
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    const item = cart?.items.find((entry) => entry.product.equals(product._id));
    if (!item) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Item not found in cart.' });
    }
    item.quantity = quantity;
    await cart.save();
    await cart.populate('items.product');
    res.status(200).json({ status: 'success', data: { cart } });
  } catch (error) {
    next(error);
  }
};

exports.removeItem = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Cart not found.' });
    }
    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      (item) => !item.product.equals(req.params.productId),
    );
    if (cart.items.length === initialLength) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Item not found in cart.' });
    }
    await cart.save();
    await cart.populate('items.product');
    res.status(200).json({ status: 'success', data: { cart } });
  } catch (error) {
    next(error);
  }
};

exports.clearCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    cart.items = [];
    await cart.save();
    res.status(200).json({ status: 'success', data: { cart } });
  } catch (error) {
    next(error);
  }
};
