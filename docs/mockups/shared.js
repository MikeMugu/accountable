// Shared sample data and SVG chart helpers for the Accountable mockups.
// "Today" is fixed so the mockups always show the same picture.
const TODAY = "2026-11-30";

const STAGES = [
  { key: "new", label: "New", color: "var(--sea-green)", ink: "var(--sea-green-ink)", prob: 5, open: true },
  { key: "qualified", label: "Qualified", color: "var(--marigold)", ink: "var(--marigold-ink)", prob: 10, open: true },
  { key: "proposal", label: "Proposal", color: "var(--coral)", ink: "var(--coral-ink)", prob: 25, open: true },
  { key: "negotiation", label: "Negotiation", color: "var(--cerulean)", ink: "var(--cerulean)", prob: 60, open: true },
  { key: "won", label: "Won", color: "var(--raspberry)", ink: "var(--raspberry-ink)", prob: 80, open: false },
  { key: "lost", label: "Lost", color: "var(--sea-mist)", ink: "var(--ink-muted)", prob: 20, open: false },
];
const STAGE = Object.fromEntries(STAGES.map((s, i) => [s.key, { ...s, order: i }]));

// [id, name, organization, contact, stage, value, close date, furthest open stage]
const DEALS = [
  [1, "Fleet tracking pilot", "Northwind Logistics", "Dana Ortiz", "new", 24000, "2027-02-15"],
  [2, "Patient portal upgrade", "Lumen Health Clinics", "Priya Shah", "new", 46000, "2027-03-01"],
  [3, "Guest Wi-Fi rollout", "Pinecrest Hotels", "Marcus Lee", "new", 12500, "2027-01-20"],
  [4, "Branch analytics", "Meridian Credit Union", "Helen Brooks", "qualified", 38000, "2027-01-30"],
  [5, "Student records migration", "Oakridge Schools", "Tom Reyes", "qualified", 27000, "2026-11-20"],
  [6, "Inventory sync", "Saltmarsh Foods", "Aisha Khan", "qualified", 18500, "2027-02-10"],
  [7, "Case management setup", "Union Street Legal", "Ben Carter", "qualified", 21000, "2027-01-15"],
  [8, "Plant floor dashboards", "Keystone Manufacturing", "Ruth Nakamura", "proposal", 64000, "2026-12-18"],
  [9, "Loyalty program", "Vantage Retail Group", "Sam Whitfield", "proposal", 52000, "2026-11-14"],
  [10, "Dock scheduling", "Tidewater Marine", "Elena Petrov", "proposal", 15000, "2027-01-08"],
  [11, "Clinic expansion package", "Brightline Dental", "Grace Kim", "proposal", 33500, "2026-12-30"],
  [12, "Multi-site license", "Redwood Analytics", "Owen Price", "negotiation", 88000, "2026-12-12"],
  [13, "Project portal", "Harbor & Pine Architects", "Lucy Adams", "negotiation", 29000, "2026-11-25"],
  [14, "Supplier onboarding", "Quarry Lane Builders", "Jon Ellis", "negotiation", 41000, "2026-12-20"],
  [15, "Annual support renewal", "Meridian Credit Union", "Helen Brooks", "won", 18000, "2025-12-10", "negotiation"],
  [16, "Route optimization", "Northwind Logistics", "Dana Ortiz", "won", 42000, "2026-02-19", "negotiation"],
  [17, "Front desk system", "Brightline Dental", "Grace Kim", "won", 24500, "2026-03-27", "negotiation"],
  [18, "Hotel group rollout", "Pinecrest Hotels", "Marcus Lee", "won", 38000, "2026-05-08", "negotiation"],
  [19, "Reporting add-on", "Redwood Analytics", "Owen Price", "won", 23000, "2026-05-28", "negotiation"],
  [20, "Field crew app", "Willow Creek Farms", "Nora Hale", "won", 15000, "2026-06-16", "negotiation"],
  [21, "Records cleanup", "Union Street Legal", "Ben Carter", "won", 38000, "2026-07-22", "negotiation"],
  [22, "Warehouse scanners", "Saltmarsh Foods", "Aisha Khan", "won", 72000, "2026-08-12", "negotiation"],
  [23, "Teacher training", "Oakridge Schools", "Tom Reyes", "won", 29500, "2026-10-09", "negotiation"],
  [24, "ERP connector", "Keystone Manufacturing", "Ruth Nakamura", "won", 54000, "2026-11-18", "negotiation"],
  [25, "Marina booking site", "Tidewater Marine", "Elena Petrov", "lost", 26000, "2026-01-14", "proposal"],
  [26, "Payroll bundle", "Vantage Retail Group", "Sam Whitfield", "lost", 31000, "2026-04-09", "qualified"],
  [27, "Greenhouse sensors", "Willow Creek Farms", "Nora Hale", "lost", 19000, "2026-06-03", "negotiation"],
  [28, "E-discovery tools", "Union Street Legal", "Ben Carter", "lost", 45000, "2026-08-21", "proposal"],
  [29, "Tablet kiosks", "Lumen Health Clinics", "Priya Shah", "lost", 22000, "2026-10-02", "qualified"],
  [30, "Audit prep service", "Meridian Credit Union", "Helen Brooks", "lost", 16000, "2026-11-06", "new"],
].map(([id, name, org, contact, stage, value, close, furthest]) => ({
  id, name, org, contact, stage, value, close,
  prob: STAGE[stage].prob,
  furthest: furthest || stage,
  open: STAGE[stage].open,
  late: STAGE[stage].open && close < TODAY,
}));

const FOLLOW_UPS = {
  overdue: [
    { what: "Send revised proposal", rec: "Loyalty program", type: "email", due: "2026-11-24" },
    { what: "Call about go-live date", rec: "Tom Reyes", type: "call", due: "2026-11-26" },
    { what: "Chase signed order form", rec: "Project portal", type: "email", due: "2026-11-27" },
    { what: "Confirm budget owner", rec: "Branch analytics", type: "call", due: "2026-11-28" },
  ],
  upcoming: [
    { what: "Demo for plant managers", rec: "Plant floor dashboards", type: "call", due: "2026-12-01" },
    { what: "Pricing call with finance", rec: "Owen Price", type: "call", due: "2026-12-02" },
    { what: "Send case study", rec: "Patient portal upgrade", type: "email", due: "2026-12-04" },
    { what: "Check in after site visit", rec: "Jon Ellis", type: "note", due: "2026-12-06" },
  ],
};

const RECENT = [
  { kind: "stage", text: "Multi-site license moved from Proposal to Negotiation", rec: "Redwood Analytics", when: "2 hours ago" },
  { kind: "call", text: "Call with Ruth about rollout plan for three plants", rec: "Plant floor dashboards", when: "4 hours ago" },
  { kind: "email", text: "Sent updated pricing for 40 seats", rec: "Owen Price", when: "Yesterday" },
  { kind: "note", text: "Budget approved, waiting on legal review", rec: "Supplier onboarding", when: "Yesterday" },
  { kind: "customer", text: "Ruth Nakamura became a customer (deal: ERP connector)", rec: "Keystone Manufacturing", when: "Nov 18" },
  { kind: "stage", text: "ERP connector moved from Negotiation to Won", rec: "Keystone Manufacturing", when: "Nov 18" },
  { kind: "call", text: "Intro call, interested in a pilot for 12 trucks", rec: "Dana Ortiz", when: "Nov 17" },
  { kind: "email", text: "Shared proposal and implementation timeline", rec: "Clinic expansion package", when: "Nov 16" },
  { kind: "stage", text: "Audit prep service moved from New to Lost", rec: "Meridian Credit Union", when: "Nov 6" },
  { kind: "note", text: "Prefers quarterly billing, flag for contract", rec: "Grace Kim", when: "Nov 5" },
];

// ---------- calculations ----------
const MONTHS = (() => {
  const out = [];
  const [y, m] = TODAY.split("-").map(Number);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    const inMonth = (s) => DEALS.filter((x) => x.stage === s && x.close.startsWith(key));
    out.push({
      key, label,
      wonValue: inMonth("won").reduce((a, x) => a + x.value, 0),
      wonCount: inMonth("won").length,
      lostCount: inMonth("lost").length,
    });
  }
  return out;
})();

const OPEN = DEALS.filter((d) => d.open);
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
const expected = (d) => (d.value * d.prob) / 100;

const KPI = {
  openValue: sum(OPEN, (d) => d.value),
  expected: sum(OPEN, expected),
  openCount: OPEN.length,
  wonThisMonth: MONTHS[11].wonValue,
  wonCountThisMonth: MONTHS[11].wonCount,
  wonLastMonth: MONTHS[10].wonValue,
  overdue: FOLLOW_UPS.overdue.length,
  late: OPEN.filter((d) => d.late).length,
};

const FUNNEL = STAGES.filter((s) => s.open).map((s) => {
  const reached = DEALS.filter((d) => STAGE[d.furthest].order >= STAGE[s.key].order);
  return { ...s, value: sum(reached, (d) => d.value), count: reached.length };
});

const PIPE = STAGES.filter((s) => s.open).map((s) => {
  const ds = OPEN.filter((d) => d.stage === s.key);
  return { ...s, value: sum(ds, (d) => d.value), expected: sum(ds, expected), count: ds.length };
});

const NINETY_DAYS_AGO = "2026-09-01";
const columnDeals = (key) =>
  DEALS.filter((d) => d.stage === key && (STAGE[key].open || d.close >= NINETY_DAYS_AGO));

// ---------- formatting ----------
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const short = (n) => {
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "k";
  return "$" + n;
};
const dateLabel = (iso) =>
  new Date(iso + "T00:00:00Z").toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const dueLabel = (iso) => {
  const d = daysBetween(TODAY, iso);
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return dateLabel(iso);
};

// ---------- icons (lucide-style, inline) ----------
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  deals: '<path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 3.5a4 4 0 0 1 0 8"/><path d="M22 21a7 7 0 0 0-4-6.3"/>',
  orgs: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  customer: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/><path d="m9 8 2 2 4-4"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
};
const icon = (name, size = 18, extra = "") =>
  `<svg class="icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

// ---------- charts ----------
// Line chart of revenue won per month.
function lineChart({ width, height, color = "var(--sea-green)", stroke = "var(--sea-green-ink)", area = true, pad = { t: 16, r: 16, b: 28, l: 52 } }) {
  const vals = MONTHS.map((m) => m.wonValue);
  const max = Math.ceil(Math.max(...vals) / 20000) * 20000;
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b;
  const x = (i) => pad.l + (iw * i) / (vals.length - 1);
  const y = (v) => pad.t + ih - (ih * v) / max;
  const pts = vals.map((v, i) => [x(i), y(v)]);
  // smooth curve (monotone-ish via Catmull-Rom with clamping)
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(pad.t + ih, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(pad.t + ih, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  const grid = ticks.map((t) => `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="axis">${short(t)}</text>`).join("");
  const xl = MONTHS.map((m, i) => `<text x="${x(i)}" y="${height - 8}" text-anchor="middle" class="axis">${m.label}</text>`).join("");
  const id = "g" + Math.random().toString(36).slice(2, 7);
  const fill = area ? `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${x(vals.length - 1)},${pad.t + ih} L${pad.l},${pad.t + ih} Z" fill="url(#${id})"/>` : "";
  const dots = pts.map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="${i === pts.length - 1 ? 5 : 3.2}" fill="#fff" stroke="${stroke}" stroke-width="2"/>`).join("");
  const last = pts[pts.length - 1];
  const tip = `<g transform="translate(${last[0] - 118},${last[1] - 46})"><rect width="104" height="34" rx="8" class="tip"/><text x="10" y="14" class="tip-l">Nov 2026</text><text x="10" y="27" class="tip-v">${money(vals[11])}</text></g>`;
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" class="chart">${grid}${xl}${fill}<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>${dots}${tip}</svg>`;
}

// Grouped bar chart of deals won and lost per month.
function barChart({ width, height, won = "var(--sea-green)", lost = "var(--marigold)", pad = { t: 12, r: 12, b: 28, l: 28 } }) {
  const max = Math.max(3, ...MONTHS.map((m) => Math.max(m.wonCount, m.lostCount)));
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b;
  const slot = iw / MONTHS.length, bw = Math.min(12, slot / 3.2);
  const y = (v) => pad.t + ih - (ih * v) / max;
  let out = "";
  for (let t = 0; t <= max; t++) out += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" class="axis">${t}</text>`;
  MONTHS.forEach((m, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const bar = (v, xx, c) => v ? `<rect x="${xx}" y="${y(v)}" width="${bw}" height="${pad.t + ih - y(v)}" rx="3" fill="${c}"/>` : "";
    out += bar(m.wonCount, cx - bw - 1.5, won) + bar(m.lostCount, cx + 1.5, lost);
    out += `<text x="${cx}" y="${height - 8}" text-anchor="middle" class="axis">${m.label}</text>`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" class="chart">${out}</svg>`;
}

// Funnel: centered bars that narrow down the stages.
function funnelChart({ width, rowH = 46, gap = 8, labelW = 0 }) {
  const max = FUNNEL[0].value;
  const iw = width - labelW;
  let out = "";
  FUNNEL.forEach((s, i) => {
    const w = Math.max(60, (iw * s.value) / max);
    const x = labelW + (iw - w) / 2, y = i * (rowH + gap);
    out += `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="10" fill="${s.color}"/>`;
    const dark = s.key === "negotiation";
    out += `<text x="${labelW + iw / 2}" y="${y + rowH / 2 - 3}" text-anchor="middle" class="f-l ${dark ? "on-dark" : ""}">${s.label}</text>`;
    out += `<text x="${labelW + iw / 2}" y="${y + rowH / 2 + 13}" text-anchor="middle" class="f-v ${dark ? "on-dark" : ""}">${short(s.value)} · ${s.count} deals</text>`;
  });
  const h = FUNNEL.length * (rowH + gap) - gap;
  return `<svg viewBox="0 0 ${width} ${h}" width="100%" class="chart">${out}</svg>`;
}

// One stacked horizontal bar of open stages by value.
function stackedBar({ height = 18, radius = 9 }) {
  const total = sum(PIPE, (s) => s.value);
  return `<div class="stack" style="height:${height}px;border-radius:${radius}px">${PIPE.map((s) => `<span style="flex:${s.value};background:${s.color}" title="${s.label} ${money(s.value)}"></span>`).join("")}</div>`;
}

// ---------- shared bits ----------
const stagePill = (key) => `<span class="pill stage-${key}">${STAGE[key].label}</span>`;
const latePill = () => `<span class="pill late">Late</span>`;
const typeIcon = (t) => icon(t === "stage" ? "stage" : t === "customer" ? "customer" : t, 16);
const NAV = [
  ["dashboard", "Dashboard"], ["pipeline", "Pipeline"], ["deals", "Deals"], ["contacts", "Contacts"], ["orgs", "Organizations"],
];
const navLinks = (active, variant) => NAV.map(([k, l]) => {
  const href = k === "dashboard" ? `${variant}-dashboard.html` : k === "pipeline" ? `${variant}-pipeline.html` : "#";
  return `<a href="${href}" class="nav-item ${k === active ? "active" : ""}">${icon(k, 18)}<span>${l}</span></a>`;
}).join("");
const $ = (sel) => document.querySelector(sel);
