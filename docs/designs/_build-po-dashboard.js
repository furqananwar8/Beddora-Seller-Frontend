// Builds po-dashboard-design.html from the FBM design's stylesheet so the mockups match the live system.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n')
const extra = `
  @page dash { size: 297mm 420mm; margin: 10mm; }
  .page.tall { page: dash; height:auto; overflow:visible }
  .tall .app { height:auto }
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .box{border:1px dashed var(--faint);border-radius:8px;padding:8px 10px;margin-bottom:8px;background:#fff}
  .box h4{margin:0 0 4px;font-size:11px}
  .box ul{margin:2px 0 0 14px;padding:0;color:var(--muted)}
  .row{display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--border);font-size:10.5px}
  .row:last-child{border:0}
  .bar2{height:7px;border-radius:4px;background:var(--neu-bg);overflow:hidden;display:flex}
  .bar2 i{display:block;height:100%}
  .lg{display:inline-flex;align-items:center;gap:4px;font-size:9.5px;color:var(--muted);margin-left:8px}
  .lg i{width:8px;height:8px;border-radius:2px;display:inline-block}
  .seg{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden;font-size:10px}
  .seg span{padding:3px 9px;background:#fff;color:var(--muted)} .seg span.on{background:var(--ink);color:#fff}
  .tag{font-size:9px;font-weight:700;color:#fff;background:#2563eb;border-radius:9px;padding:1px 6px;margin-left:4px}
`

const sidebar = `<aside class="side"><div class="brand">beddora</div><div class="nav">Dashboard</div><div class="nav on">Procurement</div><div class="sub on">Purchase Orders</div><div class="sub">Containers</div><div class="sub">Products</div><div class="nav">Shipping</div><div class="nav">Inventory</div><div class="nav">Finance</div></aside>`
const frame = (inner) => `<div class="app">${sidebar}<div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content" style="padding:10px 14px;flex:1;min-height:0">${inner}</div></div></div>`
const head = (tab) => `<div class="head" style="margin-bottom:4px"><h1>Purchase Orders</h1><span class="btn p">+ New PO</span></div>
<div class="tabs" style="margin-bottom:8px"><div class="tab ${tab === 'd' ? 'on' : ''}">Dashboard <span class="tag">NEW</span></div><div class="tab ${tab === 'l' ? 'on' : ''}">Purchase orders</div></div>`
const filters = `<div class="bar" style="margin-bottom:8px"><span class="chip">Approved: 1 Jan 2026 – 4 Dec 2026</span><span class="chip">Destination: All</span><span class="chip">Supplier: All</span><span class="chip">Brand: All</span><span class="chip">Currency: All (in CAD)</span><span style="flex:1"></span><span class="faint" style="font-size:10px">Updated just now</span></div>`
const kpi = (label, val, sub, cls = '', go = '') => `<div class="kpi ${cls}"><span>${label}</span>${go ? `<span class="go">${go}</span>` : ''}<b>${val}</b><i>${sub}</i></div>`
const card = (title, small, body, style = '') => `<div class="card" style="${style}"><h3>${title}<small>${small}</small></h3>${body}</div>`

// Simple bar chart in SVG. series: [{v, v2?}] ; labels shown every n bars
function bars(vals, labels, { w = 470, h = 120, color = '#111827', ghost = null, every = 1 } = {}) {
  const max = Math.max(...vals, ...(ghost || [0])) * 1.15, n = vals.length, bw = w / n, pad = bw * 0.18
  let s = `<svg viewBox="0 0 ${w} ${h + 16}" width="100%" style="display:block">`
  for (let g = 0; g <= 3; g++) { const y = h - (h * g) / 3; s += `<line x1="0" x2="${w}" y1="${y}" y2="${y}" stroke="#e5e7eb" stroke-width=".6"/>` }
  vals.forEach((v, i) => {
    const x = i * bw
    if (ghost) { const gh = (ghost[i] / max) * h; s += `<rect x="${x + pad}" y="${h - gh}" width="${bw - 2 * pad}" height="${gh}" rx="1.5" fill="#cbd5e1"/>` }
    const bh = (v / max) * h
    s += `<rect x="${x + pad + (ghost ? (bw - 2 * pad) * 0.22 : 0)}" y="${h - bh}" width="${(bw - 2 * pad) * (ghost ? 0.56 : 1)}" height="${bh}" rx="1.5" fill="${color}"/>`
    if (i % every === 0) s += `<text x="${x + bw / 2}" y="${h + 11}" font-size="7.5" fill="#94a3b8" text-anchor="middle">${labels[i]}</text>`
  })
  return s + '</svg>'
}
const rnd = (seed) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280
const r = rnd(7)
const days = Array.from({ length: 30 }, (_, i) => (i % 7 === 5 || i % 7 === 6 ? Math.round(r() * 1) : 1 + Math.round(r() * 4)))
const dayLabels = Array.from({ length: 30 }, (_, i) => String(i + 5 > 30 ? i + 5 - 30 : i + 5))
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const paid = [62, 88, 71, 120, 96, 143, 110, 132, 87, 118, 95, 0].map((v) => v * 1000)
const req = [70, 92, 85, 131, 108, 150, 128, 141, 104, 126, 140, 52].map((v) => v * 1000)

// ---------- Page 1: the whole dashboard on one page ----------
const money = (cad, usd) => `<b style="font-size:15px;line-height:1.25">CA$${cad}</b><b style="font-size:15px;line-height:1.25;color:#2563eb">US$${usd}</b>`
const kpi2 = (label, cad, usd, sub, cls = '', go = '') => `<div class="kpi ${cls}"><span>${label}</span>${go ? `<span class="go">${go}</span>` : ''}<div style="margin-top:1px">${money(cad, usd)}</div><i>${sub}</i></div>`
const filters2 = `<div class="bar" style="margin-bottom:8px"><span class="chip">Approved: 1 Jan 2026 – 4 Dec 2026</span><span class="chip">Destination: All</span><span class="chip">Supplier: All</span><span class="chip">Brand: All</span><span style="flex:1"></span><span class="faint" style="font-size:10px;margin-right:4px">Amounts</span><span class="seg"><span class="on">CAD and USD</span><span>All in CAD</span></span></div>`
const cur = `<span class="seg"><span class="on">CAD</span><span>USD</span></span>`
const pipe = [['Draft', 3], ['Pending approval', 6], ['Approved', 4], ['In production', 14], ['Ready to ship', 5], ['Packed', 7], ['Shipped', 9], ['Received', 22]]
const p1 = `<section class="page tall"><div class="doc"><span>Beddora · Procurement › Purchase Orders</span><span>1 / 3 · Dashboard tab (one scrolling page)</span></div>
<p class="note">New first tab on Purchase Orders; the current list becomes the second tab, unchanged. CAD POs and USD POs are never mixed by default: every money figure shows both. "All in CAD" adds each USD PO at its own exchange rate (page 2). Every number and card links into the list with the matching filters.</p>
${frame(`${head('d')}${filters2}
<div class="grid" style="grid-template-columns:repeat(6,1fr);margin-bottom:8px">
${kpi('Pending', '6', 'oldest waiting 9 days', 'act', 'Review →')}
${kpi('POs approved', '48', '31 CAD · 17 USD · <span class="up">▲ 12%</span> YoY')}
${kpi2('Value approved', '742K', '358K', '48 POs')}
${kpi2('Paid', '690K', '331K', '92% of approved value')}
${kpi2('Still to pay', '52K', '27K', '17 POs unpaid or partial', 'bad', 'View →')}
${kpi('ETD overdue', '5', '3 not yet in production', 'bad', 'View →')}
</div>
<div class="grid" style="grid-template-columns:1.15fr 1fr;margin-bottom:8px">
${card('POs approved by date', `<span class="seg"><span class="on">Day</span><span>Week</span><span>Month</span></span>`, bars(days, dayLabels, { every: 2, h: 90 }) + `<div class="faint" style="font-size:9.5px">Nov 5 – Dec 4 · 48 approved · busiest day: Nov 18 (5 POs)</div>`)}
${card('Payments processed by month', `${cur}<span class="lg"><i style="background:#cbd5e1"></i>Requested</span><span class="lg"><i style="background:#111827"></i>Paid</span>`, bars(paid, MON, { ghost: req, h: 90, w: 470 }) + `<div class="faint" style="font-size:9.5px">CAD view · paid CA$690K in 11 months · best month: Jun (CA$143K). The USD button shows the US$ POs' payments the same way.</div>`)}
</div>
${card('PO pipeline', 'open POs by status · click a stage to filter the list', `<div style="display:flex;gap:4px">${pipe.map(([l, n]) => `<div style="flex:1;border:1px solid var(--border);border-radius:7px;padding:6px 4px;text-align:center"><b style="font-size:17px">${n}</b><div class="faint" style="font-size:8.5px">${l}</div></div>`).join('')}</div>`, 'margin-bottom:8px')}
<div class="grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px;align-items:start">
${card('Unpaid POs', 'approved, nothing paid yet · click a row to open the PO', `<div style="display:flex;gap:14px;margin-bottom:4px"><div><b style="font-size:19px">9</b> <span class="faint">unpaid</span><div><b>CA$31K</b> · <b style="color:#2563eb">US$12K</b></div></div><div><b style="font-size:19px">8</b> <span class="faint">partially paid</span><div><b>CA$21K</b> · <b style="color:#2563eb">US$15K</b> <span class="faint">left</span></div></div><div><b style="font-size:19px">31</b> <span class="faint">paid</span></div></div><div class="bar2" style="height:8px;margin-bottom:5px"><i style="width:19%;background:#dc2626"></i><i style="width:17%;background:#f59e0b"></i><i style="width:64%;background:#16a34a"></i></div><table><tr><th class="l">PO</th><th class="l">Supplier</th><th>Amount</th><th>Approved</th><th>Request</th></tr><tr><td class="l mono">PO-1170</td><td class="l">Hangzhou Silk</td><td><b style="color:#2563eb">US$38,200</b></td><td>12 d ago</td><td><span class="pill neu">none</span></td></tr><tr><td class="l mono">PO-1176</td><td class="l">Ningbo Comfort</td><td><b>CA$22,000</b></td><td>8 d ago</td><td><span class="pill warn">pending</span></td></tr><tr><td class="l mono">PO-1181</td><td class="l">Foshan Furniture</td><td><b>CA$9,400</b></td><td>5 d ago</td><td><span class="pill neu">none</span></td></tr></table><div class="faint" style="font-size:9.5px;margin-top:3px">+6 more · View all unpaid →</div>`)}
${card('Packing and container booking', 'open POs · units packed vs booked in a container', `<table><tr><th class="l">Stage</th><th>POs</th><th>Units</th><th>Value</th></tr><tr><td class="l"><span class="pill neu">NOT PACKED</span></td><td>11</td><td>18,400</td><td>CA$120K · US$41K</td></tr><tr><td class="l"><span class="pill warn">PARTIALLY PACKED</span></td><td>7</td><td>9,200 of 15,000</td><td>CA$88K · US$64K</td></tr><tr><td class="l"><span class="pill ok">FULLY PACKED</span></td><td>7</td><td>12,600</td><td>CA$140K · US$52K</td></tr><tr style="background:#fffbeb"><td class="l"><b>Packed, not in a container yet</b><div class="faint" style="font-size:9px">partly or fully packed, waiting for a booking</div></td><td><b>9</b></td><td><b>7,300</b></td><td><b>CA$96K · US$47K</b></td></tr><tr><td class="l"><span class="pill info">PARTIALLY SHIPPED</span></td><td>4</td><td>5,100 of 8,000</td><td>CA$61K · US$22K</td></tr><tr><td class="l"><span class="pill ok">FULLY SHIPPED</span></td><td>9</td><td>14,800</td><td>CA$170K · US$70K</td></tr></table><div class="faint" style="font-size:9.5px;margin-top:3px">Each row opens the list on that status. The highlighted row = packed units minus units already on a container.</div>`)}
</div>
<div class="grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px">
${card('ETD alerts', 'open POs not yet shipped', `<div class="row"><span class="pill bad">Overdue</span><b>5</b></div><div class="row"><span class="pill warn">≤ 10 days</span><b>11</b></div><div class="row"><span class="pill info">&gt; 10 days</span><b>26</b></div>`)}
${card('By destination', 'approved value', `<div class="row"><span>USA <span class="faint">· 29 POs</span></span><b>CA$212K · US$358K</b></div><div class="bar2"><i style="width:60%;background:#0ea5e9"></i></div><div class="row" style="margin-top:5px"><span>Canada <span class="faint">· 19 POs</span></span><b>CA$530K</b></div><div class="bar2"><i style="width:40%;background:#ef4444"></i></div>`)}
</div>
<div class="grid" style="grid-template-columns:1.5fr 1fr;margin-bottom:8px;align-items:start">
${card('Top suppliers', 'this period · by approved value', `<table><tr><th class="l">Supplier</th><th>POs</th><th>Value</th><th>Paid</th><th>Avg days to approve</th><th>Overdue</th></tr>
<tr><td class="l">Shenzhen Home Textile</td><td>14</td><td>CA$300K · US$112K</td><td><span class="pill ok">96%</span></td><td>1.4</td><td>1</td></tr>
<tr><td class="l">Ningbo Comfort Co.</td><td>9</td><td>CA$140K · US$128K</td><td><span class="pill warn">71%</span></td><td>2.1</td><td>2</td></tr>
<tr><td class="l">Foshan Furniture Ltd</td><td>7</td><td>CA$201K</td><td><span class="pill ok">100%</span></td><td>0.9</td><td>0</td></tr>
<tr><td class="l">Hangzhou Silk House</td><td>5</td><td>US$143K</td><td><span class="pill bad">38%</span></td><td>3.6</td><td>2</td></tr>
<tr><td class="l">Others (6)</td><td>13</td><td>CA$101K · US$115K</td><td><span class="pill ok">90%</span></td><td>1.8</td><td>0</td></tr></table>`)}
${card('Approval speed', 'created → approved', `<div style="display:flex;gap:18px"><div><b style="font-size:19px">1.7 days</b><div class="faint">average</div></div><div><b style="font-size:19px">4 / 48</b><div class="faint">took over 5 days</div></div><div><b style="font-size:19px">3</b><div class="faint">rejected</div></div></div>`)}
</div>
<div class="grid" style="grid-template-columns:repeat(4,1fr)">
${card('Waiting for approval', '6', `<div class="row"><span class="mono">PO-1187 · Ningbo</span><span class="pill warn">9 days</span></div><div class="row"><span class="mono">PO-1191 · Shenzhen</span><span class="pill warn">6 days</span></div><div class="faint" style="font-size:9.5px">+4 more · View all →</div>`)}
${card('Approved, no payment request', '4', `<div class="row"><span class="mono">PO-1170</span><b>US$38.2K</b></div><div class="row"><span class="mono">PO-1176</span><b>CA$22.0K</b></div><div class="faint" style="font-size:9.5px">+2 more · View all →</div>`)}
${card('ETD overdue', '5', `<div class="row"><span class="mono">PO-1142 · Hangzhou</span><span class="pill bad">14 days</span></div><div class="row"><span class="mono">PO-1150 · Ningbo</span><span class="pill bad">6 days</span></div><div class="faint" style="font-size:9.5px">+3 more · View all →</div>`)}
${card('Payments due next', 'from payment terms', `<div class="row"><span class="mono">PO-1161</span><b>CA$27K</b><span class="faint">Dec 12</span></div><div class="row"><span class="mono">PO-1158</span><b>US$9K</b><span class="faint">Dec 15</span></div>`)}
</div>`)}</section>`

// ---------- Page 2: converted view ----------
const conv = `<section class="page"><div class="doc"><span>Beddora · Procurement › Purchase Orders</span><span>2 / 3 · "All in CAD", behaviour and data</span></div>
<p class="note">Pressing <b>All in CAD</b> converts every USD PO on its own. Nothing is averaged: one rate per PO, so the totals match the PO and payment records.</p>
<div class="cols"><div>
<div class="box"><h4>"All in CAD" on the KPI cards (same data as page 1)</h4>
<div class="grid" style="grid-template-columns:repeat(3,1fr);margin:6px 0">
${kpi('Value approved', 'CA$1.12M', 'CA$742K + US$358K converted')}${kpi('Paid', 'CA$1.12M', 'CA$690K + US$331K converted')}${kpi('Still to pay', 'CA$92K', 'CA$52K + US$27K converted', 'bad')}</div>
<div class="row"><span class="mono">PO-1170 · US$38,200</span><span class="faint">× 1.3650 (PO rate)</span><b>CA$52,143</b></div>
<div class="row"><span class="mono">PO-1163 · US$21,000</span><span class="faint">× 1.3712 (PO rate)</span><b>CA$28,795</b></div>
<div class="row"><span class="mono">PO-1181 · CA$22,000</span><span class="faint">no conversion</span><b>CA$22,000</b></div>
<div class="faint" style="font-size:9.5px;margin-top:4px">Hovering the converted total shows this breakdown. A footnote lists POs with no rate (they stay in USD and are left out of the converted sum).</div></div>
<div class="box"><h4>How it fits the current screen</h4><ul>
<li>Tab bar on <b>/dashboard/procurement/purchase-orders</b>, kept in <code>?tab=</code>. Reuses the date-range picker, filter bar, status / payment badges, ETD alert levels and recharts.</li>
<li>Money is only shown to users who can already see payment requests.</li>
<li>Every KPI, stage and bar opens the list tab with the same filters set.</li></ul></div>
</div><div>
<table style="font-size:10px"><tr><th class="l">Widget</th><th class="l">Comes from</th></tr>
<tr><td class="l">POs approved by date</td><td class="l">PO <code>approvedAt</code></td></tr>
<tr><td class="l">Value approved</td><td class="l">PO <code>totalAmount</code> per <code>currency</code> (CAD, USD); converted = amount × the PO details exchange rate</td></tr>
<tr><td class="l">Payments by month</td><td class="l">Payment records on POs: amount and payment date; converted with the PO's exchange rate (not the payment's)</td></tr>
<tr><td class="l">Paid, still to pay</td><td class="l"><code>payment.paidAmount / requestedAmount</code> on each PO</td></tr>
<tr><td class="l">Unpaid POs</td><td class="l">PO <code>payment.status</code> UNPAID / PARTIALLY_PAID with its amount per currency</td></tr><tr><td class="l">Packing stages</td><td class="l">PO <code>status</code> (PARTIALLY_PACKED, FULLY_PACKED, PARTIALLY_SHIPPED, FULLY_SHIPPED); "packed, not in a container" = <code>packed</code> units minus units on containers (<code>shipped</code> per line)</td></tr><tr><td class="l">Pipeline, ETD alerts, lists</td><td class="l">PO <code>status</code>, <code>etdAlert</code>, <code>requestCount</code>, payment terms</td></tr></table>
<div class="box" style="margin-top:8px"><h4>Backend</h4><ul>
<li>One read-only <code>GET /procurement/purchase-orders/dashboard</code> (period + filters + <code>convert=CAD</code>) doing the sums in SQL, per currency; the conversion sums each PO's converted amount, never one blended rate.</li></ul></div>
<div class="box"><h4>CAD conversion uses the exchange rate on PO details</h4><ul>
<li>Every USD PO is converted with <b>its own</b> "Exchange rate (USD → CAD)" from PO details; the dashboard sums those per-PO results. CAD POs use 1.</li>
<li><b>Heads-up:</b> I searched the PO screen code and the PO table and found <b>no exchange-rate field on a PO today</b> (only the currency). If it exists somewhere I missed, tell me where. Otherwise it is a small addition:</li></ul>
<div style="border:1px solid var(--border);border-radius:8px;padding:6px 10px;margin:4px 0;background:#fff;font-size:10px"><div class="faint">PO details · USD PO</div><div style="display:flex;gap:10px;align-items:center;margin-top:3px"><span class="sel" style="width:90px">USD</span><span class="faint">Exchange rate (USD → CAD)</span><span class="sel" style="width:80px">1.3650</span><span class="faint">required before approval; locked after approval unless unlocked</span></div></div>
<ul><li>New column on the PO. Existing USD POs have no rate: they stay in USD and are footnoted until one is entered.</li>
<li>"Payment processed" = the payment date on the payment record (when the money left), not the request approval date.</li></ul></div></div></div></section>`

const sk = (w, h = 10) => `<div style="height:${h}px;width:${w};background:linear-gradient(90deg,#e5e7eb,#f1f5f9,#e5e7eb);border-radius:4px;margin:4px 0"></div>`
const skCard = (t, rows = 2) => `<div class="card"><h3>${t}</h3>${sk('60%', 16)}${Array.from({ length: rows }, () => sk('90%')).join('')}</div>`
const live = `<section class="page"><div class="doc"><span>Beddora · Procurement › Purchase Orders</span><span>3 / 3 · Live updates (SSE)</span></div>
<p class="note">One stream per open dashboard. Each section arrives as its own event, so cards fill in one by one over skeletons, and the same stream refreshes them whenever a PO changes. No "Live" indicator: the page is always live.</p>
<div class="cols"><div>
<div class="box"><h4>First load: skeletons fill in as each section arrives</h4>
<div class="grid" style="grid-template-columns:repeat(3,1fr);margin:6px 0">
${kpi('Pending', '6', 'oldest waiting 9 days', 'act')}${kpi('POs approved', '48', '31 CAD · 17 USD')}${skCard('Value approved', 1)}</div>
<div class="grid" style="grid-template-columns:1fr 1fr;margin-bottom:6px">${skCard('POs approved by date', 3)}${skCard('Payments processed by month', 3)}</div>
<div class="grid" style="grid-template-columns:1fr 1fr">${skCard('Unpaid POs', 2)}${skCard('Packing and container booking', 2)}</div>
<div class="faint" style="font-size:9.5px;margin-top:5px">After a change the old numbers stay on screen until each fresh card replaces them. Nothing flashes back to a skeleton.</div></div>
<div class="box"><h4>Reuses what the app already has</h4><ul>
<li><b>Backend:</b> same shape as <code>GET /profit/summary/stream</code> (<code>serveCardStream</code> / <code>eventStream</code>): a new <code>GET /procurement/purchase-orders/dashboard/stream?filters</code>, same permission as the list. Events: <code>kpis</code>, <code>approvals-by-date</code>, <code>payments-by-month</code>, <code>pipeline</code>, <code>unpaid</code>, <code>packing</code>, <code>lists</code>.</li>
<li><b>Frontend:</b> <code>usePoDashboardStream(filters)</code> modelled on <code>useSettlementTileStream</code> (fetch + <code>readSse</code>, abort on filter change or leaving the page, <code>keepTiles</code> on pushes). Each card shows a skeleton until its section exists.</li>
<li><b>Live trigger:</b> <code>useRealtime</code> on the topics below, with a ~500 ms debounce, then the stream restarts in place. The shared realtime channel and permission checks (<code>procurement.realtime.ts</code>) already exist.</li></ul></div>
</div><div>
<table style="font-size:10px"><tr><th class="l">Something happens</th><th class="l">Event already published</th><th class="l">Cards that move</th></tr>
<tr><td class="l">PO submitted, approved, rejected</td><td class="l"><code>purchase-order.submitted / approved / rejected</code></td><td class="l">Pending, approved by date, value, pipeline, lists</td></tr>
<tr><td class="l">PO edited, <b>sample attached</b>, <b>batch added</b>, production date</td><td class="l"><code>purchase-order.updated</code> (batch add carries <code>{batch}</code>)</td><td class="l">Value, unpaid, packing, lists</td></tr>
<tr><td class="l">Sample moved here from another PO</td><td class="l"><b>NEW</b>: <code>purchase-order.updated</code> for the PO that lost it</td><td class="l">That PO's value and unpaid</td></tr>
<tr><td class="l">Ready to ship, closed, reopened</td><td class="l"><code>ready-to-ship</code>, <code>closed</code>, <code>reopened</code>, <code>readiness-changed</code></td><td class="l">Pipeline, packing, ETD</td></tr>
<tr><td class="l">Packaging list created / finalized / deleted</td><td class="l"><code>packaging-list.*</code></td><td class="l">Packing, pipeline</td></tr>
<tr><td class="l">Tentative or final list put in a container</td><td class="l"><code>container.list-changed</code>, <code>tentative-assigned</code>, <code>purchase-order.shipping-changed</code></td><td class="l">Packed, not in a container; shipped</td></tr>
<tr><td class="l">Payment requested / paid</td><td class="l"><code>finance.payment-request</code>, <code>finance.payment-process</code></td><td class="l">Paid, still to pay, unpaid, payments by month</td></tr>
<tr><td class="l">Daily ETD check</td><td class="l"><code>purchase-order.etd-alert</code></td><td class="l">ETD alerts, overdue list</td></tr></table>
<div class="box" style="margin-top:8px"><h4>Event gaps checked in the code</h4><ul>
<li>Sample attached, batch added and PO edits already publish <code>purchase-order.updated</code> (PO save and <code>addBatch</code>).</li>
<li><b>Added:</b> a sample moved from PO B to PO A now also publishes <code>updated</code> for PO B, so B's cards refresh. Type-checked; nothing else in the dashboard needed a new event type.</li></ul></div>
<div class="box"><h4>Behaviour</h4><ul>
<li>A filter change closes the stream and starts a new one with skeletons.</li>
<li>First version re-streams every section on a push. If that proves heavy, map each event to its cards (the table) and re-run only those.</li>
<li>If the stream drops, the dashboard keeps its last numbers and reconnects with a full refresh.</li></ul></div>
</div></div></section>`

const html = `${base.replace(/<\/style>[\s\S]*$/, '')}${extra}</style></head><body>${p1}${conv}${live}</body></html>`
fs.writeFileSync(path.join(dir, 'po-dashboard-design.html'), html.replace(/<title>.*?<\/title>/, '<title>PO Dashboard design (Procurement > Purchase Orders)</title>'))
