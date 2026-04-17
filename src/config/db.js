const mysql = require("mysql2/promise");

const dbName = process.env.DB_NAME || "steady_sidejob";
const isProduction = process.env.NODE_ENV === "production";

function pickEnv(name, fallback) {
  const value = process.env[name];
  return value === undefined || value === null || value === "" ? fallback : value;
}

function ensureRequiredConfig() {
  const required = ["DB_HOST", "DB_USER", "DB_PASSWORD"];
  const missing = required.filter((name) => !process.env[name]);

  if (isProduction && missing.length) {
    throw new Error(`Missing required database env vars: ${missing.join(", ")}`);
  }
}

const baseConfig = {
  host: pickEnv("DB_HOST", "127.0.0.1"),
  port: Number(pickEnv("DB_PORT", 3306)),
  user: pickEnv("DB_USER", "root"),
  password: pickEnv("DB_PASSWORD", isProduction ? undefined : "Ufsoft123"),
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
