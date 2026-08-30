let allCases = [];
let batchSummary = null;
let currency = "INR";
let featuredIndex = 0;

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

function renderAiOutput(aiOutput) {
  if (!aiOutput || !aiOutput.text) {
    return `<div class="narrative-block"><div class="narrative-empty">AI output: not applicable for this case (stopped before generation).</div></div>`;
  }
  return `
    <div class="narrative-block">
      <div class="narrative-touchpoint-tag">${touchpointLabel(aiOutput.touchpoint)}</div>
      <p class="narrative-text">${aiOutput.text}</p>
      ${renderGroundingList(aiOutput.grounded_claims)}
    </div>
  `;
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

function respondByLine(caseItem) {
  if (!caseItem.respond_by) {
    return "";
  }
  const respondByDate = new Date(caseItem.respond_by);
  const filedAt = caseItem.raw_evidence && caseItem.raw_evidence.dispute_record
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

function renderFeaturedCase() {
  const caseItem = allCases[featuredIndex];
  const container = document.getElementById("featured-case");
  const badge = statusBadgeFor(caseItem);
  const verdict = gateVerdictLine(caseItem);

  container.innerHTML = `
    <div class="featured-eyebrow">Featured case</div>
    <div class="featured-header">
      <div class="featured-label">${caseItem.label}</div>
      <span class="${badge.className}">${badge.text}</span>
    </div>
    <div class="${verdict.className}">${verdict.text}</div>
    ${errorMessageLine(caseItem)}
    ${respondByLine(caseItem)}

    <div class="section-heading">Raw evidence — as pulled from the order system, the carrier, and the dispute filing</div>
    ${renderRawEvidence(caseItem.raw_evidence)}

    <div class="section-heading">AI output</div>
    ${renderAiOutput(caseItem.ai_output)}

    ${renderRealOrMocked(caseItem.real_or_mocked)}
  `;
}

function renderSummaryStrip(batchSummary) {
  const strip = document.getElementById("summary-strip");
  const stats = [
    { label: "Cases processed", value: batchSummary.cases_processed },
    {
      label: "Pass rate",
      value:
        batchSummary.cases_processed > 0
          ? `${Math.round((batchSummary.pass_count / batchSummary.cases_processed) * 100)}%`
          : "—",
    },
    { label: "Amount auto-cleared", value: formatAmount(batchSummary.amount_auto_cleared) },
    { label: "Escalations", value: batchSummary.escalation_count },
  ];
  if (batchSummary.error_count > 0) {
    stats.push({ label: "Couldn't process", value: batchSummary.error_count });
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
    row.addEventListener("click", () => {
      featuredIndex = index;
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    tbody.appendChild(row);
  });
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
