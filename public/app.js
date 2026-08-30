let allCases = [];
let batchSummary = null;
let currency = "INR";
let featuredIndex = 0;
let runState = "unplayed";
let pendingTimers = [];

const EVIDENCE_DELAY = 300;
const SETTLE_AFTER_EVIDENCE = 500;
const GATE_RULE_STAGGER = 550;
const VERDICT_DELAY_AFTER_GATE = 500;
const AI_DELAY_AFTER_VERDICT = 700;
const GROUNDING_DELAY_AFTER_AI = 450;

async function loadSummary() {
  const response = await fetch("/data/summary.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`status ${response.status}`);
  }
  return response.json();
}

function formatAmount(amount) {
  if (amount === null || amount === undefined) {
    return "—";
  }
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

function renderDataSource(isLive) {
  const el = document.getElementById("data-source");
  if (isLive) {
    el.textContent = "sample data — /data/summary.json";
    el.className = "data-source is-live";
  } else {
    el.textContent = "could not load /data/summary.json";
    el.className = "data-source is-placeholder";
  }
}

function statusBadgeFor(caseItem) {
  if (caseItem.status === "error") {
    return { className: "badge badge-error", text: "Couldn't Process" };
  }
  if (caseItem.status === "pass") {
    return { className: "badge badge-pass", text: "Auto-Cleared" };
  }
  if (caseItem.stopping_rule_triggered) {
    return { className: "badge badge-stopping", text: "Stopping Rule Triggered" };
  }
  return { className: "badge badge-escalated", text: "Escalated" };
}

function gateVerdictLine(caseItem) {
  if (caseItem.status === "error") {
    return {
      className: "gate-verdict-line verdict-error",
      text: "Gate: could not complete — an external call failed before a decision was reached",
    };
  }

  const failedRule = caseItem.gate_trace.find((step) => step.result === "fail");

  if (caseItem.stopping_rule_triggered) {
    return {
      className: "gate-verdict-line verdict-stopping",
      text: `Gate: ${caseItem.gate_trace.length}/${caseItem.gate_trace.length} rules passed — stopped anyway: ${caseItem.stopping_rule_triggered}`,
    };
  }
  if (failedRule) {
    return {
      className: "gate-verdict-line verdict-fail",
      text: `Gate: FAILED — ${failedRule.reason}`,
    };
  }
  return {
    className: "gate-verdict-line verdict-pass",
    text: `Gate: PASS — all ${caseItem.gate_trace.length} rules cleared`,
  };
}

function renderEvidenceCard(sourceLabel, content) {
  return `
    <div class="evidence-card">
      <div class="evidence-source-label">${sourceLabel}</div>
      ${content}
    </div>
  `;
}

function renderOrderRecordCard(orderRecord) {
  if (!orderRecord) {
    return "";
  }
  const rows = Object.entries(orderRecord)
    .map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`)
    .join("");
  return renderEvidenceCard("Order record", `<dl class="evidence-kv">${rows}</dl>`);
}

function renderTrackingRecordCard(trackingRecord) {
  if (!trackingRecord) {
    return "";
  }
  const headerRows = `
    <dt>awb_number</dt><dd>${trackingRecord.awb_number}</dd>
    <dt>carrier</dt><dd>${trackingRecord.carrier || "(missing)"}</dd>
  `;
  const scanItems = (trackingRecord.scan_log || [])
    .map(
      (scan) => `
        <li>
          <span class="scan-ts">${scan.ts}</span>
          <span>${scan.status}${scan.note ? ` — ${scan.note}` : ""}</span>
        </li>
      `
    )
    .join("");
  return renderEvidenceCard(
    "Tracking record",
    `<dl class="evidence-kv">${headerRows}</dl><ul class="scan-log">${scanItems}</ul>`
  );
}

function renderDisputeRecordCard(disputeRecord) {
  if (!disputeRecord) {
    return "";
  }
  const rows = Object.entries(disputeRecord)
    .map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`)
    .join("");
  return renderEvidenceCard("Dispute filing", `<dl class="evidence-kv">${rows}</dl>`);
}

function renderCommsCard(commsSnippet) {
  if (!commsSnippet) {
    return "";
  }
  return renderEvidenceCard("Dispute comms", `<blockquote class="comms-quote">${commsSnippet}</blockquote>`);
}

function renderRawEvidence(rawEvidence) {
  if (!rawEvidence) {
    return `<div class="narrative-empty">No raw evidence recorded for this case.</div>`;
  }
  return `
    <div class="raw-evidence-grid">
      ${renderOrderRecordCard(rawEvidence.order_record)}
      ${renderTrackingRecordCard(rawEvidence.tracking_record)}
      ${renderDisputeRecordCard(rawEvidence.dispute_record)}
      ${renderCommsCard(rawEvidence.comms_snippet)}
    </div>
  `;
}

function renderGroundingList(groundedClaims) {
  if (!groundedClaims || groundedClaims.length === 0) {
    return "";
  }
  const items = groundedClaims
    .map(
      (entry) => `
        <li>
          <span class="grounding-claim">&ldquo;${entry.claim}&rdquo;</span>
          <span class="grounding-arrow">&rarr;</span>
          <span class="grounding-field">${entry.field}</span>
          <span class="grounding-value">${entry.value}</span>
        </li>
      `
    )
    .join("");
  return `
    <div class="grounding-heading">Per-claim grounding — every claim above, traced to its source field</div>
    <ul class="grounding-list">${items}</ul>
  `;
}

function touchpointLabel(touchpoint) {
  if (touchpoint === "narrative") {
    return "Defense narrative";
  }
  if (touchpoint === "failure_explanation") {
    return "Failure explanation";
  }
  return touchpoint;
}

function respondByLine(caseItem) {
  if (!caseItem.respond_by) {
    return "";
  }
  const respondByDate = new Date(caseItem.respond_by);
  const filedAt =
    caseItem.raw_evidence && caseItem.raw_evidence.dispute_record
      ? new Date(caseItem.raw_evidence.dispute_record.filed_at)
      : null;
  const windowNote =
    filedAt && !isNaN(filedAt.getTime())
      ? ` (${Math.round((respondByDate.getTime() - filedAt.getTime()) / (1000 * 60 * 60 * 24))} days from filing)`
      : "";
  return `<div class="respond-by-line">Respond by: <strong>${caseItem.respond_by}</strong>${windowNote}</div>`;
}

function errorMessageLine(caseItem) {
  if (caseItem.status !== "error" || !caseItem.error_message) {
    return "";
  }
  return `<div class="error-message-line">${caseItem.error_message}</div>`;
}

function renderRealOrMocked(romMap) {
  if (!romMap) {
    return "";
  }
  return `
    <div class="rom-grid">
      ${Object.entries(romMap)
        .map(([key, value]) => `<span class="rom-chip rom-${value}"><span class="rom-key">${key}</span>${value}</span>`)
        .join("")}
    </div>
  `;
}

function clearPendingTimers() {
  pendingTimers.forEach((id) => clearTimeout(id));
  pendingTimers = [];
}

function updateRunButton() {
  const button = document.getElementById("run-button");
  const hint = document.getElementById("run-hint");
  if (!button) {
    return;
  }
  if (runState === "playing") {
    button.textContent = "Playing…";
    button.disabled = true;
    hint.textContent = "Replaying this case's recorded run";
  } else if (runState === "complete") {
    button.textContent = "↻ Replay";
    button.disabled = false;
    hint.textContent = "Playback complete — click to replay";
  } else {
    button.textContent = "▶ Run";
    button.disabled = false;
    hint.textContent = "Press Run to replay this case's recorded pipeline run";
  }
}

function appendReveal(containerId, html) {
  const container = document.getElementById(containerId);
  if (!container) {
    return;
  }
  const wrapper = document.createElement("div");
  wrapper.className = "reveal-in";
  wrapper.innerHTML = html;
  container.appendChild(wrapper);
}

function buildReplaySteps(caseItem) {
  const steps = [];

  steps.push({
    delay: EVIDENCE_DELAY,
    run: () => {
      appendReveal(
        "stage-evidence-slot",
        `<div class="section-heading">Evidence arrives — as pulled from the order system, the carrier, and the dispute filing</div>${renderRawEvidence(caseItem.raw_evidence)}`
      );
    },
  });

  if (caseItem.gate_trace.length === 0) {
    steps.push({
      delay: SETTLE_AFTER_EVIDENCE,
      run: () => {
        appendReveal("stage-gate-slot", `<div class="section-heading">Gate evaluation</div>`);
      },
    });
  } else {
    steps.push({
      delay: SETTLE_AFTER_EVIDENCE,
      run: () => {
        appendReveal(
          "stage-gate-slot",
          `<div class="section-heading">Gate evaluation</div><ul class="gate-reveal-list" id="gate-reveal-list"></ul>`
        );
      },
    });
    caseItem.gate_trace.forEach((step) => {
      steps.push({
        delay: GATE_RULE_STAGGER,
        run: () => {
          const list = document.getElementById("gate-reveal-list");
          if (!list) {
            return;
          }
          const item = document.createElement("li");
          item.className = "reveal-in";
          item.innerHTML = `
            <span class="trace-result result-${step.result}">${step.result.toUpperCase()}</span>
            <span class="trace-rule">${step.rule}</span>
            ${step.reason ? `<span class="trace-reason">— ${step.reason}</span>` : ""}
          `;
          list.appendChild(item);
        },
      });
    });
  }

  steps.push({
    delay: VERDICT_DELAY_AFTER_GATE,
    run: () => {
      const badge = statusBadgeFor(caseItem);
      const badgeSlot = document.getElementById("badge-slot");
      if (badgeSlot) {
        badgeSlot.innerHTML = `<span class="${badge.className} reveal-in">${badge.text}</span>`;
      }
      const verdict = gateVerdictLine(caseItem);
      appendReveal(
        "stage-verdict-slot",
        `<div class="${verdict.className}">${verdict.text}</div>${errorMessageLine(caseItem)}${respondByLine(caseItem)}`
      );
    },
  });

  steps.push({
    delay: AI_DELAY_AFTER_VERDICT,
    run: () => {
      const aiOutput = caseItem.ai_output;
      if (!aiOutput || !aiOutput.text) {
        appendReveal(
          "stage-ai-slot",
          `<div class="section-heading">AI output</div><div class="narrative-block"><div class="narrative-empty">AI output: not applicable for this case (stopped before generation).</div></div>`
        );
        return;
      }
      appendReveal(
        "stage-ai-slot",
        `<div class="section-heading">AI output</div>
         <div class="narrative-block" id="narrative-block">
           <div class="narrative-touchpoint-tag">${touchpointLabel(aiOutput.touchpoint)}</div>
           <p class="narrative-text">${aiOutput.text}</p>
           <div id="grounding-slot"></div>
         </div>`
      );
    },
  });

  const aiOutput = caseItem.ai_output;
  if (aiOutput && aiOutput.text && aiOutput.grounded_claims && aiOutput.grounded_claims.length > 0) {
    steps.push({
      delay: GROUNDING_DELAY_AFTER_AI,
      run: () => {
        appendReveal("grounding-slot", renderGroundingList(aiOutput.grounded_claims));
      },
    });
  }

  return steps;
}

function runStagedReveal() {
  if (runState === "playing") {
    return;
  }
  clearPendingTimers();
  resetStageSlots();
  runState = "playing";
  updateRunButton();

  const caseItem = allCases[featuredIndex];
  const steps = buildReplaySteps(caseItem);

  let cumulativeDelay = 0;
  steps.forEach((step, index) => {
    cumulativeDelay += step.delay;
    const timerId = setTimeout(() => {
      step.run();
      if (index === steps.length - 1) {
        runState = "complete";
        updateRunButton();
      }
    }, cumulativeDelay);
    pendingTimers.push(timerId);
  });
}

function resetStageSlots() {
  ["stage-evidence-slot", "stage-gate-slot", "stage-verdict-slot", "stage-ai-slot"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = "";
    }
  });
  const badgeSlot = document.getElementById("badge-slot");
  if (badgeSlot) {
    badgeSlot.innerHTML = "";
  }
}

function renderFeaturedCase() {
  const caseItem = allCases[featuredIndex];
  const container = document.getElementById("featured-case");

  container.innerHTML = `
    <div class="featured-eyebrow">Featured case</div>
    <div class="featured-header">
      <div class="featured-label">${caseItem.label}</div>
      <span id="badge-slot"></span>
    </div>
    ${renderRealOrMocked(caseItem.real_or_mocked)}

    <div class="run-control">
      <button id="run-button" class="run-button">▶ Run</button>
      <span class="run-hint" id="run-hint">Press Run to replay this case's recorded pipeline run</span>
    </div>

    <div id="stage-evidence-slot"></div>
    <div id="stage-gate-slot"></div>
    <div id="stage-verdict-slot"></div>
    <div id="stage-ai-slot"></div>
  `;

  document.getElementById("run-button").addEventListener("click", () => {
    if (runState === "complete") {
      resetStageSlots();
      runState = "unplayed";
    }
    runStagedReveal();
  });
}

function renderSummaryStrip(summary) {
  const strip = document.getElementById("summary-strip");
  const stats = [
    { label: "Cases processed", value: summary.cases_processed },
    {
      label: "Pass rate",
      value:
        summary.cases_processed > 0 ? `${Math.round((summary.pass_count / summary.cases_processed) * 100)}%` : "—",
    },
    { label: "Amount auto-cleared", value: formatAmount(summary.amount_auto_cleared) },
    { label: "Escalations", value: summary.escalation_count },
  ];
  if (summary.error_count > 0) {
    stats.push({ label: "Couldn't process", value: summary.error_count });
  }

  strip.innerHTML = stats
    .map(
      (stat) => `
        <div class="stat-card">
          <div class="stat-label">${stat.label}</div>
          <div class="stat-value">${stat.value}</div>
        </div>
      `
    )
    .join("");
}

function renderCaseTable() {
  const tbody = document.getElementById("case-table-body");
  tbody.innerHTML = "";

  allCases.forEach((caseItem, index) => {
    if (index === featuredIndex) {
      return;
    }
    const badge = statusBadgeFor(caseItem);
    const row = document.createElement("tr");
    row.className = "case-row";
    row.innerHTML = `
      <td>${caseItem.label}</td>
      <td><span class="${badge.className}">${badge.text}</span></td>
      <td class="amount-cell">${formatAmount(caseItem.amount)}</td>
    `;
    row.addEventListener("click", () => selectCase(index));
    tbody.appendChild(row);
  });
}

function selectCase(index) {
  clearPendingTimers();
  featuredIndex = index;
  runState = "unplayed";
  renderFeaturedCase();
  renderCaseTable();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderAll() {
  renderFeaturedCase();
  renderSummaryStrip(batchSummary);
  renderCaseTable();
}

async function init() {
  try {
    const data = await loadSummary();
    allCases = data.cases;
    batchSummary = data.batch_summary;
    currency = batchSummary.currency || "INR";
    renderDataSource(true);
    renderAll();
  } catch (err) {
    renderDataSource(false);
    document.getElementById("featured-case").innerHTML = `
      <div class="load-error">
        Could not load /data/summary.json (${err.message}). Serve /public from a
        static server rooted at the project root — e.g. run
        <code>npm run dev</code> and open http://localhost:4001/ — opening
        index.html directly via file:// blocks this fetch.
      </div>
    `;
  }
}

init();
