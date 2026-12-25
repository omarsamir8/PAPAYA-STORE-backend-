const Category = require('../Models/Category');
const Product = require('../Models/Product');
const slugify = require('slugify');

exports.createCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const slug = slugify(name, { lower: true });
    const category = await Category.create({ name, description, slug });
    res.status(201).json({
      status: 'success',
      data: {
        category,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getAllCategories = async (req, res, next) => {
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
        { name: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
      ];
    }
    const [categories, productCounts] = await Promise.all([
      Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      Product.aggregate([
        { $match: { active: true } },
        { $group: { _id: '$category', count: { $sum: 1 }, image: { $first: '$image' } } },
      ]),
    ]);
    const counts = new Map(productCounts.map((item) => [String(item._id), item]));
    const categoriesWithCounts = categories.map((category) => ({
      ...category,
      slug: category.slug || slugify(category.name, { lower: true }),
      productCount: counts.get(String(category._id))?.count || 0,
      image: counts.get(String(category._id))?.image || '',
    }));
    res.status(200).json({
      message: 'success',
      data: {
        categories: categoriesWithCounts,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getSpecialCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({ _id: req.params.id });
    if (!category) {
      return res.status(404).json({
        status: 'fail',
        message: 'Category not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: {
        category,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.name) updates.slug = slugify(updates.name, { lower: true });
    const category = await Category.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!category) {
      return res.status(404).json({
        status: 'fail',
        message: 'Category not found',
      });
    }
    res.status(200).json({
      message: 'success',
      data: {
        category,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({
        status: 'fail',
        message: 'Category not found',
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
