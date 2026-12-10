// Builds warehouse-inventory-short-design.html on the same shell as the other design PDFs.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n').replace('FBM Dashboard design (Shipping > Orders)', 'Warehouse Inventory: Short units')
const extra = `
  .panel{background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:9px}
  .panel h3{margin:0 0 4px;font-size:12px}
  .flow{display:flex;gap:6px;align-items:stretch;margin:6px 0}.flow div{flex:1;border:1px solid var(--border);border-radius:8px;padding:7px 9px;background:#fff;font-size:10.5px}
  .flow div b{display:block;font-size:11px;margin-bottom:2px}.flow i{align-self:center;color:var(--faint);font-style:normal}
  .flow div.new{border-color:#f59e0b;background:#fffbeb}
  th.g{background:#eff6ff}th.gs{background:#fff7ed;color:#b45309}td.s{color:#b45309;font-weight:700;background:#fffbeb}
  td.s u{text-decoration:underline;cursor:pointer}
  .m{border:1px solid var(--border);border-radius:10px;background:#fff;padding:12px 14px;box-shadow:0 6px 18px rgba(0,0,0,.08)}
  .sum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0 8px}
  .sum .kpi b{font-size:17px}
  td.r{color:var(--bad);font-weight:700}
  .eq{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;background:var(--neu-bg);border-radius:6px;padding:5px 9px;display:inline-block}
  .dd{position:absolute;top:34px;left:0;z-index:3;width:330px;background:#fff;border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.14);display:flex;font-size:10px;text-align:left}
  .dd .pl{width:104px;border-right:1px solid var(--border);padding:6px}.dd .pl div{padding:4px 7px;border-radius:5px;color:var(--neu)}.dd .pl .on{background:var(--ink);color:#fff}
  .dd .cal{flex:1;padding:8px}.dd .cal b{display:block;margin-bottom:4px}.dd .days{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;color:var(--muted)}.dd .days i{font-style:normal;padding:2px 0;border-radius:4px}.dd .days .r{background:#e0e7ff;color:#3730a3}.dd .days .e{background:var(--ink);color:#fff}
  .dd .ap{display:flex;justify-content:flex-end;margin-top:6px}
  .pf{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-top:0;background:#f9fafb;border-radius:0 0 8px 8px;font-size:10.5px;color:#6b7280}
  .pf .r2{display:flex;align-items:center;gap:6px}.pf .sel{border:1px solid var(--border);border-radius:6px;background:#fff;padding:2px 8px;color:#374151;margin-right:8px}
  .pf .pb{min-width:24px;height:24px;border:1px solid var(--border);border-radius:6px;background:#fff;display:inline-flex;align-items:center;justify-content:center;padding:0 7px;color:#374151}.pf .pb.on{background:var(--ink);color:#fff;border-color:var(--ink)}
  .callout{border:1px solid #fcd34d;background:#fffbeb;border-radius:6px;padding:5px 9px;font-size:10.5px;color:#92400e;margin:6px 0}
`
const shell = (n, title, body) => `
<section class="page">
  <div class="doc"><span>Beddora · Inventory › Warehouse Inventory</span><span>${n} / 5 · ${title}</span></div>
  <div class="app">
    <aside class="side"><div class="brand">beddora</div>
      <div class="nav">Procurement</div><div class="nav on">Inventory ▾</div>
      <div class="sub">Shipments</div><div class="sub on">Warehouse Inventory</div><div class="sub">Inbound Receiving</div></aside>
    <div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content">${body}</div></div>
  </div>
</section>`

const p1 = shell(1, 'The problem and the idea', `
  <h1>Short units, kept as history</h1>
  <p class="note">Inbound Receiving already records, for every packaging-list line, <b>expected / good / damaged / short</b> when the receiver signs. Warehouse Inventory only shows what we hold, so a short is invisible unless someone opens each container.</p>
  <div class="cols">
    <div class="panel"><h3>Today</h3><ul class="t">
      <li>Warehouse Inventory shows stock per SKU (Our Warehouse, 3PL, platforms). Damaged has a history; <b>short has none</b>.</li>
      <li>"How many of BDR-UNDERPADSPACK4WHITECAN did we lose, and on which containers?" means opening every container receipt.</li>
      <li>Short units never reach stock, which is correct. They just leave no trace on the inventory screen.</li></ul></div>
    <div class="panel"><h3>Proposal</h3><ul class="t">
      <li>One new <b>Short</b> column in the Our Warehouse group. It is <b>information only</b>: not in Total available, the pipeline or cost (same as Samples).</li>
      <li>Click the number to open a history: container, packaging list, PO, date, expected, received, short, % short.</li>
      <li>Every row links back to the container receipt, so the trail ends at the signed document.</li>
      <li><b>No new table and no new write.</b> The numbers already exist on each confirmed receipt line; this is a read-side feature.</li></ul></div></div>
  <div class="panel"><h3>Why stock stays correct</h3>
    <div class="eq">Expected = Good + Damaged + Short</div>
    <p style="margin:6px 0 0">Good units are added to Our Warehouse, damaged units to Damaged, and <b>short units are added nowhere</b>. The new column only reads what was already recorded, so no stock figure can change.</p></div>
  <div class="panel"><h3>Where it sits in the flow</h3>
    <div class="flow"><div><b>1 · Container lands</b>Packaging lists on it give the expected units.</div><i>›</i>
    <div><b>2 · Inbound Receiving</b>Scan or type good / damaged / short, sign, confirm.</div><i>›</i>
    <div><b>3 · Receipt saved</b><code>po_container_receipt_lines</code>: expected, good, damaged, short per line.</div><i>›</i>
    <div class="new"><b>4 · Warehouse Inventory (new)</b>Sums short per SKU; click for the per-container history.</div></div></div>`)

const p2 = shell(2, 'Warehouse Inventory table', `
  <div class="head"><h1>Warehouse Inventory</h1><span class="btn">Export</span></div>
  <p class="note">New column highlighted. It sits right after <b>Damaged</b> in <b>Our Warehouse</b> and is left out of every total.</p>
  <div class="card" style="padding:0;overflow:hidden"><table>
    <tr><th rowspan="2" class="l">SKU</th><th colspan="4" class="g">Our Warehouse</th><th>3PL</th><th colspan="2">Platform Inventory</th><th rowspan="2">Total available</th><th rowspan="2">Intransit</th></tr>
    <tr><th class="g">Canada</th><th class="g">Return</th><th class="g">Damaged</th><th class="gs">Short <span class="pill warn">new</span></th><th>USA</th><th>Canada</th><th>USA</th></tr>
    <tr><td class="l"><b>BDR-UNDERPADSPACK4WHITECAN</b><div class="muted">Waterproof Incontinence Pads, White 34x36</div></td><td>1,820</td><td>12</td><td>40</td><td class="s"><u>300</u></td><td>0</td><td>410</td><td>266</td><td><b>2,508</b></td><td>700</td></tr>
    <tr><td class="l"><b>BDH-GLASSCONTAINER5PCCAN</b><div class="muted">Glass Food Storage Container, 5 Pc</div></td><td>698</td><td>0</td><td>0</td><td class="s"><u>302</u></td><td>0</td><td>120</td><td>95</td><td><b>913</b></td><td>0</td></tr>
    <tr><td class="l"><b>BDR-UNDERPADSPACK4GREYCAN</b><div class="muted">Waterproof Incontinence Pads, Grey 34x36</div></td><td>2,300</td><td>5</td><td>0</td><td class="muted">—</td><td>0</td><td>380</td><td>210</td><td><b>2,895</b></td><td>400</td></tr>
  </table></div>
  <div class="cols" style="margin-top:9px">
    <div class="panel"><h3>Rules</h3><ul class="t">
      <li>The figure is the sum of <code>shortageUnits</code> over all confirmed receipts for the SKU. A dash means nothing was ever short.</li>
      <li>Amber, not blue: a count to look at, not stock to sell.</li>
      <li>Same click-to-open pattern as Damaged and Return, so no new habit to learn.</li></ul></div>
    <div class="panel"><h3>Optional filter</h3><p style="margin:0">A "Has shorts" toggle in the filter bar lists only SKUs with a short count above zero. Easy to add; left out unless you want it.</p></div></div>`)

const rows = (r) => r.map(x => `<tr><td class="l">${x[0]}</td><td class="l link">${x[1]}</td><td class="l link">${x[2]}</td><td class="l link">${x[3]}</td><td>${x[4]}</td><td>${x[5]}</td><td>${x[6]}</td><td class="r">${x[7]}</td><td>${x[8]}</td></tr>`).join('')
const picker = (label, open) => `<span style="position:relative;display:inline-block"><span class="chip">${label}</span>${open ? `<div class="dd"><div class="pl"><div>Today</div><div>Yesterday</div><div>Last 7 days</div><div>This Month</div><div>All time</div><div class="on">Custom</div></div><div class="cal"><b>Dec 2026</b><div class="days"><i>S</i><i>M</i><i>T</i><i>W</i><i>T</i><i>F</i><i>S</i><i></i><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i><i class="e">10</i><i>11</i><i>12</i></div><div class="ap"><span class="btn">Done</span></div></div></div>` : ''}</span>`
const tools = (open) => `<div class="bar" style="margin:8px 0 6px;position:relative">${picker('Custom: 01 Jul 2026 – 10 Dec 2026', open)}<span class="chip plain" style="flex:1;max-width:260px;color:var(--faint)">Search container, packaging list or PO</span><span style="flex:1"></span><span class="btn">Reset</span><span class="btn p">Apply filter</span></div>`
const p3 = shell(3, 'Short history modal (wider and taller)', `
  <h1>Warehouse Inventory</h1>
  <div class="m" style="margin-top:6px">
    <div class="head" style="margin-bottom:2px"><b style="font-size:14px">Short · BDR-UNDERPADSPACK4WHITECAN</b><span class="muted">✕</span></div>
    <div class="muted">Only receipts where units were short. Counted after the receipt is signed and <b>Confirm receipt</b> is pressed. Not part of any stock figure.</div>
    ${tools(true)}
    <table style="margin-top:${'4px'}">
      <tr><th class="l">Received</th><th class="l">Container</th><th class="l">Packaging list</th><th class="l">PO</th><th>Expected (PL)</th><th>Received</th><th>Damaged</th><th>Short</th><th>% short</th></tr>
      ${rows([['10 Dec 2026, 13:31','MSKU-4417820','PL-0192','PO-0361',700,400,0,300,'42.9%'],['14 Sep 2026, 16:40','CAIU-7731905','PL-0150','PO-0322',700,690,0,10,'1.4%'],['03 Jul 2026, 15:22','TGHU-9011876','PL-0120','PO-0301',500,470,10,20,'4.0%'],['09 Apr 2026, 14:10','MSKU-4288110','PL-0081','PO-0259',300,295,0,5,'1.7%'],['11 Feb 2026, 09:30','CAIU-7501288','PL-0060','PO-0231',400,380,0,20,'5.0%'],['15 Jan 2026, 12:05','TGHU-8870014','PL-0044','PO-0214',200,190,0,10,'5.0%'],['02 Dec 2025, 17:18','MSKU-4101933','PL-0031','PO-0198',200,190,0,10,'5.0%']])}
      <tr style="background:var(--soft)"><td class="l"><b>Total · all 50 short entries</b></td><td></td><td></td><td></td><td><b>21,400</b></td><td><b>19,985</b></td><td><b>120</b></td><td class="r">1,295</td><td><b>6.1%</b></td></tr></table>
    <div class="pf"><span>Showing 1–7 of 50 short entries</span><div class="r2"><span>Rows per page</span><span class="sel">7 &#9662;</span><span class="pb">Previous</span><span class="pb on">1</span><span class="pb">2</span><span class="pb">3</span><span class="pb">4</span><span>...</span><span class="pb">8</span><span class="pb">Next</span></div></div></div>
  <div class="callout"><b>Short lists only short entries.</b> Receipts that arrived complete are not here: their units are already in Our Warehouse (Canada) or the other counts. The table is the standard paginated table with the standard pagination footer (showing range, rows per page, page numbers). With 50 entries it shows 8 pages; the Total row is for all 50, not just the 7 on screen. <b>Expected is the final packaging-list quantity, not the PO quantity.</b> <b>Container, Packaging list and PO are links (blue) that open the record in a new tab</b>, using the existing <code>NewTabLink</code>, so the history stays open. <b>Nothing filters until Apply filter is clicked.</b> Picking a date range and typing a search only stage the values; <b>Apply filter</b> (right of Reset) runs them together and returns to page 1. <b>Reset</b> clears both and reloads the unfiltered list. The footer totals follow the applied filter.</div>`)

const p4 = shell(4, 'Same table and filter for every history', `
  <h1>One history modal for every number</h1>
  <p class="note">Today only a few entries exist. At 50+ records an unfiltered list is useless, so the date filter, search, paging and all-entries footer are built once into <code>WarehouseEntriesModal</code> and apply to <b>every</b> clickable count: Canada, Return, Damaged, Platform Canada / USA, Intransit, Total, Total pipeline and the new Short.</p>
  <div class="cols">
    <div class="m"><b style="font-size:12px">Damaged · BDR-UNDERPADSPACK4WHITECAN</b>
      <div class="bar" style="margin:6px 0"><span class="chip">This Month</span><span class="chip plain" style="flex:1;color:var(--faint)">Search record or scan session</span><span class="btn">Reset</span><span class="btn p">Apply filter</span></div>
      <table><tr><th class="l">When</th><th class="l">Screen</th><th class="l">Record</th><th>Units</th></tr>
      <tr><td class="l">10 Dec, 13:31</td><td class="l">Return scan</td><td class="l link">RET-2201</td><td>+6</td></tr>
      <tr><td class="l">04 Dec, 10:02</td><td class="l">Inbound Receiving</td><td class="l link">MSKU-4417820</td><td>+40</td></tr>
      <tr><td class="l">28 Nov, 16:44</td><td class="l">Stock Adjustment</td><td class="l link">ADJ-0318</td><td>-3</td></tr>
      <tr style="background:var(--soft)"><td class="l"><b>Total · 3 entries in range</b></td><td></td><td></td><td><b>43</b></td></tr></table>
      <div class="pf" style="margin-top:6px;border-top:1px solid var(--border);border-radius:8px"><span>Showing 1–3 of 3 entries</span><div class="r2"><span>Rows per page</span><span class="sel">10 &#9662;</span><span class="pb">Previous</span><span class="pb on">1</span><span class="pb">Next</span></div></div></div>
    <div class="m"><b style="font-size:12px">Intransit · BDR-UNDERPADSPACK4WHITECAN</b>
      <div class="bar" style="margin:6px 0"><span class="chip">All time</span><span class="chip plain" style="flex:1;color:var(--faint)">Search container or shipment</span><span class="btn">Reset</span><span class="btn p">Apply filter</span></div>
      <table><tr><th class="l">Status</th><th class="l">Record</th><th class="l">ETA</th><th>Units</th></tr>
      <tr><td class="l"><span class="pill info">Sailing</span></td><td class="l link">MSKU-4501177</td><td class="l">02 Jan</td><td>700</td></tr>
      <tr><td class="l"><span class="pill warn">Unconfirmed</span></td><td class="l link">SHP-0412</td><td class="l">—</td><td>120</td></tr>
      <tr style="background:var(--soft)"><td class="l"><b>Total · 2 entries</b></td><td></td><td></td><td><b>820</b></td></tr></table>
      <div class="pf" style="margin-top:6px;border-top:1px solid var(--border);border-radius:8px"><span>Showing 1–2 of 2 entries</span><div class="r2"><span>Rows per page</span><span class="sel">10 &#9662;</span><span class="pb">Previous</span><span class="pb on">1</span><span class="pb">Next</span></div></div></div></div>
  <div class="panel" style="margin-top:9px"><h3>How a 50-record history behaves</h3><ul class="t">
    <li><b>Every record in a history row is a link that opens in a new tab</b> (container, packaging list, PO, shipment, order, scan session), so the modal and its filters stay where they are.</li>
    <li><b>Opens on the newest entries</b> (rows per page: 10 / 20 / 30 / 50, the standard options; page 3 shows 7 rows only to fit the page) in the design-system <code>Table</code> with <code>PaginationFooter selectablePageSize</code>: "Showing 1–7 of 50", rows per page (saved per user), Previous / page numbers with ellipsis / Next. The Total row shows all 50.</li>
    <li><b>Date range</b> is the existing <code>ListDateFilter</code> look and presets, but its choice is only staged; <b>Apply filter</b> (right of Reset) sends date range and search together and goes back to page 1. <b>Reset</b> clears both.</li>
    <li><b>Search</b> matches container, packaging list, PO, shipment, order or scan session, whatever that history has; it is combined with the date range.</li>
    <li><b>Paging, search and date range run on the server</b> (page, limit, from, to, search added to the entries endpoint). The footer total is computed there over all matches, so the modal stays fast at 500 rows.</li>
    <li><b>Every history modal on Warehouse Inventory</b> uses this same design-system <code>Table</code> and <code>PaginationFooter</code>: Canada, Return, Damaged, Short, Platform, Intransit, and the Samples history. Total and Total pipeline are short breakdowns, so they have no toolbar or pager.</li></ul></div>`)

const p5 = shell(5, 'Build and links with Inbound Receiving', `
  <h1>What changes, and how it links</h1>
  <div class="cols">
    <div class="panel"><h3>Backend (bbeddora)</h3><ul class="t">
      <li><b>Expected is the packaging list's final units</b> (<code>expectedUnits</code> on the receipt line, copied from the packaging-list line), never the PO quantity. The PO is only a link.</li>
      <li><b>No schema change.</b> Source: <code>PoContainerReceiptLine</code> (<code>expectedUnits, goodUnits, damagedUnits, shortageUnits</code>) joined to receipt (date), container, packaging list and PO.</li>
      <li>Report: one grouped sum of <code>shortageUnits</code> per <code>productId</code>, added to each row as <code>short</code>.</li>
      <li>History: <code>kind=short</code> added to the entries endpoint; returns the rows of page 3 for one SKU.</li>
      <li>All kinds of the entries endpoint gain <code>page, limit, from, to, search</code> and return <code>{ data, total, totals }</code> so the footer covers every match.</li>
      <li>Old receipts fall back to cartons x <code>unitsPerCarton</code>.</li>
      <li>Short is excluded from <code>totalAvailable</code>, <code>totalPipeline</code> and cost, with a test that confirming a short never changes them.</li></ul></div>
    <div class="panel"><h3>Frontend (fbeddora)</h3><ul class="t">
      <li><code>warehouseInventoryFilters.ts</code>: one column entry <code>short</code> with <code>history: 'short'</code>. The table and click handling already work from that.</li>
      <li><code>WarehouseEntryKind</code> gains <code>'short'</code>; its label, summary and empty text join the existing maps.</li>
      <li><code>WarehouseEntriesModal</code> renders the short columns for this kind (expected / good / damaged / short / %) and reuses <code>recordHref</code> and <code>NewTabLink</code> for the container, packaging list and PO links (new tab); the packaging list and PO need two small route helpers next to <code>CONTAINER_ROUTES</code>.</li>
      <li><code>WarehouseEntriesModal</code> gets <code>ListDateFilter</code>, a search box, <code>PaginationFooter</code> and a footer row fed by the server totals; the filter state lives in one small hook shared by every kind.</li>
      <li>No new modal, no new route, no new state library.</li></ul></div></div>
  <div class="panel"><h3>Links both ways with Inbound Receiving</h3>
    <div class="flow"><div><b>Inbound Receiving form</b>Short column already exists. Add a line under the table: "Short units are not added to stock; they show in Warehouse Inventory › Short."</div><i>›</i>
    <div><b>Confirm &amp; sign</b>Nothing new to write; the receipt line is the history.</div><i>›</i>
    <div class="new"><b>Warehouse Inventory › Short</b>Sums every confirmed receipt for the SKU.</div><i>›</i>
    <div><b>Container detail</b>Opened from any history row; shows the signed receipt with its short lines.</div></div></div>
  <div class="cols">
    <div class="panel"><h3>Edge cases</h3><ul class="t">
      <li><b>Short appears only after the receiver signs and presses Confirm receipt</b>, exactly when good units are added to stock. While the scan is open nothing is counted.</li>
      
      <li>Same SKU on two packaging lists in one container gives two rows, so you see which list was short.</li></ul></div>
    <div class="panel"><h3>Decisions for you</h3><ul class="t">
      <li>Column placement after Damaged in Our Warehouse: OK?</li>
      <li>Add the "Has shorts" filter now, or later?</li>
      <li>Page size 7 in the modal (change if you prefer 5 or 10). Show an alert badge when a container's short rate passes a threshold (say 5%)? Not included.</li></ul></div></div>`)

fs.writeFileSync(path.join(dir, 'warehouse-inventory-short-design.html'), `${base}\n${extra}\n</style>\n</head>\n<body>\n${p1}\n${p2}\n${p3}\n${p4}\n${p5}\n</body></html>\n`)
