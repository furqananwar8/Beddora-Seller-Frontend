// Builds receiving-over-scan-preview.html: over-scanned units on Inbound Receiving and how they show in Warehouse Inventory.
const fs = require('fs'), path = require('path')
const dir = __dirname
const src = fs.readFileSync(path.join(dir, 'warehouse-inventory-short-design.html'), 'utf8')
const base = src.slice(0, src.indexOf('</style>')).replace('Warehouse Inventory: Short units', 'Inbound Receiving: over-scanned units')
const extra = `
  .over{color:#b45309;font-weight:700}.ovbg{background:#fffbeb}
  .dim{background:rgba(17,24,39,.35);border-radius:10px;padding:26px 0;display:flex;justify-content:center}
  .dlg{width:620px;background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
  .dlg h3{margin:0 0 4px;font-size:14px}.acts{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}
  .tag2{font-size:9px;font-weight:700;padding:1px 7px;border-radius:999px;background:#fef3c7;color:#92400e;margin-left:5px}
`
const shell = (n, title, body, sub) => `
<section class="page">
  <div class="doc"><span>Beddora · Inventory › ${sub}</span><span>${n} / 5 · ${title}</span></div>
  <div class="app">
    <aside class="side"><div class="brand">beddora</div><div class="nav on">Inventory ▾</div>
      <div class="sub ${sub === 'Warehouse Inventory' ? 'on' : ''}">Warehouse Inventory</div><div class="sub ${sub === 'Inbound Receiving' ? 'on' : ''}">Inbound Receiving</div></aside>
    <div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content">${body}</div></div>
  </div>
</section>`
const sample = '<p class="note"><b>Sample figures</b> taken from the container on your screen (HLBU3166448); the CID number is made up.</p>'

const p1 = shell(1, 'The idea', `
  <h1>Receiving more than the packaging list</h1>${sample}
  <div class="cols">
    <div class="panel"><h3>Today</h3><ul class="t">
      <li>The sheet scans 700 of a 400-unit line ("+300 over") but Good, Damaged and Shortage must add up to the <b>expected 400</b>, so the extra 300 cannot be recorded.</li>
      <li>Actual received is tied to the packaging list, so a container with more units than listed is received at the listed number and the rest is lost from stock.</li></ul></div>
    <div class="panel"><h3>Proposal</h3><ul class="t">
      <li><b>Allow the count to exceed the packaging list.</b> Good + Damaged + Shortage must add up to <b>expected + over</b>.</li>
      <li><b>Confirm first.</b> Pressing Confirm receipt with any over line opens a box: expected vs scanned per SKU, "did you add these by mistake?". Go back, or receive the extra units.</li>
      <li><b>Two history entries per over line</b> in Warehouse Inventory: the packaging-list quantity and the excess, so both are visible.</li></ul></div></div>
  <div class="panel"><h3>The rule, with SKU 1 from your screen</h3>
    <div class="eq">Packaging list 400 · Scanned 700 · Over 300 · Good 700 · Damaged 0 · Short 0 → Actual received 700</div>
    <p style="margin:6px 0 0">Damaged and short are taken out of the <b>packaging-list part first</b>. The excess is added to stock as good units unless the receiver changes the figures before confirming. Short never shows on a line that is over.</p></div>
  <div class="panel"><h3>Flow</h3>
    <div class="flow"><div><b>1 · Scan / type</b>Scanned 700 on a 400 line shows "+300 over" as today.</div><i>›</i>
    <div><b>2 · Adjust</b>Good starts from the scan (700). Receiver may set damaged or short.</div><i>›</i>
    <div class="new"><b>3 · Confirm receipt</b>Over lines? A confirmation box lists each one. Nothing is saved until the receiver agrees.</div><i>›</i>
    <div class="new"><b>4 · Saved</b>Receipt line keeps the packaging-list units and the over units. Stock gets two entries.</div></div></div>`, 'Inbound Receiving')

const row = (i, sku, exp, scan, left, good, dmg, sh, act, over) => `<tr${over ? ' class="ovbg"' : ''}><td>${i}</td><td class="l"><b>${sku}</b></td><td>${exp}</td><td>${scan}${over ? `<div class="over">+${over} over</div>` : ''}</td><td>${left}</td><td><span class="ctl" style="display:inline-flex;width:62px;justify-content:center;height:24px">${good}</span></td><td><span class="ctl" style="display:inline-flex;width:62px;justify-content:center;height:24px">${dmg}</span></td><td><span class="ctl" style="display:inline-flex;width:62px;justify-content:center;height:24px">${sh}</span></td><td><b>${act}</b></td></tr>`
const form = `
  <div class="head"><h1 style="font-size:16px">Receive container</h1></div>
  <div class="panel" style="padding:7px 10px"><span class="muted">CONTAINER</span> <b class="mono">HLBU3166448</b> &nbsp; <span class="muted">PO</span> <b class="mono">PO-1197, PO-1208</b> &nbsp; <span class="muted">PL</span> <b class="mono">PL#5157, PL#5166</b>
    <div class="callout" style="margin:6px 0 0"><b>3 SKUs have more units than the packaging list (+410 in total).</b> They are marked below. You will be asked to confirm when you press Confirm receipt.</div></div>
  <div class="card" style="padding:0;overflow:hidden"><table>
    <tr><th>S#</th><th class="l">SKU</th><th>Expected (PL)</th><th>Scanned so far</th><th>Left to scan</th><th>Good condition</th><th>Damaged</th><th>Shortage</th><th>Actual received</th></tr>
    ${row(1, 'BDR-UNDERPADSPACK4GREYCAN', 400, 700, 0, 700, 0, 0, 700, 300)}
    ${row(2, 'BDR-UNDERPADSPACK4BLUECAN', 700, 760, 0, 760, 0, 0, 760, 60)}
    ${row(3, 'BDR-UNDERPADSPACK4WHITECAN', 700, 400, 300, 400, 0, 300, 400, 0)}
    ${row(4, 'BDR-UNDERPADSPACK4GREYLARGE34', 950, 1000, 0, 1000, 0, 0, 1000, 50)}
    ${row(5, 'BDR-UNDERPADSPACK4BLUELARGE34', 700, 700, 0, 700, 0, 0, 700, 0)}
    <tr style="background:var(--soft)"><td></td><td class="l"><b>Total (8 SKUs)</b></td><td><b>6,450</b></td><td><b>6,208</b></td><td class="r">652</td><td><b>6,208</b></td><td><b>0</b></td><td class="r">652</td><td><b>6,208</b></td></tr></table></div>
  <div class="cols" style="margin-top:8px"><div class="panel"><h3>What changes on this screen</h3><ul class="t">
    <li><b>Good starts from the scan</b>, not capped at the packaging list (it was capped at 400 before).</li>
    <li>The check becomes <b>Good + Damaged + Shortage = Expected + Over</b>; the message says so.</li>
    <li>Over rows are tinted and keep the "+300 over" mark; Actual received = Good + Damaged.</li></ul></div>
  <div class="panel"><h3>Unchanged</h3><ul class="t"><li>Signature, Reset, Cancel, Download PDF and the layout around the table.</li><li>Rows that are not over behave exactly as now.</li></ul></div></div>`
const p2 = shell(2, 'Receive container form', form, 'Inbound Receiving')

const p3 = shell(3, 'Confirmation when units are over', `
  <div class="dim"><div class="dlg">
    <h3>Received more than the packaging list</h3>
    <p style="margin:0 0 6px;color:var(--muted)">3 SKUs have more units than the packaging list expected. Did you enter these numbers by mistake?</p>
    <table><tr><th class="l">SKU</th><th>Packaging list</th><th>Scanned</th><th>Extra</th></tr>
      <tr><td class="l"><b>BDR-UNDERPADSPACK4GREYCAN</b></td><td>400</td><td>700</td><td class="over">+300</td></tr>
      <tr><td class="l"><b>BDR-UNDERPADSPACK4BLUECAN</b></td><td>700</td><td>760</td><td class="over">+60</td></tr>
      <tr><td class="l"><b>BDR-UNDERPADSPACK4GREYLARGE34</b></td><td>950</td><td>1,000</td><td class="over">+50</td></tr>
      <tr style="background:var(--soft)"><td class="l"><b>Total extra</b></td><td></td><td></td><td class="over">+410</td></tr></table>
    <div class="callout" style="margin-top:8px">If you continue, the extra units are added to stock and shown as a separate <b>Excess</b> entry next to the packaging-list entry. Good, damaged and short are then counted against the new total for each line.</div>
    <div class="acts"><span class="btn">Go back and fix</span><span class="btn p">Yes, receive the extra units</span></div></div></div>
  <div class="cols" style="margin-top:9px"><div class="panel"><h3>Rules</h3><ul class="t">
    <li>Shown only when at least one line is over; otherwise Confirm receipt behaves as today.</li>
    <li>One decision for the whole container. To change one SKU, go back; nothing has been saved yet.</li>
    <li>Uses the existing <code>ConfirmDialog</code> pattern, with a table inside.</li></ul></div>
  <div class="panel"><h3>If the receiver says yes</h3><ul class="t">
    <li>Each over line is saved with its packaging-list units <b>and</b> its extra units.</li>
    <li>Stock is added once, as two entries (next page).</li>
    <li>The saved receipt, the receipt PDF and the container page show the extra units.</li></ul></div></div>`, 'Inbound Receiving')

const ent = (when, units, screen, tag, by) => `<tr><td class="l">${when}</td><td><b>+${units}</b></td><td class="l">${screen}${tag ? `<span class="tag2">${tag}</span>` : ''}</td><td class="l link">CID#1042 · HLBU3166448</td><td>Inventory In</td><td>—</td><td>${by}</td></tr>`
const p4 = shell(4, 'Warehouse Inventory: Canada count history', `
  <h1>Warehouse Inventory</h1>
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:8px"><table>
    <tr><th rowspan="2" class="l">SKU</th><th colspan="4" class="g">Our Warehouse</th><th rowspan="2">Total available</th></tr>
    <tr><th class="g">Canada</th><th class="g">Return</th><th class="g">Damaged</th><th class="gs">Short</th></tr>
    <tr><td class="l"><b>BDR-UNDERPADSPACK4GREYCAN</b></td><td class="s" style="background:#eff6ff;color:#1d4ed8"><u>1,280</u></td><td>0</td><td>0</td><td class="muted">—</td><td><b>1,280</b></td></tr></table></div>
  <div class="m"><div class="head" style="margin-bottom:2px"><b style="font-size:13px">Units · BDR-UNDERPADSPACK4GREYCAN</b><span class="muted">✕</span></div>
    <div class="muted">1,280 units net in our warehouse, newest first. The Canada count is clicked.</div>
    <div class="bar" style="margin:6px 0"><span class="chip">All time</span><span class="chip plain" style="flex:1;max-width:240px;color:var(--faint)">Search record, screen or scan session</span><span style="flex:1"></span><span class="btn">Reset</span><span class="btn p">Apply filter</span></div>
    <table><tr><th class="l">Date</th><th>Units</th><th class="l">Screen</th><th class="l">Record</th><th>Direction</th><th>Session</th><th>By</th></tr>
      ${ent('10 Dec 2026, 14:36', 400, 'Inbound Receiving (Packaging list quantity)', '', 'Furqan Anwar')}
      ${ent('10 Dec 2026, 14:36', 300, 'Inbound Receiving (Excess quantity, confirmed)', 'Excess', 'Furqan Anwar')}
      <tr><td class="l">02 Dec 2026, 09:12</td><td class="r" style="color:var(--bad)"><b>-120</b></td><td class="l">Shipping Orders</td><td class="l link">ORD-77120</td><td>Inventory Out</td><td class="link">S-312</td><td>Ali Raza</td></tr>
      ${ent('02 Nov 2026, 09:12', 700, 'Inbound Receiving (Packaging list quantity)', '', 'Ali Raza').replace('CID#1042 · HLBU3166448', 'CID#1018 · TGHU9082113')}
      <tr style="background:var(--soft)"><td class="l"><b>Total · 4 entries</b></td><td><b>1,280</b></td><td colspan="5"></td></tr></table>
    <div class="pf" style="margin-top:6px;border-top:1px solid var(--border);border-radius:8px"><span>Showing 1–4 of 4 entries</span><div class="r2"><span>Rows per page</span><span class="sel">10 &#9662;</span><span class="pb">Previous</span><span class="pb on">1</span><span class="pb">Next</span></div></div></div>
  <div class="cols" style="margin-top:8px"><div class="panel"><h3>How to read it</h3><ul class="t">
    <li>The same receipt gives <b>two lines</b>: 400 = what the packaging list said, 300 = the extra the receiver confirmed. Together 700 = what went into stock.</li>
    <li>Both link to the same container; the Excess line carries a tag, so over-receipts can be found by searching "excess".</li></ul></div>
  <div class="panel"><h3>Not affected</h3><ul class="t"><li>Damaged, Return and Short columns, and their histories, work as designed before.</li><li>The Short history keeps Expected = the packaging list.</li></ul></div></div>`, 'Warehouse Inventory')

const p5 = shell(5, 'What gets built', `
  <h1>Build notes</h1>
  <div class="cols">
    <div class="panel"><h3>Backend (bbeddora)</h3><ul class="t">
      <li><b>One new column</b> on the receipt line: <code>overUnits</code> (default 0). <code>expectedUnits</code> stays the packaging list's number, so the Short history is unchanged. Needs a migration (SQL given once approved).</li>
      <li>Validation: <code>good + damaged + short = expectedUnits + overUnits</code>; <code>overUnits</code> may only be above 0 up to what was scanned.</li>
      <li>Confirm writes two stock movements for an over line: packaging-list part (<code>expected - damaged - short</code>) and the excess (<code>overUnits</code>), both against the same container receipt.</li>
      <li>Warehouse Inventory "units" history labels the two movements; the over one is tagged Excess.</li>
      <li>Older receipts have <code>overUnits = 0</code> and show as before.</li></ul></div>
    <div class="panel"><h3>Frontend (fbeddora)</h3><ul class="t">
      <li><code>receivingForm.ts</code>: <code>startingUnits</code> stops capping good at expected; the check becomes expected + over; <code>rebalanced</code> works on that total.</li>
      <li><code>ReceivingFormScreen</code>: over rows tinted, banner, and a <code>ConfirmDialog</code> with the table before <code>confirmReceiving</code> runs.</li>
      <li><code>WarehouseEntriesModal</code>: shows the Excess tag; no other change, since the two entries come from the server.</li></ul></div></div>
  <div class="panel"><h3>Decisions for you</h3><ul class="t">
    <li>Damaged and short come out of the packaging-list part first, the excess stays good. OK?</li>
    <li>One yes/no for the whole container, or a tick per SKU?</li>
    <li>Should a user without confirm rights be blocked from over-receiving? Not included.</li>
    <li>The empty "Download PDF" is a separate point; it is explained in the chat reply.</li></ul></div>`, 'Inbound Receiving')

fs.writeFileSync(path.join(dir, 'receiving-over-scan-preview.html'), `${base}\n${extra}\n</style>\n</head>\n<body>\n${p1}\n${p2}\n${p3}\n${p4}\n${p5}\n</body></html>\n`)
