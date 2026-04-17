const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { baseConfig, dbName, ensureRequiredConfig } = require("../config/db");
const { sidejobs } = require("../data/sidejobs");

async function run() {
  ensureRequiredConfig();

  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  const statements = schemaSql
    .split(/;\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const connection = await mysql.createConnection(baseConfig);

  try {
    for (const statement of statements) {
      await connection.query(statement);
    }

    await connection.query(`USE \`${dbName}\``);

    for (const item of sidejobs) {
      await connection.query(
        `INSERT INTO sidejob_templates
          (code, name, category, track, description, suitable_for, risk_notice,
           income_expectation, difficulty, time_level, start_cost, publish_status, icon, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          item.code,
          item.name,
          item.category,
          item.track,
          item.description,
          item.suitableFor,
          item.riskNotice,
          item.incomeExpectation,
          item.difficulty,
          item.timeLevel,
          item.startCost,
          item.publishStatus,
          item.icon
        ]
      );
    }

    console.log(`Database ${dbName} initialized successfully with ${sidejobs.length} sidejobs.`);
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error("Database initialization failed:", error.message);
  process.exit(1);
});
