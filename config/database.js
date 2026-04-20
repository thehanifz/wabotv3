const { Sequelize } = require('sequelize');
require('dotenv').config();

// Konfigurasi baru untuk PostgreSQL
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    logging: false, // Tetap nonaktifkan logging SQL di produksi
    dialectOptions: {
      // Opsi tambahan jika Anda menggunakan SSL (opsional, tergantung provider DB)
      // ssl: {
      //   require: true,
      //   rejectUnauthorized: false 
      // }
    }
  }
);

module.exports = sequelize;