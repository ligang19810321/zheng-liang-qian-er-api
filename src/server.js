const express = require("express");
const { createPool, baseConfig, dbName } = require("./config/db");
const { recommendSidejobs } = require("./services/recommendationService");
const { getPlanTemplate, buildAdvice } = require("./services/planService");

function createApp(pool) {
  const app = express();

  app.use(express.json());
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Content-Type,X-WX-SERVICE");
    res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  function ok(res, data, message = "ok") {
    res.json({ code: 0, data, message });
  }

  function fail(res, message, code = 1, status = 400) {
    res.status(status).json({ code, message, data: null });
  }

  async function getOrCreateUser(openId, userType = "worker") {
    const [rows] = await pool.query("SELECT * FROM users WHERE open_id = ?", [openId]);
    if (rows.length) return rows[0];

    const [result] = await pool.query("INSERT INTO users (open_id, user_type) VALUES (?, ?)", [openId, userType]);
    const [createdRows] = await pool.query("SELECT * FROM users WHERE id = ?", [result.insertId]);
    return createdRows[0];
  }

  app.get("/api/health", async (req, res) => {
    const [rows] = await pool.query("SELECT 1 AS alive");
    ok(res, rows[0]);
  });

  app.post("/api/assessment/submit", async (req, res) => {
    try {
      const payload = req.body;
      if (!payload.openId) return fail(res, "openId is required");

      const user = await getOrCreateUser(payload.openId, payload.userType || "worker");
      const recommendation = recommendSidejobs(payload);
      const topResult = recommendation.recommendations[0];

      const [result] = await pool.query(
        `INSERT INTO assessments
          (user_id, daily_time, skill_level, specific_skill, accept_camera, accept_sales, income_goal, risk_level, result_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id,
          payload.dailyTime,
          payload.skillLevel,
          payload.specificSkill || "",
          payload.acceptCamera ? 1 : 0,
          payload.acceptSales ? 1 : 0,
          payload.incomeGoal,
          payload.riskLevel,
          topResult.code
        ]
      );

      ok(res, {
        assessmentId: result.insertId,
        recommendations: recommendation.recommendations,
        unrecommended: recommendation.unrecommended
      });
    } catch (error) {
      fail(res, error.message, 1, 500);
    }
  });

  app.get("/api/sidejob/detail", async (req, res) => {
    try {
      const code = req.query.code;
      if (!code) return fail(res, "code is required");

      const [rows] = await pool.query(
        `SELECT code, name, category, track, description,
                suitable_for AS suitableFor,
                risk_notice AS riskNotice,
                income_expectation AS incomeExpectation,
                difficulty,
                time_level AS timeLevel,
                start_cost AS startCost
         FROM sidejob_templates
         WHERE code = ? AND status = 1`,
        [code]
      );

      if (!rows.length) return fail(res, "sidejob not found", 1, 404);
      ok(res, rows[0]);
    } catch (error) {
      fail(res, error.message, 1, 500);
    }
  });

  app.post("/api/plan/generate", async (req, res) => {
    const connection = await pool.getConnection();

    try {
      const { openId, assessmentId, sidejobCode } = req.body;
      if (!openId || !assessmentId || !sidejobCode) {
        return fail(res, "openId, assessmentId and sidejobCode are required");
      }

      const user = await getOrCreateUser(openId);
      const template = getPlanTemplate(sidejobCode);
      if (!template.length) return fail(res, "plan template not found", 1, 404);

      await connection.beginTransaction();

      const [[detail]] = await connection.query("SELECT name FROM sidejob_templates WHERE code = ?", [sidejobCode]);
      const title = `${detail.name} 7 Day Plan`;

      const [planResult] = await connection.query(
        `INSERT INTO plans (user_id, assessment_id, sidejob_code, title, status, current_day)
         VALUES (?, ?, ?, ?, 'active', 1)`,
        [user.id, assessmentId, sidejobCode, title]
      );

      for (const task of template) {
        await connection.query(
          `INSERT INTO plan_tasks (plan_id, day_no, task_title, task_desc, task_steps, status)
           VALUES (?, ?, ?, ?, ?, 'pending')`,
          [planResult.insertId, task.dayNo, task.taskTitle, task.taskDesc, JSON.stringify(task.taskSteps)]
        );
      }

      await connection.commit();

      const [taskRows] = await connection.query(
        `SELECT id AS taskId, day_no AS dayNo, task_title AS taskTitle, task_desc AS taskDesc, status
         FROM plan_tasks WHERE plan_id = ? ORDER BY day_no ASC`,
        [planResult.insertId]
      );

      ok(res, {
        planId: planResult.insertId,
        title,
        currentDay: 1,
        tasks: taskRows
      });
    } catch (error) {
      await connection.rollback();
      fail(res, error.message, 1, 500);
    } finally {
      connection.release();
    }
  });

  app.get("/api/plan/detail", async (req, res) => {
    try {
      const planId = Number(req.query.planId);
      if (!planId) return fail(res, "planId is required");

      const [planRows] = await pool.query(
        "SELECT id AS planId, title, current_day AS currentDay, status FROM plans WHERE id = ?",
        [planId]
      );
      if (!planRows.length) return fail(res, "plan not found", 1, 404);

      const [taskRows] = await pool.query(
        `SELECT id AS taskId, day_no AS dayNo, task_title AS taskTitle,
                task_desc AS taskDesc, task_steps AS taskSteps, status
         FROM plan_tasks WHERE plan_id = ? ORDER BY day_no ASC`,
        [planId]
      );

      ok(res, {
        ...planRows[0],
        tasks: taskRows.map((item) => ({
          ...item,
          taskSteps: JSON.parse(item.taskSteps)
        }))
      });
    } catch (error) {
      fail(res, error.message, 1, 500);
    }
  });

  app.post("/api/checkin/submit", async (req, res) => {
    const connection = await pool.getConnection();

    try {
      const { openId, planId, taskId, status, note = "" } = req.body;
      if (!openId || !planId || !taskId || !status) {
        return fail(res, "openId, planId, taskId and status are required");
      }

      const user = await getOrCreateUser(openId);
      await connection.beginTransaction();

      await connection.query(
        "INSERT INTO checkins (plan_id, task_id, user_id, status, note) VALUES (?, ?, ?, ?, ?)",
        [planId, taskId, user.id, status, note]
      );

      const taskStatus = status === "done" ? "done" : status === "skipped" ? "skipped" : "pending";
      await connection.query("UPDATE plan_tasks SET status = ? WHERE id = ?", [taskStatus, taskId]);

      const [[task]] = await connection.query("SELECT day_no AS dayNo FROM plan_tasks WHERE id = ?", [taskId]);
      const nextDay = status === "done" ? task.dayNo + 1 : task.dayNo;

      await connection.query(
        "UPDATE plans SET current_day = ?, status = ? WHERE id = ?",
        [Math.min(nextDay, 7), nextDay > 7 ? "completed" : "active", planId]
      );

      await connection.commit();

      ok(res, {
        nextDay: nextDay > 7 ? 7 : nextDay,
        advice: buildAdvice(status, task.dayNo, 7)
      });
    } catch (error) {
      await connection.rollback();
      fail(res, error.message, 1, 500);
    } finally {
      connection.release();
    }
  });

  app.get("/api/progress/current", async (req, res) => {
    try {
      const openId = req.query.openId;
      if (!openId) return fail(res, "openId is required");

      const [userRows] = await pool.query("SELECT id FROM users WHERE open_id = ?", [openId]);
      if (!userRows.length) return ok(res, null);

      const userId = userRows[0].id;
      const [planRows] = await pool.query(
        `SELECT id AS planId, sidejob_code AS sidejobCode, current_day AS currentDay, status
         FROM plans WHERE user_id = ? ORDER BY id DESC LIMIT 1`,
        [userId]
      );
      if (!planRows.length) return ok(res, null);

      const plan = planRows[0];
      const [completedRows] = await pool.query(
        "SELECT COUNT(*) AS completedDays FROM plan_tasks WHERE plan_id = ? AND status = 'done'",
        [plan.planId]
      );
      const [todayRows] = await pool.query(
        `SELECT id AS taskId, day_no AS dayNo, task_title AS taskTitle
         FROM plan_tasks WHERE plan_id = ? AND day_no = ? LIMIT 1`,
        [plan.planId, Math.min(plan.currentDay, 7)]
      );

      ok(res, {
        planId: plan.planId,
        sidejobCode: plan.sidejobCode,
        completedDays: completedRows[0].completedDays,
        continuousDays: completedRows[0].completedDays,
        todayTask: todayRows[0] || null
      });
    } catch (error) {
      fail(res, error.message, 1, 500);
    }
  });

  app.get("/api/risk-guide", async (req, res) => {
    ok(res, {
      items: [
        "Projects that require training fees, franchise fees, or agency fees upfront should be treated as high risk.",
        "Do not pick projects that promise quick profit or guaranteed daily cash as a beginner.",
        "Exclude any project related to fake orders, grey-market fulfillment, or copyright infringement.",
        "In the first month, prioritize low-inventory, low-advance-cost directions with verifiable feedback."
      ]
    });
  });

  return app;
}

async function startServer() {
  const pool = createPool(true);
  const app = createApp(pool);
  const port = Number(process.env.PORT || process.env.WX_CLOUDRUN_PORT || 3000);

  await pool.query("SELECT 1 AS alive");

  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`zheng-liang-qian-er backend running at http://0.0.0.0:${port}`);
      resolve(server);
    });

    server.on("error", (error) => {
      pool.end().catch(() => {});
      reject(error);
    });
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    const isAuthError = error && (error.code === "ER_ACCESS_DENIED_ERROR" || error.name === "SequelizeAccessDeniedError");

    if (isAuthError) {
      console.error(
        [
          "Database connection failed: access denied.",
          `host=${baseConfig.host}`,
          `user=${baseConfig.user}`,
          `database=${dbName}`,
          "Check DB_HOST/DB_PORT/DB_USER/DB_PASSWORD, and make sure this cloud service IP is allowed by MySQL."
        ].join(" ")
      );
    } else {
      console.error("Server bootstrap failed:", error.message);
    }

    process.exit(1);
  });
}

module.exports = {
  createApp,
  startServer
};
