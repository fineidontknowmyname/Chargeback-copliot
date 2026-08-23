import express from "express";
import { runPipeline } from "./pipeline";

const app = express();
app.use(express.json());

app.post("/webhook/dispute", async (_req, res) => {
  const decision = await runPipeline();
  res.json(decision);
});

const port = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(port, () => {
  console.log(`Chargeback Copilot listening on :${port}`);
});
