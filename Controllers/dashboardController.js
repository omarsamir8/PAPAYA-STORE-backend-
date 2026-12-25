const Order = require('../Models/Order');
const Product = require('../Models/Product');
const User = require('../Models/User');
const Review = require('../Models/Review');

const DAY = 24 * 60 * 60 * 1000;

const getOverviewRange = (period) => {
  const end = new Date();
  let start;
  if (period === '7d') start = new Date(end.getTime() - 7 * DAY);
  else if (period === '90d') start = new Date(end.getTime() - 90 * DAY);
  else if (period === 'year') {
    start = new Date(Date.UTC(end.getUTCFullYear(), 0, 1));
  } else start = new Date(end.getTime() - 30 * DAY);

  return { start, end, previousStart: new Date(start.getTime() - (end - start)) };
};

const getSalesRange = (period) => {
  const end = new Date();
  const start = new Date(end);
  const days = period === '3m' ? 90 : period === '1y' ? 365 : 30;
  start.setUTCDate(start.getUTCDate() - days);
  return { start, end, previousStart: new Date(start.getTime() - (end - start)) };
};

const revenuePipeline = (start, end, unit) => [
  { $match: { createdAt: { $gte: start, $lt: end }, status: { $ne: 'cancelled' } } },
  {
    $group: {
      _id: { $dateTrunc: { date: '$createdAt', unit } },
      revenue: { $sum: '$totalPrice' },
      orders: { $sum: 1 },
    },
  },
  { $sort: { _id: 1 } },
];

const percentageChange = (current, previous) => {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

exports.getOverview = async (req, res, next) => {
  try {
    const overviewPeriod = ['7d', '30d', '90d', 'year'].includes(req.query.period)
      ? req.query.period
      : '30d';
    const salesPeriod = ['1m', '3m', '1y'].includes(req.query.salesPeriod)
      ? req.query.salesPeriod
      : '1m';
    const overview = getOverviewRange(overviewPeriod);
    const sales = getSalesRange(salesPeriod);
    const salesUnit = salesPeriod === '1y' ? 'month' : 'day';

    const [
      currentRevenue,
      previousRevenue,
      currentOrders,
      previousOrders,
      productCount,
      customerCount,
      reviewCount,
      statusCounts,
      salesCurrent,
      salesPrevious,
      topProducts,
      recentOrders,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: { $gte: overview.start, $lt: overview.end }, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: overview.previousStart, $lt: overview.start }, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      Order.countDocuments({ createdAt: { $gte: overview.start, $lt: overview.end }, status: { $ne: 'cancelled' } }),
      Order.countDocuments({ createdAt: { $gte: overview.previousStart, $lt: overview.start }, status: { $ne: 'cancelled' } }),
      Product.countDocuments({ active: true }),
      User.countDocuments({ role: 'client' }),
      Review.countDocuments(),
      Order.aggregate([
        { $match: { createdAt: { $gte: overview.start, $lt: overview.end } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Order.aggregate(revenuePipeline(sales.start, sales.end, salesUnit)),
      Order.aggregate(revenuePipeline(sales.previousStart, sales.start, salesUnit)),
      Order.aggregate([
        { $match: { createdAt: { $gte: overview.start, $lt: overview.end }, status: { $ne: 'cancelled' } } },
        { $unwind: '$products' },
        {
          $group: {
            _id: '$products.product',
            quantitySold: { $sum: '$products.quantity' },
            revenue: { $sum: { $multiply: ['$products.price', '$products.quantity'] } },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
        { $unwind: '$product' },
        { $project: { _id: 0, productId: '$product._id', name: '$product.name', image: '$product.image', quantitySold: 1, revenue: 1 } },
      ]),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('user', 'name email photo')
        .populate('products.product', 'name image'),
    ]);

    const totalRevenue = currentRevenue[0]?.total || 0;
    const previousRevenueTotal = previousRevenue[0]?.total || 0;
    const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    const statusMap = Object.fromEntries(statusCounts.map(({ _id, count }) => [_id, count]));
    const statusTotal = statusCounts.reduce((sum, row) => sum + row.count, 0);
    const ordersByStatus = statuses.map((status) => ({
      status,
      count: statusMap[status] || 0,
      percentage: statusTotal
        ? Math.round(((statusMap[status] || 0) / statusTotal) * 1000) / 10
        : 0,
    }));
    const periodSalesRevenue = salesCurrent.reduce((sum, row) => sum + row.revenue, 0);
    const periodOrders = salesCurrent.reduce((sum, row) => sum + row.orders, 0);
    const topProductRevenue = topProducts.reduce((sum, product) => sum + product.revenue, 0);

    res.status(200).json({
      status: 'success',
      data: {
        filters: { period: overviewPeriod, salesPeriod },
        overview: {
          totalRevenue,
          revenueChange: percentageChange(totalRevenue, previousRevenueTotal),
          totalOrders: currentOrders,
          ordersChange: percentageChange(currentOrders, previousOrders),
          averageOrderValue: currentOrders
            ? Math.round((totalRevenue / currentOrders) * 100) / 100
            : 0,
          totalProducts: productCount,
          totalCustomers: customerCount,
          totalReviews: reviewCount,
        },
        salesAnalytics: {
          currentPeriodRevenue: periodSalesRevenue,
          previousPeriodRevenue: salesPrevious.reduce((sum, row) => sum + row.revenue, 0),
          averageOrderValue: periodOrders ? Math.round((periodSalesRevenue / periodOrders) * 100) / 100 : 0,
          trend: salesCurrent.map((row) => ({ date: row._id, revenue: row.revenue, orders: row.orders })),
          previousTrend: salesPrevious.map((row) => ({ date: row._id, revenue: row.revenue, orders: row.orders })),
        },
        topSellingProducts: topProducts.map((product) => ({
          ...product,
          revenueShare: topProductRevenue
            ? Math.round((product.revenue / topProductRevenue) * 1000) / 10
            : 0,
        })),
        ordersByStatus: { total: statusTotal, statuses: ordersByStatus },
        recentOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};
