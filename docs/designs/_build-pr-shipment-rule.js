// Builds payment-request-shipment-rule-design.html on the shared design-pdf shell.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n').replace('FBM Dashboard design (Shipping > Orders)', 'Payment request approval: shipment rule')
const extra = `
  .rule{display:grid;grid-template-columns:150px 1fr;border:1px solid var(--border);border-radius:8px;background:#fff;overflow:hidden}
  .rl{border-right:1px solid var(--border);padding:8px;font-size:9.5px;background:var(--soft)}
  .rl h5{margin:6px 0 3px;font-size:8.5px;color:var(--faint);letter-spacing:.06em}.rl div{padding:4px 6px;border-radius:5px}.rl .on{background:#e5e7eb;font-weight:700}
  .rb{padding:10px 12px}.rb h4{margin:0;font-size:13px}.rb p{margin:2px 0 8px;color:var(--muted);font-size:9.5px}
  .step{border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:4px;background:#fff;position:relative}
  .step.ship{border-color:#f59e0b;background:#fffbeb}.step.oth{border-color:#93c5fd;background:#eff6ff}
  .sh{display:flex;gap:8px;align-items:center;font-size:10px;flex-wrap:wrap}
  .n{width:18px;height:18px;border-radius:50%;background:#2563eb;color:#fff;font-weight:700;font-size:10px;line-height:18px;text-align:center;flex:none}
  .sel{border:1px solid var(--border);border-radius:6px;padding:3px 8px;background:#fff;font-size:9.5px}.sel::after{content:" ▾";color:var(--faint)}
  .sel.hl{border-color:#f59e0b;box-shadow:0 0 0 1px #f59e0b inset;font-weight:700}
  .per{border:1px solid var(--border);border-radius:6px;background:#fff;display:flex;align-items:center;gap:8px;padding:4px 8px;margin-top:4px;font-size:9.5px}.per b{width:92px}
  .who{background:#e0f2fe;border-radius:999px;padding:2px 8px;font-size:9.5px}
  .flow{text-align:center;font-size:9px;color:var(--faint);margin:2px 0}
  .done{background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:6px 10px;font-size:9.5px;font-weight:600}
  .badge{font-size:8.5px;font-weight:800;padding:1px 7px;border-radius:4px;letter-spacing:.03em}
  .b-all{background:#e5e7eb;color:#374151}.b-sh{background:#fde68a;color:#92400e}.b-ot{background:#bfdbfe;color:#1e40af}
  .call{position:absolute;right:-6px;top:-8px;background:#111827;color:#fff;border-radius:999px;font-size:8.5px;padding:1px 7px}
  .seg{display:inline-flex;border:1px solid var(--border);border-radius:7px;overflow:hidden;background:#fff}
  .seg span{padding:5px 11px;font-size:10px;border-right:1px solid var(--border)}.seg span:last-child{border:0}.seg .on{background:#111827;color:#fff;font-weight:700}
  .path{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
  .pn{border-radius:6px;padding:3px 8px;font-size:9.5px;font-weight:600}.pn.s{background:#fde68a;color:#92400e}.pn.o{background:#bfdbfe;color:#1e40af}.pn.a{background:#e5e7eb}.pn.skip{background:#fff;border:1px dashed var(--border);color:var(--faint);text-decoration:line-through}
  .panel{background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:9px}.panel h3{margin:0 0 5px;font-size:12px}
  .g2{display:grid;grid-template-columns:1.35fr 1fr;gap:12px}
`
const pn = (c, t) => `<span class="pn ${c}">${t}</span>`
const arr = '<span class="faint">→</span>'
const head = (t, n) => `<div class="doc"><span>Settings › Approvals › Payment request · Submit</span><span>${n}/4 · Design preview</span></div><h2>${t}</h2>`
const step = (no, badge, bcls, cls, completion, body) => `<div class="step ${cls}"><div class="sh"><span class="n">${no}</span>Move on when <span class="sel">${completion}</span><span class="badge ${bcls}">${badge}</span></div>${body}</div><div class="flow">↓ when approved</div>`
const adder = (t) => `<span class="sel" style="color:var(--muted)">+ Add person or department head</span> ${t}`
const sel = (cls, t) => `<span class="sel ${cls||''}">${t}</span>`

const p1 = `<section class="page">${head('1 · One rule, steps tagged by what they apply to', 1)}
<p class="note">Same screen as today. Each step gets one new control, <b>Applies to</b>. There is no "All payments" option; a step that serves everyone ticks Shipment + Other payments. Steps can sit in any order, so a shipment step can be first, middle or last. Nothing changes for a rule that has no shipment step.</p>
<div class="g2"><div class="rule"><div class="rl"><h5>PROCUREMENT</h5><div>PO · Submit</div><div>Invoice · Submit</div><div>Price analysis · Approve</div><h5>FINANCE</h5><div class="on">Payment request · Submit</div></div>
<div class="rb"><h4>Payment request · Submit</h4><p>Runs when the Submit button on a payment request is used.</p>
${step(1, 'SHIPMENT + OTHER', 'b-all', '', 'Any one approves', `<div style="margin-top:6px" class="sh">${sel('hl', 'Applies to: Shipment, Other payments')}<span class="sel" style="color:var(--muted)">+ Add person or department head</span><span class="who">Radhika ×</span></div>`)}
${step(2, 'SHIPMENT ONLY', 'b-sh', 'ship', 'Any one approves', `<div style="margin-top:6px" class="sh">${sel('hl', 'Applies to: Shipment')}<span class="sel">Different people per shipment type</span></div><div class="per"><b>FBA shipment asks</b><span class="sel" style="color:var(--muted)">+ Add person</span><span class="who">Ali Irtiza ×</span></div><div class="per"><b>WFS shipment asks</b><span class="sel" style="color:var(--muted)">+ Add person</span><span class="who">Khanjan Thaker ×</span></div><div class="call">new</div>`)}
${step(3, 'OTHER PAYMENTS', 'b-ot', 'oth', 'Any one approves', `<div style="margin-top:6px" class="sh">${sel('hl', 'Applies to: Other payments')}<span class="sel" style="color:var(--muted)">+ Add person or department head</span><span class="who">Salman Rehan ×</span></div><div class="call">new</div>`)}
<div class="done">✓ Request is approved and goes to Payment process <span class="faint" style="font-weight:400">(final outcome, fixed by the action)</span></div></div></div>
<div>
<div class="panel"><h3>Live path preview (read only, under the steps)</h3>
<div class="muted" style="font-size:9.5px;margin-bottom:3px">Request paying against an FBA or WFS shipment</div><div class="path">${pn('a', '1 Radhika')}${arr}${pn('s', '2 Ali / Khanjan by type')}${arr}${pn('skip', '3 Salman')}${arr}<span class="pill ok">Payment process</span></div>
<div class="muted" style="font-size:9.5px;margin:8px 0 3px">Request paying against Invoice, PO or Sample</div><div class="path">${pn('a', '1 Radhika')}${arr}${pn('skip', '2 shipment step')}${arr}${pn('o', '3 Salman')}${arr}<span class="pill ok">Payment process</span></div></div>
<div class="panel"><h3>What the user sees change</h3><ul class="t"><li><b>Applies to</b> multi-select on every step: <b>Shipment</b> and <b>Other payments</b> (Invoice, PO, Sample). Existing steps load as Other payments, so nothing changes.</li><li>A colored badge makes the scope readable at a glance.</li><li>Drag to reorder as today. Shipment steps may go anywhere.</li><li>Live path preview shows both routes, so nobody has to guess what runs.</li></ul></div></div></div></section>`

const p2 = `<section class="page">${head('2 · The Applies to control, close up', 2)}
<div class="cols"><div>
<div class="panel"><h3>Applies to (per step, multi-select)</h3>
<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;background:#fff;font-size:10px">
<div><b>☑ Shipment</b> <span class="muted">FBA, WFS</span></div>
<div style="margin-top:4px"><b>☑ Other payments</b> <span class="muted">(checks all three below)</span></div>
<div style="padding-left:18px;color:var(--neu)">☑ Invoice &nbsp; ☑ PO &nbsp; ☑ Sample</div></div>
<ul class="t"><li>Tick <b>Other payments</b> alone, the usual case. Existing steps load like this.</li><li>Tick <b>Shipment</b> alone for a shipment-only step.</li><li>Tick both when the same person approves everything.</li><li>Untick Other payments and tick only <b>PO</b> (or Invoice, Sample) to give one type its own step.</li></ul></div>
<div class="panel"><h3>Shipment step people</h3>
<div class="per"><b>Same people for all shipments</b><span class="sel">Any shipment type</span></div>
<div class="per"><b>Different people per type</b><span class="sel hl">FBA, WFS</span></div>
<p class="muted" style="font-size:9.5px;margin:6px 0 0">Reuses the existing "Different people per brand" pattern. The shipment's channel picks the list, so only those people are asked and notified. A type left empty is blocked on save, so no request can get stuck.</p></div></div>
<div>
<div class="panel"><h3>Save-time checks</h3><ul class="t"><li>Every step needs at least one person (as today). A per-type shipment step needs people for FBA and WFS.</li><li>Every type (Invoice, PO, Sample, Shipment) must be covered by at least one step, otherwise Save is blocked: "Sample payments would have no approver".</li><li>If Other payments is split by type, a shipment step is required, because there is no single list for shipments to fall back to.</li><li>Reordering never changes who is asked, only the order.</li></ul></div>
<div class="panel"><h3>Left list badge</h3><div class="rl" style="border:0;background:none;padding:0"><div class="on" style="display:flex;justify-content:space-between">Payment request · Submit <span class="badge b-sh">4 steps · shipment rule on</span></div></div><p class="muted" style="font-size:9.5px;margin:6px 0 0">The sidebar hint tells you at a glance that this rule routes shipments separately.</p></div>
<div class="panel"><h3>Why not two tabs</h3><p style="margin:0;font-size:10px">Two tabs would copy the whole editor, drag, per-type people, notifications and save logic, and a shared step like "Radhika first" would have to be kept in sync by hand. One list with a scope field reuses all of it.</p></div></div></div></section>`

const rowS = (a, b, c, d) => `<tr><td class="l">${a}</td><td class="l">${b}</td><td class="l"><div class="path">${c}</div></td><td class="l">${d}</td></tr>`
const p3 = `<section class="page">${head('3 · What runs at Submit time', 3)}
<p class="note">At Submit the code reads the request's Paying against, picks the matching steps, and saves that list on the approval (like today, so editing the rule later never reroutes a request in flight).</p>
<div class="panel"><table class="spec"><thead><tr><th class="l" style="width:24%">Request</th><th class="l" style="width:24%">Rule setup</th><th class="l">Route that runs</th><th class="l" style="width:20%">Result</th></tr></thead><tbody>
${rowS('Shipment, FBA', 'Has a Shipment step (above)', `${pn('a', 'Radhika')}${arr}${pn('s', 'Ali Irtiza')}`, 'Shipment rule used')}
${rowS('Shipment, WFS', 'Has a Shipment step (above)', `${pn('a', 'Radhika')}${arr}${pn('s', 'Khanjan Thaker')}`, 'Shipment rule used')}
${rowS('Invoice, PO or Sample', 'Has a Shipment step (above)', `${pn('a', 'Radhika')}${arr}${pn('o', 'Salman Rehan')}`, 'Other steps used')}
${rowS('Shipment, FBA', 'No Shipment step set up', `${pn('a', 'Radhika')}${arr}${pn('o', 'Salman Rehan')}`, 'Falls back to current rule')}
${rowS('Invoice, PO or Sample', 'No Shipment step set up', `${pn('a', 'Radhika')}${arr}${pn('o', 'Salman Rehan')}`, 'Exactly as today')}
${rowS('PO', 'Step 3 split: PO only (Salman), Invoice and Sample (Ayesha)', `${pn('a', 'Radhika')}${arr}${pn('o', 'Salman Rehan')}`, 'Per-type step used')}
</tbody></table></div>
<div class="cols"><div class="panel"><h3>Selection rule (one line)</h3><span class="eq mono">steps = steps including the request's type; shipment with none falls back to Other payments</span><p class="muted" style="margin:5px 0 0;font-size:9.5px">If no step includes Shipment, shipment requests take the Other payments path. Zero change for today's setup.</p></div>
<div class="panel"><h3>Notifications tab</h3><p style="margin:0;font-size:10px">Unchanged. Only the people on the picked route are notified, the same way the brand-based rule works now.</p></div></div></section>`

const p4 = `<section class="page">${head('4 · Build notes and decisions', 4)}
<div class="cols"><div><div class="panel"><h3>Build, in order</h3><ul class="t">
<li><b>Data</b>: a set of payment types per step (<span class="mono">INVOICE, PO, SAMPLE, SHIPMENT</span>) on rule steps, and a shipment channel (<span class="mono">FBA | WFS</span>) on assignees, next to the existing platform tag. Migration backfills Invoice, PO, Sample, so no rule changes behavior.</li>
<li><b>Resolver</b>: one small function takes the rule and the request context and returns the steps. Registered per action, so PO and invoice rules are untouched (open for extension).</li>
<li><b>Payment request action</b>: supplies the context, which is just whether Paying against is Shipment and its channel.</li>
<li><b>Editor</b>: Applies to multi-select and per-shipment-type people reuse the current step row and per-brand component. Add the live path preview.</li>
<li><b>Save validation</b> in the rules service, plus a test for each row of the table on the previous page.</li></ul></div></div>
<div><div class="panel"><h3>Decisions for you</h3><ul class="t">
<li><b>1. Isolation:</b> as drawn, a shipment never runs Other-payments-only steps, and Invoice, PO and Sample never run Shipment-only steps. Confirm.</li>
<li><b>2. Batch requests</b> that mix FBA and WFS shipments: ask everyone from both types, or block mixing types in one batch?</li>
<li><b>3. Shipment channels:</b> only FBA and WFS, or should any new shipment type be selectable later?</li>
<li><b>4. In-flight requests</b> keep the route they started with. Right?</li></ul></div>
<div class="panel"><h3>Not included</h3><p style="margin:0;font-size:10px">Rules by amount, partner or currency. The Applies to idea can extend to them later, but nothing here builds for them.</p></div></div></div></section>`

fs.writeFileSync(path.join(dir, 'payment-request-shipment-rule-design.html'), `${base}\n${extra}\n</style>\n</head>\n<body>\n${p1}\n${p2}\n${p3}\n${p4}\n</body></html>\n`)
