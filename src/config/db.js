const mysql = require("mysql2/promise");

const dbName = process.env.DB_NAME || "steady_sidejob";
const isProduction = process.env.NODE_ENV === "production";
const mysqlAddress = process.env.MYSQL_ADDRESS || "";
const [mysqlHostFromAddress, mysqlPortFromAddress] = mysqlAddress.split(":");

function pickEnv(name, fallback) {
  const value = process.env[name];
  return value === undefined || value === null || value === "" ? fallback : value;
}

function ensureRequiredConfig() {
  const missing = [];

  if (!process.env.DB_HOST && !mysqlHostFromAddress) missing.push("DB_HOST or MYSQL_ADDRESS");
  if (!process.env.DB_USER && !process.env.MYSQL_USERNAME) missing.push("DB_USER or MYSQL_USERNAME");
  if (!process.env.DB_PASSWORD && !process.env.MYSQL_PASSWORD) missing.push("DB_PASSWORD or MYSQL_PASSWORD");

  if (isProduction && missing.length) {
    throw new Error(`Missing required database env vars: ${missing.join(", ")}`);
  }
}

const baseConfig = {
  host: pickEnv("DB_HOST", mysqlHostFromAddress || "10.35.104.83"),
  port: Number(pickEnv("DB_PORT", mysqlPortFromAddress || 3306)),
  user: pickEnv("DB_USER", process.env.MYSQL_USERNAME || "root"),
  password: pickEnv("DB_PASSWORD", process.env.MYSQL_PASSWORD || (isProduction ? undefined : "Ufsoft123")),
  charset: "utf8mb4"
};

function createPool(withDatabase = true) {
  ensureRequiredConfig();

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
  createPool,
  ensureRequiredConfig
};
