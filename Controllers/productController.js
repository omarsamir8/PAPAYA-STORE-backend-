const uploadBufferToCloudinary = require('../utils/uploadImage');
const Product = require('../Models/Product');
const Category = require('../Models/Category');
const slugify = require('slugify');

exports.createProduct = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please upload a product image using the "image" field.',
      });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer, { folder: 'papaya/products' });
    const product = await Product.create({
      name: req.body.name,
      description: req.body.description,
      price: req.body.price,
      stock: req.body.stock,
      category: req.body.category,
      slug: slugify(req.body.name, { lower: true }),
      image: result.secure_url,
    });
    res.status(201).json({
      status: 'success',
      data: {
        product,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (req.file) {
      const result = await uploadBufferToCloudinary(req.file.buffer, { folder: 'papaya/products' });
      updates.image = result.secure_url;
    }
    if (updates.name) updates.slug = slugify(updates.name, { lower: true });
    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      return res.status(404).json({
        status: 'fail',
        message: 'Product not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: {
        product,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getAllProducts = async (req, res, next) => {
  try {
    // 1. Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // 2. Search
    const filter = req.adminProducts ? {} : { active: true };

    // Accept both a plain query (`search=banana`) and quoted values sent by
    // clients (`search=%22banana%22`).
    const search = String(req.query.search || '')
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2')
      .trim();
    if (search) {
      // Escape user input so search terms are treated literally, not as regex syntax.
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const categoryMatches = await Category.find({
        name: { $regex: escapedSearch, $options: 'i' },
      }).distinct('_id');

      filter.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
        { category: { $in: categoryMatches } },
      ];
    }

    if (req.query.category) {
      const categoryValue = String(req.query.category).trim();
      let matchingCategory;
      if (/^[0-9a-fA-F]{24}$/.test(categoryValue)) {
        matchingCategory = await Category.findOne({
          _id: categoryValue,
          active: { $ne: false },
        }).select('_id');
      } else {
        matchingCategory = await Category.findOne({
          slug: categoryValue,
          active: { $ne: false },
        }).select('_id');
        if (!matchingCategory) {
          const categories = await Category.find({ active: { $ne: false } })
            .select('_id name')
            .lean();
          matchingCategory = categories.find(
            (category) => slugify(category.name, { lower: true }) === categoryValue,
          );
        }
      }
      filter.category = matchingCategory ? matchingCategory._id : null;
    }

    const sortBy = req.query.sort === 'price-asc'
      ? { price: 1 }
      : req.query.sort === 'price-desc'
        ? { price: -1 }
        : { createdAt: -1 };

    // 3. Get total products after filtering
    const totalProducts = await Product.countDocuments(filter);

    // 4. Get products with pagination
    const products = await Product.find(filter)
      .populate('category', 'name slug')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    // 5. Calculate pagination info
    const totalPages = Math.ceil(totalProducts / limit);

    res.status(200).json({
      status: 'success',
      results: products.length,
      pagination: {
        totalProducts,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
      data: {
        products,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.getSpecialProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, active: true }).populate(
      'category',
    );
    if (!product) {
      return res.status(404).json({
        status: 'fail',
        message: 'Product not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: {
        product,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({
        status: 'fail',
        message: 'Product not found',
      });
    }
    res.status(200).json({
      status: 'success',
      data: {
        product,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'fail',
      message: err.message,
    });
  }
};
