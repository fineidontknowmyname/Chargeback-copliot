const PLACEHOLDER_SUMMARY = {
  run_id: "placeholder-run-001",
  generated_at: "2026-08-23T00:00:00.000Z",
  batch_summary: {
    cases_processed: 5,
    pass_count: 2,
    fail_count: 0,
    escalation_count: 3,
    amount_auto_cleared: 2298,
    currency: "INR",
  },
  cases: [
    {
      case_id: "case_clean_001",
      label: "Clean pass — order_stub_001",
      status: "pass",
      amount: 1499,
      gate_trace: [
        { rule: "delivery timing", result: "pass", reason: null },
        { rule: "tracking ID match", result: "pass", reason: null },
        { rule: "required fields", result: "pass", reason: null },
      ],
      stopping_rule_triggered: null,
      ai_output: {
        touchpoint: "narrative",
        text: "The item for Order ID order_stub_001 was delivered on 2026-08-15T09:00:00.000Z, prior to the dispute being filed, verifiable via tracking ID TRACK_STUB_001.",
        source_fields: ["orderId", "trackingId", "carrier", "deliveryTs", "proofOfDeliveryUrl"],
      },
      real_or_mocked: {
        dispute_event: "mocked",
        evidence_source: "mocked",
        gate: "real",
        ai_output: "real",
        razorpay_call: "real",
      },
    },
    {
      case_id: "case_x_001",
      label: "X's case — delivery postdates dispute",
      status: "escalated",
      amount: 2199,
      gate_trace: [
        {
          rule: "delivery timing",
          result: "fail",
          reason: "delivery postdates dispute: delivered 2026-08-15T09:00:00.000Z, dispute filed 2026-08-10T10:00:00.000Z",
        },
        { rule: "tracking ID match", result: "pass", reason: null },
        { rule: "required fields", result: "pass", reason: null },
      ],
      stopping_rule_triggered: null,
      ai_output: {
        touchpoint: "failure_explanation",
        text: "This defense failed the delivery-timing rule: the recorded delivery date is after the dispute was filed, which contradicts the claim of on-time delivery.",
        source_fields: ["gateFailureReasons"],
      },
      real_or_mocked: {
        dispute_event: "mocked",
        evidence_source: "mocked",
        gate: "real",
        ai_output: "real",
        razorpay_call: "stubbed",
      },
    },
    {
      case_id: "case_trackmismatch_001",
      label: "Tracking ID mismatch",
      status: "escalated",
      amount: 1299,
      gate_trace: [
        { rule: "delivery timing", result: "pass", reason: null },
        {
          rule: "tracking ID match",
          result: "fail",
          reason: "tracking ID mismatch: evidence has TRACK_WRONG_SCAN_001, order has TRACK_MISMATCH_001",
        },
        { rule: "required fields", result: "pass", reason: null },
      ],
      stopping_rule_triggered: null,
      ai_output: {
        touchpoint: "failure_explanation",
        text: "The tracking ID on the delivery scan does not match the tracking ID recorded against this order, so the evidence could not be auto-cleared.",
        source_fields: ["gateFailureReasons"],
      },
      real_or_mocked: {
        dispute_event: "mocked",
        evidence_source: "mocked",
        gate: "real",
        ai_output: "real",
        razorpay_call: "stubbed",
      },
    },
    {
      case_id: "case_conflict_001",
      label: "Conflicting evidence across sources",
      status: "escalated",
      amount: 4999,
      gate_trace: [
        { rule: "delivery timing", result: "pass", reason: null },
        { rule: "tracking ID match", result: "pass", reason: null },
        { rule: "required fields", result: "pass", reason: null },
      ],
      stopping_rule_triggered:
        "conflicting evidence: dispute reports tracking ID TRACK_BANK_CLAIMS_DIFFERENT_001, order DB has TRACK_CONFLICT_001",
      ai_output: {
        touchpoint: null,
        text: null,
        source_fields: [],
      },
      real_or_mocked: {
        dispute_event: "mocked",
        evidence_source: "mocked",
        gate: "real",
        ai_output: "not_yet_built",
        razorpay_call: "stubbed",
      },
    },
    {
      case_id: "case_pending_ai_001",
      label: "Clean pass — AI touchpoint not yet built for this case",
      status: "pass",
      amount: 799,
      gate_trace: [
        { rule: "delivery timing", result: "pass", reason: null },
        { rule: "tracking ID match", result: "pass", reason: null },
        { rule: "required fields", result: "pass", reason: null },
      ],
      stopping_rule_triggered: null,
      ai_output: {
        touchpoint: null,
        text: null,
        source_fields: [],
      },
      real_or_mocked: {
        dispute_event: "mocked",
        evidence_source: "mocked",
        gate: "real",
        ai_output: "not_yet_built",
        razorpay_call: "stubbed",
      },
    },
  ],
};

async function loadSummary() {
  try {
    const response = await fetch("/data/summary.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`status ${response.status}`);
    }
    const data = await response.json();
    return { data, isPlaceholder: false };
  } catch (err) {
    return { data: PLACEHOLDER_SUMMARY, isPlaceholder: true };
  }
}

function formatAmount(amount, currency) {
  if (amount === null || amount === undefined) {
    return "—";
  }
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${amount.toLocaleString("en-IN")}`;
}

function renderDataSource(isPlaceholder) {
  const el = document.getElementById("data-source");
  if (isPlaceholder) {
    el.textContent = "placeholder data — /data/summary.json not found";
    el.className = "data-source is-placeholder";
  } else {
    el.textContent = "live data — /data/summary.json";
    el.className = "data-source is-live";
  }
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
    { label: "Amount auto-cleared", value: formatAmount(batchSummary.amount_auto_cleared, batchSummary.currency) },
    { label: "Escalations", value: batchSummary.escalation_count },
  ];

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

function statusBadgeFor(caseItem) {
  if (caseItem.status === "pass") {
    return { className: "badge badge-pass", text: "Auto-Cleared" };
  }
  if (caseItem.stopping_rule_triggered) {
    return { className: "badge badge-stopping", text: "Stopping Rule Triggered" };
  }
  return { className: "badge badge-escalated", text: "Escalated" };
}

function renderGateTrace(gateTrace) {
  if (!gateTrace || gateTrace.length === 0) {
    return `<div class="ai-output-box is-empty">No gate trace recorded.</div>`;
  }
  const items = gateTrace
    .map(
      (step) => `
        <li>
          <span class="trace-result result-${step.result}">${step.result.toUpperCase()}</span>
          <span class="trace-rule">${step.rule}</span>
          ${step.reason ? `<span class="trace-reason">— ${step.reason}</span>` : ""}
        </li>
      `
    )
    .join("");
  return `<ul class="gate-trace-list">${items}</ul>`;
}

function renderAiOutput(aiOutput) {
  if (!aiOutput || !aiOutput.text) {
    return `<div class="ai-output-box is-empty">AI output: not yet generated for this case.</div>`;
  }
  const chips = (aiOutput.source_fields || [])
    .map((field) => `<span class="source-field-chip">${field}</span>`)
    .join("");
  return `
    <div class="ai-output-box">
      <div>[${aiOutput.touchpoint}] ${aiOutput.text}</div>
      ${chips ? `<div class="source-fields">${chips}</div>` : ""}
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

function renderDetailPanel(caseItem) {
  const stoppingBlock = caseItem.stopping_rule_triggered
    ? `<div class="stopping-note">Stopping rule: ${caseItem.stopping_rule_triggered}</div>`
    : "";

  return `
    <div class="detail-panel">
      <div>
        <div class="detail-section-label">Gate trace</div>
        ${renderGateTrace(caseItem.gate_trace)}
        ${stoppingBlock}
      </div>
      <div>
        <div class="detail-section-label">AI output</div>
        ${renderAiOutput(caseItem.ai_output)}
      </div>
      <div>
        <div class="detail-section-label">Real / mocked</div>
        ${renderRealOrMocked(caseItem.real_or_mocked)}
      </div>
    </div>
  `;
}

function renderCaseTable(cases, currency) {
  const tbody = document.getElementById("case-table-body");
  tbody.innerHTML = "";

  cases.forEach((caseItem, index) => {
    const badge = statusBadgeFor(caseItem);
    const row = document.createElement("tr");
    row.className = "case-row";
    row.dataset.caseIndex = String(index);
    row.innerHTML = `
      <td>
        <div class="case-label">
          <span class="expand-caret">&#9656;</span>
          <span>${caseItem.label}</span>
        </div>
      </td>
      <td><span class="${badge.className}">${badge.text}</span></td>
      <td class="amount-cell">${formatAmount(caseItem.amount, currency)}</td>
    `;

    const detailRow = document.createElement("tr");
    detailRow.className = "detail-row";
    detailRow.style.display = "none";
    const detailCell = document.createElement("td");
    detailCell.colSpan = 3;
    detailCell.innerHTML = renderDetailPanel(caseItem);
    detailRow.appendChild(detailCell);

    row.addEventListener("click", () => {
      const isExpanded = detailRow.style.display !== "none";
      detailRow.style.display = isExpanded ? "none" : "table-row";
      row.classList.toggle("is-expanded", !isExpanded);
    });

    tbody.appendChild(row);
    tbody.appendChild(detailRow);
  });
}

async function init() {
  const { data, isPlaceholder } = await loadSummary();
  renderDataSource(isPlaceholder);
  renderSummaryStrip(data.batch_summary);
  renderCaseTable(data.cases, data.batch_summary.currency);
}

init();
