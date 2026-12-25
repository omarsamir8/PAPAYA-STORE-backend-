const BlogPost = require('../Models/BlogPost');
const slugify = require('slugify');
const cloudinary = require('../utils/cloudinary');
const fs = require('fs/promises');

async function uploadImage(file) {
  try {
    const image = await cloudinary.uploader.upload(file.path, { folder: 'papaya/blog' });
    return image.secure_url;
  } finally {
    await fs.unlink(file.path).catch(() => {});
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function postFields(body) {
  const fields = {};
  for (const key of ['title', 'excerpt', 'content', 'category', 'image', 'status']) {
    if (body[key] !== undefined) fields[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
  }
  if (body.featured !== undefined) fields.featured = body.featured === true || body.featured === 'true';
  if (body.title !== undefined) {
    fields.slug = slugify(String(body.title), { lower: true, strict: true });
  }
  return fields;
}

exports.listPublic = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const filter = { status: 'published' };
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.search) {
      const term = escapeRegex(String(req.query.search).trim());
      filter.$or = [
        { title: { $regex: term, $options: 'i' } },
        { excerpt: { $regex: term, $options: 'i' } },
        { content: { $regex: term, $options: 'i' } },
      ];
    }
    const [posts, total] = await Promise.all([
      BlogPost.find(filter).sort({ featured: -1, publishedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      BlogPost.countDocuments(filter),
    ]);
    res.status(200).json({ status: 'success', results: posts.length, pagination: { page, limit, total, pages: Math.ceil(total / limit) }, data: { posts } });
  } catch (error) { next(error); }
};

exports.getPublicPost = async (req, res, next) => {
  try {
    const post = await BlogPost.findOne({ slug: req.params.slug, status: 'published' });
    if (!post) return res.status(404).json({ status: 'fail', message: 'Blog post not found.' });
    res.status(200).json({ status: 'success', data: { post } });
  } catch (error) { next(error); }
};

exports.listAdmin = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const filter = {};
    if (req.query.status && ['draft', 'published'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const term = escapeRegex(String(req.query.search).trim());
      filter.$or = ['title', 'excerpt', 'category'].map((field) => ({ [field]: { $regex: term, $options: 'i' } }));
    }
    const [posts, total] = await Promise.all([
      BlogPost.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      BlogPost.countDocuments(filter),
    ]);
    res.status(200).json({ status: 'success', results: posts.length, pagination: { page, limit, total, pages: Math.ceil(total / limit) }, data: { posts } });
  } catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  try {
    const fields = postFields(req.body);
    if (req.file) {
      fields.image = await uploadImage(req.file);
    }
    if (!fields.slug) fields.slug = slugify(String(fields.title || ''), { lower: true, strict: true });
    if (fields.status === 'published') fields.publishedAt = new Date();
    const post = await BlogPost.create(fields);
    res.status(201).json({ status: 'success', data: { post } });
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  try {
    const updates = postFields(req.body);
    if (req.file) {
      updates.image = await uploadImage(req.file);
    }
    if (updates.status === 'published') {
      const current = await BlogPost.findById(req.params.id).select('publishedAt');
      if (!current) return res.status(404).json({ status: 'fail', message: 'Blog post not found.' });
      updates.publishedAt = current.publishedAt || new Date();
    }
    if (updates.status === 'draft') updates.publishedAt = null;
    const post = await BlogPost.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!post) return res.status(404).json({ status: 'fail', message: 'Blog post not found.' });
    res.status(200).json({ status: 'success', data: { post } });
  } catch (error) { next(error); }
};

exports.remove = async (req, res, next) => {
  try {
    const post = await BlogPost.findByIdAndDelete(req.params.id);
    if (!post) return res.status(404).json({ status: 'fail', message: 'Blog post not found.' });
    res.status(200).json({ status: 'success', data: { post } });
  } catch (error) { next(error); }
};
