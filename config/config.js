require('dotenv').config();

module.exports = {
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/mydns',
    PORT: parseInt(process.env.PORT) || 53,
    DEFAULT_TTL: parseInt(process.env.DEFAULT_TTL) || 300
};
