import "dotenv/config";
import * as path from "path";
import express from "express";
import { runPipeline } from "./pipeline";

const app = express();
app.use(express.json());

app.use(express.static(path.join(__dirname, "../public")));
app.use("/data", express.static(path.join(__dirname, "../data")));

app.post("/webhook/dispute", async (_req, res) => {
  try {
    const decision = await runPipeline();
    res.json(decision);
  } catch (err) {
    console.error("[pipeline] crashed:", err);
    res.status(500).json({ error: "pipeline_failed" });
  }
});

const port = process.env.PORT ? Number(process.env.PORT) : 4001;
app.listen(port, () => {
  console.log(`Chargeback Copilot listening on :${port}`);
  console.log(`Ops Console: http://localhost:${port}/`);
});
