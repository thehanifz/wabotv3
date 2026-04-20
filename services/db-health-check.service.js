const { exec } = require('child_process');
const { promisify } = require('util');
const { Pool } = require('pg');
const logger = require('../config/logger');

const execAsync = promisify(exec);

/**
 * Fungsi untuk memeriksa apakah Docker daemon aktif
 */
async function isDockerActive() {
  try {
    const { stdout } = await execAsync('docker info > /dev/null 2>&1 && echo "active" || echo "inactive"');
    return stdout.trim() === 'active';
  } catch (error) {
    logger.warn('Docker daemon tidak aktif atau tidak ditemukan:', error.message);
    return false;
  }
}

/**
 * Fungsi untuk memeriksa apakah container postgres-global sedang berjalan
 */
async function isPostgresContainerRunning(containerName = 'postgres-global') {
  try {
    const { stdout } = await execAsync(`docker ps --filter "name=${containerName}" --filter "status=running" --format "{{.Names}}"`);
    return stdout.trim() === containerName;
  } catch (error) {
    logger.warn(`Container ${containerName} tidak ditemukan atau tidak berjalan:`, error.message);
    return false;
  }
}

/**
 * Fungsi untuk memeriksa apakah database PostgreSQL siap menerima koneksi
 */
async function isDatabaseReady(host, port, user, password, database) {
  const pool = new Pool({
    host,
    port,
    user,
    password,
    database,
    connectionTimeoutMillis: 5000, // Timeout 5 detik
  });

  try {
    const client = await pool.connect();
    client.release();
    logger.info('Koneksi ke database berhasil');
    return true;
  } catch (error) {
    logger.warn('Database belum siap menerima koneksi:', error.message);
    return false;
  } finally {
    await pool.end();
  }
}

/**
 * Fungsi utama untuk memeriksa kesiapan database secara menyeluruh
 */
async function waitForDatabaseReady(maxRetries = 30, interval = 2000) {
  logger.info('Memeriksa kesiapan database...');
  
  let retries = 0;
  
  while (retries < maxRetries) {
    // Periksa apakah Docker aktif
    if (!(await isDockerActive())) {
      logger.warn('Docker daemon tidak aktif, menunggu...');
      retries++;
      await new Promise(resolve => setTimeout(resolve, interval));
      continue;
    }
    
    // Periksa apakah container berjalan
    if (!(await isPostgresContainerRunning())) {
      logger.warn('Container postgres-global tidak berjalan, menunggu...');
      retries++;
      await new Promise(resolve => setTimeout(resolve, interval));
      continue;
    }
    
    // Periksa apakah database siap menerima koneksi
    const dbConfig = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };
    
    if (await isDatabaseReady(dbConfig.host, dbConfig.port, dbConfig.user, dbConfig.password, dbConfig.database)) {
      logger.info('Database siap menerima koneksi!');
      return true;
    }
    
    logger.warn(`Database belum siap, percobaan ke-${retries + 1}/${maxRetries}...`);
    retries++;
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  
  logger.error('Waktu tunggu maksimum tercapai, database tidak siap.');
  return false;
}

module.exports = {
  isDockerActive,
  isPostgresContainerRunning,
  isDatabaseReady,
  waitForDatabaseReady
};