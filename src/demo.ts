import "dotenv/config";
import { runPipeline } from "./pipeline";

runPipeline()
  .then((decision) => {
    console.log("[demo] final decision:", decision);
  })
  .catch((err) => {
    console.error("[demo] pipeline crashed:", err);
    process.exit(1);
  });
