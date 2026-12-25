const dotenv = require('dotenv');
dotenv.config({ path: './config.env' });
const app = require('./app');
const connectDatabase = require('./utils/connectDatabase');

process.on('uncaughtException', (err) => {
  console.log('UNCAUGHT EXCEPTION! Shutting down...');
  console.log(err.name, err.message);
  process.exit(1);
});

const port = process.env.PORT || 9000;
let server;

connectDatabase()
  .then(() => {
    console.log('DB connection successful');
    server = app.listen(port, () => {
      console.log(`Server is running on port ${port}...`);
    });
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });

process.on('unhandledRejection', (err) => {
  console.log('UNHANDLED REJECTION! Shutting down...');
  console.log(err.name, err.message);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});
