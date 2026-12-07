import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { q } from "./db.js";
import { attachSession } from "./auth.js";
import { authRoutes, bootstrapRoutes, metaRoutes } from "./routes-auth.js";
import { adminRoutes } from "./admin.js";
import { attendanceRoutes } from "./attendance.js";
import { gradeRoutes } from "./grades.js";
import { learningRoutes } from "./learning.js";
import { financeRoutes } from "./finance.js";
import { dashboardRoutes } from "./dashboard.js";
import { analyticsRoutes, aiRoutes } from "./analytics.js";
import { buildResourceRouter } from "./resources.js";
import { seedIfEmpty } from "./seed.js";

const dir = path.dirname(new URL(import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8000);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});
app.use(attachSession);

app.get("/api/health", async (req, res) => {
  try {
    await q("SELECT 1");
    res.json({ ok: true, service: "smart-school-api" });
  } catch {
    res.status(503).json({ ok: false, error: "database unavailable" });
  }
});

authRoutes(app);
bootstrapRoutes(app);
metaRoutes(app);
adminRoutes(app);
attendanceRoutes(app);
gradeRoutes(app);
learningRoutes(app);
financeRoutes(app);
dashboardRoutes(app);
analyticsRoutes(app);
aiRoutes(app);

const resources = express.Router();
buildResourceRouter(resources);
app.use("/api", resources);

app.use((req, res) => res.status(404).json({ error: "مسیر یافت نشد." }));
app.use((error, req, res, _next) => {
  console.error(error);
  if (error?.code === "23505") return res.status(409).json({ error: "این رکورد قبلاً ثبت شده است." });
  if (error?.code === "23503") return res.status(400).json({ error: "ارجاع نامعتبر به رکورد دیگر." });
  res.status(500).json({ error: "خطای سرور. دوباره تلاش کنید." });
});

async function start(attempt = 0) {
  try {
    const schema = (await import("node:fs")).readFileSync(path.join(dir, "schema.sql"), "utf8");
    await q(schema);
    await seedIfEmpty();
    app.listen(PORT, "0.0.0.0", () => console.log(`smart-school api listening on :${PORT}`));
  } catch (error) {
    console.error("startup error:", error.message);
    if (attempt < 20) return setTimeout(() => start(attempt + 1), 2000);
    process.exit(1);
  }
}

start();
