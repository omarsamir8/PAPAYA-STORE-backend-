const Product = require('../Models/Product');
exports.getInventoryDetails = async (req, res, next) => {
  try {
    const inventoryDetails = await Product.find({}).select('name price stock');
    const lowStockProducts = inventoryDetails.filter(
      (product) => product.stock < 10,
    );
    const outOfStockProducts = inventoryDetails.filter(
      (product) => product.stock === 0,
    );
    const inventoryValue = inventoryDetails.reduce(
      (total, product) => total + product.price * product.stock,
      0,
    );
    const totalStock = inventoryDetails.reduce(
      (total, product) => total + product.stock,
      0,
    );

    res.status(200).json({
      status: 'success',
      data: {
        lowStockProducts: {
          count: lowStockProducts.length,
          details: lowStockProducts,
        },
        outOfStockProducts: {
          count: outOfStockProducts.length,
          details: outOfStockProducts,
        },
        inventoryValue,
        totalStock,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};
