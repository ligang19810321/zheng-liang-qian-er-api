const mysql = require("mysql2/promise");

const dbName = process.env.DB_NAME || "steady_sidejob";

const baseConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "Ufsoft123",
  charset: "utf8mb4"
};

function createPool(withDatabase = true) {
  return mysql.createPool({
    ...baseConfig,
    database: withDatabase ? dbName : undefined,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_LIMIT || 10)
  });
}

module.exports = {
  baseConfig,
  dbName,
  createPool
};
