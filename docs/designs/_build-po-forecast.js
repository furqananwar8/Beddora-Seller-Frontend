// Builds po-forecast-design.html on the same shell as the other design PDFs (then printed to PDF with headless Chrome).
// Numbers on the mockups come from running the prototype's own engine (PF_DATA json), not typed by hand.
const fs = require('fs'), path = require('path')
const dir = __dirname
const X = JSON.parse(fs.readFileSync(process.env.PF_DATA, 'utf8'))
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n').replace('FBM Dashboard design (Shipping > Orders)', 'PO Forecast design (Procurement > Purchase Orders)')
const m = (v) => (v < -0.5 ? '−' : '') + 'CA$' + Math.abs(Math.round(v)).toLocaleString('en-CA')
const k = (v) => (v < 0 ? '−' : '') + 'CA$' + (Math.abs(v) / 1000).toFixed(1) + 'K'
const pc = (v) => Math.round(v) + '%'
const T = X.T
const months = (X.d.days / 30.4375).toFixed(1)
const extra = `
  .panel{background:#fff;border:1px solid var(--border);border-radius:8px;padding:9px 12px;margin-bottom:8px}
  .panel h3{margin:0 0 4px;font-size:12px}
  .flow{display:flex;gap:6px;align-items:stretch;margin:6px 0}.flow div{flex:1;border:1px solid var(--border);border-radius:8px;padding:6px 8px;background:#fff;font-size:10px}
  .flow div b{display:block;font-size:10.5px;margin-bottom:2px}.flow i{align-self:center;color:var(--faint);font-style:normal}
  .flow div.new{border-color:#f59e0b;background:#fffbeb}
  .callout{border:1px solid #fcd34d;background:#fffbeb;border-radius:6px;padding:5px 9px;font-size:10px;color:#92400e;margin:6px 0}
  .dec{border-radius:8px;padding:8px 12px;margin-bottom:8px}.dec b{font-size:12.5px}.dec ul{margin:3px 0 0;padding-left:16px}
  .dec.amber{background:var(--warn-bg);color:var(--warn)}.dec.red{background:var(--bad-bg);color:#991b1b}.dec.green{background:var(--ok-bg);color:#166534}
  .sumbar{border:1.5px solid var(--ink);border-radius:8px;background:#fff;padding:8px 12px;display:flex;align-items:center;gap:14px;font-size:10.5px}
  .sumbar b.t{font-size:11.5px}
  .modal{border:1px solid var(--border);border-radius:12px;background:var(--soft);padding:10px 14px;box-shadow:0 10px 30px rgba(0,0,0,.16)}
  .mh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.mh b{font-size:13px}
  .seg{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden;font-size:10px}
  .seg span{padding:3px 11px;background:#fff;color:var(--muted)}.seg span.on{background:var(--ink);color:#fff}
  .tl{display:grid;gap:8px}.tl div{border-left:3px solid var(--ink);padding:2px 8px;font-size:10px}.tl b{display:block;font-size:11px}
  .eq{font-family:ui-monospace,Consolas,monospace;font-size:10px;background:var(--neu-bg);border-radius:6px;padding:4px 9px;display:inline-block}
  .pos{color:var(--ok);font-weight:700}.neg{color:var(--bad);font-weight:700}
  td.n,th.n{text-align:right}
  .pl td{padding:2px 6px;font-size:10px}.modal .kpi{padding:3px 10px}.modal .kpi b{font-size:15px}.modal .dec{padding:5px 10px;margin-bottom:6px}.modal .card{padding:6px 10px}.modal td,.modal th{padding:3px 5px}.card.t td,.card.t th{padding:3px 5px}.pl tr.b td{font-weight:700;background:#f8fafc}
  .appr{border:1px solid #fde68a;background:#fffbeb;border-radius:8px;padding:9px 12px}
  .field label{display:block;font-size:9.5px;color:var(--muted);margin-bottom:2px}
  .gridf{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  .ctl2{height:26px;border:1px solid var(--border);border-radius:6px;background:#fff;padding:0 8px;display:flex;align-items:center;font-size:10px}
  .ctl2.ro{background:var(--neu-bg);color:var(--neu)}
  .num{display:inline-flex;width:15px;height:15px;border-radius:50%;background:var(--ink);color:#fff;font-size:9px;font-weight:700;align-items:center;justify-content:center;margin-right:5px}
`
const side = (sub) => `<aside class="side"><div class="brand">beddora</div><div class="nav">Dashboard</div><div class="nav on">Procurement</div>
  <div class="sub ${sub === 'po' ? 'on' : ''}">Purchase Orders</div><div class="sub ${sub === 'pf' ? 'on' : ''}">PO Forecast <span class="pill info" style="font-size:8px;padding:0 5px">NEW</span></div><div class="sub">Containers</div><div class="sub">Products</div>
  <div class="nav">Shipping</div><div class="nav">Inventory</div><div class="nav">Finance</div></aside>`
const shell = (n, title, body, sub = 'po', crumb = 'Procurement › Purchase Orders') => `
<section class="page"><div class="doc"><span>Beddora · ${crumb}</span><span>${n} / 7 · ${title}</span></div>
  <div class="app">${side(sub)}<div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content">${body}</div></div></div></section>`

// cumulative cash chart (red = money still out, green = back), from the engine
function chart(w = 520, h = 100) {
  const mm = X.tM, n = mm.length, pad = 30, bw = (w - pad) / n
  const hi = Math.max(0, ...mm.map((x) => x.cum)), lo = Math.min(0, ...mm.map((x) => x.cum)), rng = hi - lo || 1
  const y = (v) => 6 + ((hi - v) / rng) * (h - 8), y0 = y(0)
  let s = `<svg viewBox="0 0 ${w} ${h + 16}" width="100%" style="display:block"><line x1="${pad}" x2="${w}" y1="${y0}" y2="${y0}" stroke="#94a3b8" stroke-width=".7"/>
  <text x="0" y="${y(hi) + 3}" font-size="7.5" fill="#94a3b8">${k(hi)}</text><text x="0" y="${y0 + 3}" font-size="7.5" fill="#94a3b8">$0</text><text x="0" y="${y(lo) + 3}" font-size="7.5" fill="#94a3b8">${k(lo)}</text>`
  mm.forEach((x, i) => {
    const yy = y(x.cum)
    s += `<rect x="${pad + i * bw + 2}" y="${Math.min(yy, y0)}" width="${bw - 4}" height="${Math.max(1, Math.abs(yy - y0))}" rx="1.5" fill="${x.cum < 0 ? '#dc2626' : '#16a34a'}"/><text x="${pad + i * bw + bw / 2}" y="${h + 11}" font-size="7.5" fill="#94a3b8" text-anchor="middle">${x.k}</text>`
  })
  return s + '</svg>'
}
const kpis = `<div class="grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:6px">
 <div class="kpi"><span>Total cost of this PO</span><b>${m(T.invest)}</b><i>CAD, landed at Amazon</i></div>
 <div class="kpi"><span>Cash comes back by</span><b>${X.rec}</b><i>${months} months after the advance</i></div>
 <div class="kpi"><span>Expected profit</span><b>${m(T.profit)}</b><i>after all Amazon fees and costs</i></div>
 <div class="kpi"><span>Return on money (ROI)</span><b>${pc(X.d.roi)}</b><i>target 25%</i></div></div>`
const verdict = `<div class="dec amber"><b>⚠ Review before approving</b><ul>${X.d.reasons.map((r) => `<li>${r.replace('—', '·')}</li>`).join('')}</ul></div>`

// ---------- 1 ----------
const p1 = shell(1, 'What it is and where it fits', `
  <h1>PO Forecast: "if we approve this PO, when does the money come back?"</h1>
  <p class="note">The prototype answers one question for every purchase order: <b>what does it cost, what will it earn, and when is the cash back?</b> It gives a plain verdict (Recommended / Review / Not recommended) so an approver can decide without a spreadsheet. This design puts that into our screens, with our layout and colours, and replaces every typed-in number with data we already hold.</p>
  <div class="cols">
    <div class="panel"><h3>The prototype's 4 tabs, and what they become here</h3>
      <table class="spec"><tr><th>Prototype tab</th><th>In our system</th><th></th></tr>
      <tr><td><b>Purchase Orders</b> (list, edit, approve)</td><td>Already built: the <b>Purchase Orders</b> list and PO form with the approval chain. Not re-built; we add a header button and a verdict column.</td><td><span class="tag have">REUSE</span></td></tr>
      <tr><td><b>PO Forecast</b> (the one we need)</td><td>A <b>PO Forecast button</b> in the PO header opens the new <b>Procurement › PO Forecast</b> page (this PO, or compare every open PO).</td><td><span class="tag need">NEW</span></td></tr>
      <tr><td><b>New SKU launch</b> (competitor price, expected sales)</td><td>A small <b>launch plan</b> on the PO product row, asked only for a product with no sales history.</td><td><span class="tag need">NEW</span></td></tr>
      <tr><td><b>Settings</b> (policy + "comes automatically")</td><td>Only the 4 policy numbers become <b>Settings › PO Forecast</b>. The rest is read live from existing modules (page 6).</td><td><span class="tag need">NEW</span></td></tr></table></div>
    <div class="panel"><h3>How the tabs work with each other</h3><ul class="t">
      <li><b>Purchase Orders → Forecast:</b> every PO shows its verdict chip. The forecast is computed from the PO's own lines, dates, advance % and exchange rate.</li>
      <li><b>New SKU launch → Forecast:</b> a product with no history has no sales speed. Its launch plan (price, expected sales) is what the forecast sells with. Missing plan = the forecast says so and does not guess.</li>
      <li><b>Settings → Forecast:</b> target ROI, cash-back limit and new-SKU ramp decide the verdict colour. Changing them re-colours every PO.</li>
      <li><b>Approved POs → every other PO:</b> approved POs are counted when checking that <b>company bank cash</b> stays above zero, so a PO is judged against the others.</li>
      <li><b>Approval → snapshot:</b> on <i>Approve &amp; lock</i> the forecast is saved; the P&amp;L tab later shows "at approval vs now".</li></ul></div></div>
  <div class="panel"><h3>The idea, step by step</h3>
    <div class="flow"><div><b>1 · Pay</b>Advance % at approval; balance when goods ship; freight + duty at the port; Amazon inbound at receipt.</div><i>›</i>
    <div><b>2 · Arrive</b>ARD (or ERD) → ship → port (container ETA when known) → on sale at Amazon.</div><i>›</i>
    <div><b>3 · Sell</b>Oldest stock sells first at each SKU's speed × season. A new SKU ramps 40% → 70% → 100%.</div><i>›</i>
    <div><b>4 · Get paid</b>Amazon pays about 14 days after each sale, net of returns, commission, FBA, marketing and storage.</div><i>›</i>
    <div class="new"><b>5 · Cash back</b>The day this PO's running money turns positive. Profit and ROI come from the same run.</div></div></div>
  <div class="callout"><b>Scope kept from the prototype:</b> Ecommerce (Beddora) brand, Canada destination, non-rejected POs. Retail and US POs show "Forecast covers Ecommerce · Canada" until extended. All figures in CAD; a USD PO is converted with <b>its own PO exchange rate</b>, not one global rate.</div>`)

// ---------- 2 ----------
const p2 = shell(2, 'On the PO form (where the approver sees it)', `
  <div class="head" style="margin-bottom:4px"><h1>PO-1270 <span class="pill warn" style="font-size:10px">Awaiting approval</span></h1><span style="display:flex;gap:6px"><span class="btn p">PO Forecast <span class="pill warn" style="font-size:8px;padding:0 6px;margin-left:2px">Review</span></span><span class="btn">Back to list</span></span></div>
  <p class="note">The PO form gets <b>one new button in the header</b>, next to Back to list. The user opens the PO, clicks <b>PO Forecast</b>, and lands on the PO Forecast page for this PO (pages 3 to 5). The PO form itself stays as it is.</p>
  <div class="cols" style="grid-template-columns:1.35fr 1fr;align-items:start">
  <div>
    <div class="panel"><h3>Supplier &amp; order details <small class="faint" style="font-weight:400">(unchanged)</small></h3>
      <div class="gridf"><div class="field"><label>Supplier</label><div class="ctl2">T.C Terrytex Limited</div></div><div class="field"><label>Platform</label><div class="ctl2">Ecommerce</div></div><div class="field"><label>Destination</label><div class="ctl2">CA</div></div><div class="field"><label>Currency · rate</label><div class="ctl2">USD · 1.3800</div></div>
      <div class="field"><label>ERD</label><div class="ctl2">15 Mar 2027</div></div><div class="field"><label>ARD</label><div class="ctl2 ro">—</div></div><div class="field"><label>Advance %</label><div class="ctl2">15%</div></div><div class="field"><label>Balance</label><div class="ctl2">Against B/L on sight</div></div></div></div>
    <div class="appr" style="margin-top:8px;margin-bottom:8px"><b style="font-size:11.5px">Awaiting admin approval</b><div class="muted" style="font-size:10px;margin:2px 0 6px">Submitted 9 Dec by Salman. Once approved, every field on this PO is locked permanently.</div>
      <div class="field"><label>Remarks (required to approve or reject)</label><div class="ctl2" style="height:22px"></div></div>
      <div class="fact" style="margin-top:6px"><span class="btn">Reject</span><span class="btn p">Approve &amp; lock</span></div></div>
    <div class="panel"><h3>Products</h3><table><tr><th class="l">SKU</th><th>Units</th><th>Unit price (USD)</th><th>Launch plan</th></tr>
      <tr><td class="l mono">BDRPURE-TOWEL24PK-GREY-CAN</td><td>864</td><td>5.40</td><td class="faint">has sales history</td></tr>
      <tr><td class="l mono">BDRPURE-CABANATOWELS-CAN</td><td>748</td><td>11.84</td><td><span class="pill ok">Plan added</span> <span class="link">Edit</span></td></tr></table></div>
  </div>
  <div>
    <div class="panel"><h3>PO Forecast button (header)</h3><ul class="t">
      <li>Primary <code>Button</code> in the PO header actions. Its small badge shows the verdict (Recommended / Review / Not recommended) in the usual <code>Badge</code> tones, so the approver sees the result before opening it.</li>
      <li>Click goes to <code>Procurement › PO Forecast</code> with this PO already selected (<code>?poId=</code>). The page has a "← Back to PO-1270" link.</li>
      <li>Shown for <b>Draft, Pending, Approved</b>; hidden for Rejected. A Draft works too, so a weak PO is caught <b>before</b> it is submitted.</li>
</ul></div>
    <div class="panel"><h3>Reuses, no new look</h3><ul class="t">
      <li><code>ApprovalPanel</code> and <code>ApprovalStepper</code> stay as they are. The prototype's "Approve as Khanjan, step 2 of 3" is what we already have, with remarks.</li>
      <li>Money uses <code>formatCurrencyAmount</code>; dates use the PO date helpers.</li>
      <li>Permission: anyone who can open the PO sees the bar; <b>cost, profit and ROI</b> need the same right that shows payment amounts today. Without it the button is hidden.</li></ul></div>
    <div class="panel"><h3>After approval</h3><ul class="t">
      <li>The bar stays. The P&amp;L tab adds <b>At approval vs now</b> from the saved snapshot.</li>
      <li>When a container gets an ETA, or the ARD is entered, "now" updates; the snapshot never changes.</li></ul></div>
  </div></div>`)

// ---------- 3 ----------
const prow = X.lines.map((l) => `<tr><td class="l mono" style="font-size:9px">${l.code.replace('BDRPURE-', '')}${l.isNew ? ' <span class="pill warn">NEW SKU</span>' : ''}</td><td>${l.units}</td><td>$${l.unit.toFixed(2)}</td><td>$${l.price.toFixed(2)}</td><td class="${l.profit < 0 ? 'neg' : ''}">$${(l.profit / l.units).toFixed(2)}</td><td>${l.last}</td></tr>`).join('')
const p3 = shell(3, 'Forecast: Summary tab', `
  <p class="note" style="margin-bottom:5px">This is the PO Forecast page for one PO, reached from the PO header button. Figures come from the prototype's own engine on its sample PO-1270.</p>
  <div class="modal">
    <div class="mh"><b>PO Forecast · PO-1270 <span class="pill warn">Awaiting approval</span></b><span class="btn">← Back to PO-1270</span></div>
    <div class="seg" style="margin-bottom:8px"><span class="on">Summary</span><span>P&amp;L</span></div>
    ${verdict}${kpis}
    <div class="grid" style="grid-template-columns:1.25fr 1fr;margin-bottom:8px">
      <div class="card"><h3>Cash position of this PO by month <small>red = money still out · green = back plus profit</small></h3>${chart(470, 40)}</div>
      <div class="card"><h3>Timeline</h3><div class="tl" style="grid-template-columns:1fr 1fr">
        <div><span class="muted">1. Pay advance</span><b>${X.tc.d0}</b><span class="faint">15% of PO</span></div><div><span class="muted">2. Goods ready</span><b>${X.tc.ready}</b><span class="faint">ERD</span></div>
        <div><span class="muted">3. Selling on Amazon</span><b>${X.tc.dn}</b><span class="faint">estimated</span></div><div><span class="muted">4. Cash back</span><b>${X.rec}</b><span class="faint">all sold by ${X.sellEnd}</span></div></div></div></div>
    <div class="grid" style="grid-template-columns:1.4fr 1fr">
      <div class="card"><h3>Products</h3><table><tr><th class="l">SKU</th><th>Units</th><th>Cost / unit</th><th>Sell price</th><th>Profit / unit</th><th>Sold out by</th></tr>${prow}</table></div>
      <div class="card"><h3>What if things go worse?</h3><table><tr><th class="l">If…</th><th>Cash back by</th><th>Profit</th></tr>
        <tr><td class="l">Sales are 30% slower</td><td>${X.slow.rec}</td><td>${m(X.slow.p)}</td></tr><tr><td class="l">Price drops 10%</td><td>${X.cheap.rec}</td><td>${m(X.cheap.p)}</td></tr></table>
        </div></div>
  </div>`)

// ---------- 4 ----------
const PL = [['Gross sales', T.gross], ['Less: returns', -T.ret], ['Net sales', T.net, 1], ['Product cost (unit price × PO rate)', -T.prod], ['Freight + duty + clearing', -T.fd], ['Shipment to FBA', -T.ib], ['Fixed PO cost (brokerage, inspection)', -T.fixed], ['Amazon commission', -T.comm], ['FBA fees', -T.fba], ['Marketing', -T.mkt], ['Storage', -T.stor], ['Net profit before tax', T.profit, 1]]
const p4 = shell(4, 'Forecast: P&L tab', `
  <p class="note" style="margin-bottom:5px">Same page, second tab: profit line by line, SKU break-even, money by month, a stress test, and (approved POs) how the forecast moved since approval.</p>
  <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start">
  <div>
    <div class="card t" style="margin-bottom:6px"><h3>Profit &amp; Loss <small>CAD · % of net sales</small></h3><table class="pl"><tr><th class="l">Line</th><th class="n">CAD</th><th class="n">% net</th></tr>
      ${PL.map(([a, v, b]) => `<tr class="${b ? 'b' : ''}"><td class="l">${a}</td><td class="n">${m(v)}</td><td class="n muted">${(v / T.net * 100).toFixed(1)}%</td></tr>`).join('')}</table>
      <div class="muted" style="font-size:9.5px;margin-top:3px">${Math.round(T.units)} units sold; costs of all ${T.qty} units included.</div></div>
    <div class="card t"><h3>At approval vs now <small>approved POs only</small></h3><table><tr><th class="l">Item</th><th>At approval</th><th>Now</th><th>Change</th></tr>
      <tr><td class="l">Total cost</td><td>${m(T.invest * 0.97)}</td><td>${m(T.invest)}</td><td class="neg">+${m(T.invest * 0.03)}</td></tr><tr><td class="l">Profit</td><td>${m(T.profit * 1.08)}</td><td>${m(T.profit)}</td><td class="neg">−${m(T.profit * 0.08)}</td></tr>
      <tr><td class="l">Cash back by</td><td>12 Aug 2027</td><td>${X.rec}</td><td class="neg">later</td></tr></table>
      <div class="faint" style="font-size:9.5px;margin-top:3px">Mock values: the sample PO is still pending.</div></div>
  </div>
  <div>
    <div class="card t" style="margin-bottom:6px"><h3>SKU detail</h3><table><tr><th class="l">SKU</th><th>Landed / unit</th><th>Profit</th><th>ROI</th><th>Break-even units</th></tr>
      ${X.lines.map((l) => `<tr><td class="l mono" style="font-size:9px">${l.code.replace('BDRPURE-', '')}${l.isNew ? ' <span class="pill warn">NEW</span>' : ''}</td><td>$${l.unit.toFixed(2)}</td><td>${m(l.profit)}</td><td class="${l.roi < 25 ? 'neg' : ''}">${pc(l.roi)}</td><td>${l.be > l.units ? 'More than ordered' : l.be + ' of ' + l.units}</td></tr>`).join('')}</table>
      <div class="muted" style="font-size:9.5px;margin-top:3px">Red = below target ROI. The new SKU is why the verdict is "Review".</div></div>
    <div class="card t" style="margin-bottom:6px"><h3>Risk scenarios</h3><table><tr><th class="l">Scenario</th><th>Profit</th><th>ROI</th><th>Cash back by</th></tr>
      ${X.sc.map((s) => `<tr><td class="l">${s.a}</td><td class="${s.p < 0 ? 'neg' : ''}">${m(s.p)}</td><td class="${s.roi < 25 ? 'neg' : ''}">${pc(s.roi)}</td><td>${s.rec || '<span class="neg">Not recovered</span>'}</td></tr>`).join('')}</table></div>
    <div class="card t"><h3>Money by month <small>paid out · received from Amazon · running total</small></h3><table><tr><th class="l">Month</th><th>Paid out</th><th>Received</th><th>Running total</th></tr>
      ${X.tM.filter((_, i) => [0, 3, 5, 8, 12].includes(i)).map((x) => `<tr><td class="l">${x.k}</td><td>${m(x.out)}</td><td>${m(x.in)}</td><td class="${x.cum < 0 ? 'neg' : 'pos'}">${m(x.cum)}</td></tr>`).join('')}</table><div class="faint" style="font-size:9.5px">5 of 13 months shown; the screen lists all.</div></div>
  </div></div>`)

// ---------- 5 ----------
const rows = X.all.map((a) => `<tr><td class="l mono">${a.po}</td><td class="l">${a.sup.split(' ').slice(0, 3).join(' ')}</td><td>${a.units.toLocaleString('en-CA')}</td><td>${a.st === 'approved' ? '<span class="pill ok">Approved</span>' : '<span class="pill warn">Pending</span>'}</td><td>${m(a.inv)}</td><td>${m(a.profit)}</td><td>${pc(a.roi)}</td><td><span class="pill ${a.c === 'green' ? 'ok' : a.c === 'amber' ? 'warn' : 'bad'}">${a.c === 'green' ? '✔ Recommended' : a.c === 'amber' ? '⚠ Review' : '⛔ Not rec.'}</span></td><td>${a.rec}</td></tr>`).join('')
const p5 = shell(5, 'PO Forecast page, launch plan, settings', `
  <div class="head" style="margin-bottom:4px"><h1>PO Forecast</h1><span class="seg"><span>All open POs</span><span class="on">One PO</span></span></div>
  <p class="note">The header button lands on "One PO" (pages 3 and 4). "All open POs", shown below, replaces the prototype's PO picker: a table of every open PO with its verdict, so approvers compare before opening one. The cash card shows the part the prototype hid inside the verdict: the <b>whole company's bank cash</b> after all approved POs.</p>
  <div class="grid" style="grid-template-columns:1.6fr 1fr;margin-bottom:8px;align-items:start">
    <div class="card"><h3>Open POs <small>Ecommerce · Canada · click a row to open its forecast</small></h3><table><tr><th class="l">PO</th><th class="l">Supplier</th><th>Units</th><th>Status</th><th>Total cost</th><th>Profit</th><th>ROI</th><th>Verdict</th><th>Cash back</th></tr>${rows}</table></div>
    <div class="card"><h3>Company cash with all these POs <small>from bank profiles</small></h3>
      <div class="row"><span>Bank cash today</span><b>$50,000</b></div><div class="row"><span>Lowest point</span><b>${m(X.low)}</b></div><div class="row"><span>On</span><b>${X.lowDay}</b></div>
      <div class="callout" style="margin-bottom:0">If the lowest point goes below $0, the PO that causes it is <b>marked Not recommended</b>.</div></div></div>
  <div class="cols">
    <div class="panel"><h3><span class="num">A</span>Launch plan (PO product row, new SKU only)</h3>
      <div class="gridf" style="grid-template-columns:repeat(3,1fr)"><div class="field"><label>Competitor (name or ASIN)</label><div class="ctl2">Competitor A</div></div><div class="field"><label>Competitor price (CAD)</label><div class="ctl2">59.99</div></div><div class="field"><label>Competitor sales / month</label><div class="ctl2">450</div></div>
      <div class="field"><label>Our selling price (CAD)</label><div class="ctl2">54.99</div></div><div class="field"><label>Our expected sales / month</label><div class="ctl2">120</div></div><div class="field"><label>Launch marketing % of sales</label><div class="ctl2">15</div></div>
      <div class="field"><label>FBA fee / unit (CAD)</label><div class="ctl2">9.50</div></div><div class="field"><label>CBM per unit</label><div class="ctl2 ro">0.0146 · from product</div></div></div>
      <div class="muted" style="font-size:9.5px;margin-top:4px">One drawer, react-hook-form + zod (price, sales, FBA fee above 0; marketing 0 to 100). Competitor fields are optional: they inform the reader, only "our" fields drive the numbers.</div></div>
    <div class="panel"><h3><span class="num">B</span>Settings › PO Forecast <small class="faint" style="font-weight:400">only what management decides</small></h3>
      <div class="gridf" style="grid-template-columns:repeat(2,1fr)"><div class="field"><label>Target return (ROI %) to recommend approval</label><div class="ctl2">25</div></div><div class="field"><label>Cash should come back within (days)</label><div class="ctl2">300</div></div>
      <div class="field"><label>New SKU: month 1 sales % of expected</label><div class="ctl2">40</div></div><div class="field"><label>New SKU: month 2 sales % of expected</label><div class="ctl2">70</div></div></div>
      <div class="muted" style="font-size:9.5px;margin-top:4px">Everything the prototype lists under "Comes automatically" is <b>not</b> editable here. Each value is read from its own module (page 6): one source of truth, no second copy to keep in step.</div></div></div>`, 'pf', 'Procurement › PO Forecast')

// ---------- 6 ----------
const src = [
  ['Item prices, units, advance %, exchange rate, ERD / ARD', 'PO form: <code>po_orders</code>, <code>po_order_lines</code>', 'have'],
  ['Container ETA (replaces the estimated port date)', 'Containers + packaging lists linked to the PO', 'have'],
  ['Freight + duty + clearing per unit (known SKU)', 'Containers › SKU Landed Cost', 'have'],
  ['Fixed cost per PO, freight per CBM', 'Containers › Cost Analysis (average of past containers)', 'have'],
  ['Days: ready → shipped → port → Amazon', 'Average of past containers (ARD→ETD, ETD→ETA, ETA→received)', 'have'],
  ['Selling price, Amazon commission, FBA fee, marketing, returns per SKU', 'Breakeven Analysis + product catalogue economics', 'have'],
  ['Units sold per month, season by month', 'Inventory Planner (units sold) + Profit reports by month', 'have'],
  ['Stock on hand and its cost (sells first)', 'Warehouse Inventory + SKU Landed Cost', 'have'],
  ['Storage rate per cu.ft (Jan–Sep / Oct–Dec)', 'Profit › storage fee (rates Amazon billed)', 'have'],
  ['Amazon pays after N days', 'Channel settlement cycle (Profit › settlement)', 'have'],
  ['Bank cash today', 'Finance › Bank profiles (sum of balances)', 'have'],
  ['USD → CAD for the PO', 'PO exchange rate, else Finance › FX daily rate', 'have'],
  ['Payments already made on this PO', 'Finance payment requests: real paid amounts replace the advance / balance assumption', 'have'],
  ['Competitor + expected sales for a new SKU', 'Launch plan (page 5A)', 'need'],
  ['Target ROI, cash-back days, new-SKU ramp', 'Settings › PO Forecast (page 5B)', 'need'],
  ['Saved forecast at approval', 'New table <code>po_forecast_snapshots</code> (one row per approval)', 'need']]
const p6 = shell(6, 'Where every number comes from', `
  <h1>Nothing typed twice</h1>
  <p class="note">The prototype marks 16 values as "comes automatically" and 4 as management policy. Almost all already exist in our modules. Only three things are new data: the launch plan, the four policy numbers and the approval snapshot.</p>
  <div class="card"><table class="spec"><tr><th style="width:38%">What the forecast needs</th><th>Where it already lives</th><th style="width:60px">Status</th></tr>
  ${src.map(([a, b, s]) => `<tr><td>${a}</td><td>${b}</td><td><span class="tag ${s}">${s === 'have' ? 'HAVE' : 'NEW'}</span></td></tr>`).join('')}</table></div>
  <div class="callout">Where data is missing (a SKU never shipped, no container yet) the forecast uses the prototype's estimate and marks the line <b>"est."</b> in the P&amp;L, so the approver knows which numbers are guesses.</div>`)

// ---------- 7 ----------
const p7 = shell(7, 'Rules, build plan, decisions', `
  <div class="cols">
  <div>
    <div class="panel"><h3>Verdict rules (from the prototype, kept as is)</h3><table class="spec">
      <tr><td><span class="pill bad">Not recommended</span></td><td>Cash never comes back · ROI below target · company bank cash goes below $0 · some units may never sell</td></tr>
      <tr><td><span class="pill warn">Review before approving</span></td><td>Cash back later than the limit · includes a new SKU · units sit at Amazon more than 6 months</td></tr>
      <tr><td><span class="pill ok">Recommended</span></td><td>None of the above; the reasons list says why it is good</td></tr></table>
      <div class="eq" style="margin-top:6px">ROI = profit ÷ total landed cost</div> <div class="eq">Cash back = day this PO's running money turns ≥ 0</div></div>
    <div class="panel"><h3>Backend (bbeddora, <code>procurement/po-forecast</code>)</h3><ul class="t">
      <li><b>Engine = one pure function</b> <code>runForecast(inputs, scenario)</code>: no database, no clock. Unit-testable; first test is the prototype's own PO-1270 numbers.</li>
      <li><b>Inputs gathered by small providers</b>, one per source on page 6, each behind an interface. The engine never learns where data came from; a new source is a new provider.</li>
      <li><b>Verdict = a list of rules</b> (<code>RoiRule</code>, <code>BankCashRule</code>, <code>NewSkuRule</code>, …), each returning red / amber / good + reason. Adding a rule never edits another (open/closed).</li>
      <li><b>Scenarios are data</b> (<code>{speed, price, cost}</code>): "30% slower" and "All three together" are the same call, not copies of code.</li>
      <li>Endpoints: <code>GET /po-forecast?poId=</code> and <code>GET /po-forecast/overview</code>. The snapshot is written inside the existing approve transaction. Read-only otherwise.</li></ul></div>
  </div>
  <div>
    <div class="panel"><h3>Frontend (fbeddora)</h3><ul class="t">
      <li><code>features/procurement/po-forecast/</code>: <code>PoForecastButton</code> (header), <code>PoForecastView</code> (Summary / P&amp;L with <code>SegmentedToggle</code>), <code>PoForecastScreen</code>, <code>LaunchPlanDrawer</code>.</li>
      <li>One RTK Query endpoint in <code>services/api</code>; tables on <code>design-system/tables</code>; chart on the same recharts setup as the PO dashboard; chips on <code>Badge</code> / <code>StatusBadge</code>.</li>
      <li>Forms: react-hook-form + zod; toasts through <code>useApiFeedback</code>. No new library.</li>
      <li>The one-PO view and the all-POs table share the <b>same</b> components with different props: no screen draws its own copy.</li></ul></div>
    <div class="panel"><h3>Edge cases handled</h3><ul class="t">
      <li>Draft with a blank line or price: the page says what is missing; no partial numbers.</li>
      <li>Same SKU twice, units not whole, advance outside 0–100: blocked by the PO's own validation, so the forecast never runs on bad data.</li>
      <li>Goods already on Amazon (ready date far in the past): "close this PO" message, as in the prototype.</li>
      <li>Approved PO unlocked and edited: forecast recalculates; the original approval snapshot is kept.</li></ul></div>
    <div class="panel"><h3>Decisions for you</h3><ul class="t">
      <li><b>Does the verdict block approval?</b> Designed as advice only. Should "Not recommended" require an extra remark?</li>
      <li><b>Who sees cost / profit / ROI?</b> Proposed: whoever can see payment amounts.</li>
      <li><b>Scope:</b> Ecommerce · Canada first. Add Retail and US in a second release?</li>
      <li><b>Prototype gaps:</b> its "max cover (months)" and income-tax settings feed no rule yet. Left out unless you want them.</li></ul></div>
  </div></div>`, 'pf', 'Procurement › PO Forecast')

fs.writeFileSync(path.join(dir, 'po-forecast-design.html'), `${base}\n${extra}\n</style>\n</head>\n<body>\n${p1}\n${p2}\n${p3}\n${p4}\n${p5}\n${p6}\n${p7}\n</body></html>\n`)
