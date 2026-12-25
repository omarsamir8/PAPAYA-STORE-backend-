// 1)importing modules
const express = require('express');
const app = express();
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const hpp = require('hpp');
const AppError = require('./utils/appError');
const connectDatabase = require('./utils/connectDatabase');

// CORS must run before security headers, rate limiting, and routes so browser
// preflight requests and error responses carry the appropriate CORS headers.
const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set(['http://localhost:3000', ...configuredOrigins]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin.replace(/\/$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  );
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Routes
const authRoutes = require('./Routes/authRouter');
const categoryRoutes = require('./Routes/categoryRoutes');
const productRoutes = require('./Routes/productRoutes');
const userRoutes = require('./Routes/userRoutes');
const reviewRoutes = require('./Routes/reviewRoutes');
const inventoryRoutes = require('./Routes/inventoryRoutes');
const couponRoutes = require('./Routes/couponRoutes');
const cartRoutes = require('./Routes/cartRoutes');
const orderRoutes = require('./Routes/orderRoutes');
const dashboardRoutes = require('./Routes/dashboardRoutes');
const publicRoutes = require('./Routes/publicRoutes');
const blogRoutes = require('./Routes/blogRoutes');
const contactMessageRoutes = require('./Routes/contactMessageRoutes');
const newsletterRoutes = require('./Routes/newsletterRoutes');
// 2)GLOBAL MIDDLEWARES
// Set security HTTP headers
app.use(helmet());

// Development logging
console.log(process.env.NODE_ENV, process.env.PORT);
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// limit Reqest from same api
const limiter = rateLimit({
  max: 1000,
  windowMs: 60 * 60 * 1000,
  message: 'Too many request from this IP,please try again in an hour',
});
app.use('/api', limiter);

// body parser, reading data from body into req.body
app.use(express.json({ limit: '10kb' }));

// Vercel loads the exported Express app directly, so database initialization
// must happen in the request path instead of relying only on server.js.
app.use('/api', async (req, res, next) => {
  await connectDatabase();
  next();
});

// Data sanitization against NoSQL query injection (Express 5 compatible).
// express-mongo-sanitize 2.x assigns to req.query, which is read-only in Express 5.
app.use((req, res, next) => {
  const sanitize = (value) => {
    if (Array.isArray(value)) {
      value.forEach(sanitize);
    } else if (value && typeof value === 'object') {
      Object.keys(value).forEach((key) => {
        if (key.startsWith('$') || key.includes('.')) {
          delete value[key];
        } else {
          sanitize(value[key]);
        }
      });
    }
  };

  sanitize(req.body);
  sanitize(req.params);
  sanitize(req.headers);
  sanitize(req.query);
  next();
});

// Data sanitization against HTTP Parameter Pollution
app.use(
  hpp({
    whitelist: ['duration', 'ratingsAverage', 'ratingsQuantity', 'price'],
  }),
);

// serving static files
app.use(express.static(`${__dirname}/public`));

// testing middleware
app.use((req, res, next) => {
  req.requestTime = new Date().toISOString();
  next();
});

// 3)routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/category', categoryRoutes);
app.use('/api/v1/product', productRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/inventory', inventoryRoutes);
app.use('/api/v1/coupons', couponRoutes);
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/blog', blogRoutes);
app.use('/api/v1/contact/messages', contactMessageRoutes);
app.use('/api/v1/newsletter', newsletterRoutes);
app.use('/api/v1', publicRoutes);

app.use((req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server`, 404));
});

// 4)strat the server
module.exports = app;
