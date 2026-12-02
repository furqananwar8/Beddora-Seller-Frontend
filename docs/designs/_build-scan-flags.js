// Builds scan-flags-design.html (then printed to PDF with headless Chrome). Reuses the stylesheet of stock-dispatch-design.html so mockups match the live system.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'stock-dispatch-design.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0]
const extra = `<style>
.modal{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.22);padding:12px 14px;z-index:5;font-size:10.5px}
.modal h3{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between}
.num{display:inline-block;width:14px;height:14px;border-radius:50%;background:#dc2626;color:#fff;font-size:8.5px;font-weight:700;line-height:14px;text-align:center;vertical-align:1px;margin-left:3px}
.flagbtn{display:inline-flex;align-items:center;gap:3px;color:#b45309;font-weight:600;font-size:10px;border:1px solid #fcd34d;background:#fffbeb;border-radius:6px;padding:2px 7px;white-space:nowrap}
.flagchip{display:inline-flex;align-items:center;gap:3px;background:#fee2e2;color:#991b1b;border-radius:999px;font-size:9px;font-weight:700;padding:1px 7px;white-space:nowrap}
.flagchip.ok{background:#dcfce7;color:#166534}
.sw{display:inline-block;width:26px;height:15px;border-radius:8px;background:#cbd5e1;position:relative;vertical-align:-3px;margin-right:7px}
.sw::after{content:"";position:absolute;top:2px;left:2px;width:11px;height:11px;border-radius:50%;background:#fff}
.sw.on{background:#111827}.sw.on::after{left:13px}
.opt{display:inline-block;border:1px solid var(--border);border-radius:8px;padding:5px 9px;margin:0 5px 5px 0;background:#fff;font-size:10px}
.opt.on{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset;font-weight:700}
.area{border:1px solid var(--border);border-radius:8px;background:#fff;padding:7px 10px;font-size:10.5px;min-height:46px;color:var(--text)}
.drop{border:1.5px dashed var(--faint);border-radius:8px;padding:8px;text-align:center;color:var(--muted);font-size:10px;background:var(--soft)}
.file{display:flex;align-items:center;gap:8px;border:1px solid var(--border);border-radius:6px;padding:4px 8px;margin-top:5px;background:#fff;font-size:10px}
.file b{flex:1}.file span{color:var(--faint)}
.pane2{display:grid;grid-template-columns:170px 1fr;gap:0;border:1px solid var(--border);border-radius:8px;background:#fff;overflow:hidden}
.pane2 .l{border-right:1px solid var(--border);padding:8px;background:var(--soft);font-size:10px}
.pane2 .l i{display:block;font-style:normal;font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--faint);margin:6px 0 3px}
.pane2 .l div{padding:4px 7px;border-radius:6px;color:var(--neu)}
.pane2 .l div.on{background:var(--ink);color:#fff;font-weight:600}
.pane2 .r{padding:10px 14px;font-size:10.5px}
.sec{font-size:8.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--faint);font-weight:700;margin:9px 0 5px}
.chipx{display:inline-block;background:var(--neu-bg);border-radius:999px;padding:2px 9px;margin:0 4px 3px 0;font-size:10px}
.hl{outline:2px solid #dc2626;outline-offset:2px;border-radius:8px}
.menu{position:absolute;right:6px;top:22px;z-index:6;width:150px;text-align:left;background:#fff;border:1px solid var(--border);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.14);padding:3px 0;font-size:10.5px}
.menu div{padding:5px 12px}
.bell{width:300px;border:1px solid var(--border);border-radius:10px;background:#fff;box-shadow:0 6px 20px rgba(0,0,0,.12);overflow:hidden;font-size:10.5px}
.bell .it{padding:7px 10px;border-bottom:1px solid var(--border);display:flex;gap:8px}
.bell .it.un{background:#f0f7ff}
.bell .it i{width:7px;height:7px;border-radius:50%;background:#2563eb;margin-top:4px;flex:none}
.mail{border:1px solid var(--border);border-radius:8px;background:#fff;overflow:hidden;font-size:10.5px}
.mail .h{background:var(--neu-bg);padding:6px 10px;color:var(--muted);font-size:10px}
.mail .b{padding:10px 14px}
.pbar{height:5px;border-radius:3px;background:var(--neu-bg);overflow:hidden;margin-top:3px}.pbar u{display:block;height:100%;background:var(--ink)}.pbar.ok u{background:#16a34a}
.tl{border-left:2px solid var(--border);margin:4px 0 0 5px;padding-left:10px}
.tl div{position:relative;margin-bottom:6px;font-size:10px}
.tl div::before{content:"";position:absolute;left:-15px;top:3px;width:8px;height:8px;border-radius:50%;background:var(--ink)}
.tl div.r::before{background:#f59e0b}.tl div.g::before{background:#16a34a}
.tl span{color:var(--faint)}
</style>`
const css = base + extra
const chev = '<svg class="chev" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>'
const KEB = '<svg width="16" height="16" viewBox="0 0 20 20" fill="#6b7280"><circle cx="10" cy="4" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="10" cy="16" r="1.5"/></svg>'
const ctl = (l, v, o = {}) => `<div class="fld ${o.w ? 'w' : ''}"><label>${l}</label><div class="ctl ${o.ph ? 'ph' : ''}">${v}${o.noChev ? '' : chev}</div></div>`
const n = k => `<span class="num">${k}</span>`
const FL = '⚑'
const upf = (icon, name, size, pct, state) => `<div class="file" style="align-items:flex-start"><span>${icon}</span><div style="flex:1"><div style="display:flex;justify-content:space-between"><b style="flex:none">${name}</b><span>${size} · ${state}</span></div><div class="pbar ${pct === 100 ? 'ok' : ''}"><u style="width:${pct}%"></u></div></div><span>${pct === 100 ? '' : '✕'}</span></div>`
const shell = (docL, docR, note, nav, body) => `<section class="page"><div class="doc"><span>${docL}</span><span>${docR}</span></div><p class="note">${note}</p>
<div class="app"><aside class="side"><div class="brand">beddora</div><div class="nav">Dashboard</div><div class="nav">Procurement</div><div class="nav">Shipping</div>
<div class="nav ${nav === 'b' ? 'on' : ''}">Barcode ▾</div>${nav === 'b' ? '<div class="sub">Scanned codes</div><div class="sub on">Scan sessions</div>' : ''}
<div class="nav">Inventory</div><div class="nav ${nav === 's' ? 'on' : ''}">Settings ▾</div>${nav === 's' ? '<div class="sub">Users</div><div class="sub on">Approvals</div>' : ''}</aside>
<div class="main"><div class="top"><span class="bellico">🔔<b style="background:#dc2626;color:#fff;border-radius:8px;font-size:8px;padding:0 4px;margin-left:-4px;vertical-align:6px">3</b></span><span>Ahmed R.</span><div class="avatar"></div></div><div class="content rel">${body}</div></div></div></section>`

/* ---------- 1. Concept ---------- */
const p1 = `<section class="page"><div class="doc"><span>Beddora · Barcode › Scan issue flags</span><span>1 / 9 · What it is</span></div>
<p class="note">While scanning, the person finds a problem they cannot fix on the spot: the UPC is missing, the UPC on the box is not the one on the product, the SKU is mapped to the wrong product, a label is unreadable. They <b>flag it right there</b> with a note and photos or documents. The right people are notified (bell and email) and keep being reminded at an interval you choose until somebody marks it resolved.</p>
<div class="flow"><div><b>1 · Flag</b>From the scan screen, a SKU row, a not matched UPC, or any "Scan items" entry. Type, note, attachments.</div><i>→</i>
<div><b>2 · Notify</b>Bell + email to the people picked in <b>Settings › Approvals › Notifications</b> for "Scan issue flagged".</div><i>→</i>
<div><b>3 · Remind</b>Repeats every X minutes, by email only or email + bell, as configured. Never stops by itself.</div><i>→</i>
<div><b>4 · Resolve</b>Someone fixes the UPC / mapping and marks the flag resolved with a note. All reminders stop at once.</div></div>
<div class="cols"><div class="box"><h4>Where the Flag option appears (existing screens, no new menu item)</h4><ul>
<li><b>Live scan screen</b> (the scanning modal): a <b>Flag issue</b> button in the header, and a flag button on every SKU row and every "not matched" UPC. Scanning is not interrupted; the flag opens on top and the scan field keeps focus when it closes.</li>
<li><b>Scan session detail</b> (Barcode › Scan sessions › a session): new <b>Action</b> column (three-dot menu, the standard RowActionsMenu) on "SKUs on this record" and "Not matched", with <b>Flag issue</b> and <b>View flags</b>.</li>
<li><b>Scan items dialog</b> (Start scanning / Resume): a <b>Flag a problem with this record</b> link, for when the issue is found before scanning even starts.</li>
<li><b>Orders, Shipments and Inbound receiving</b> need no menu entry of their own: scanning there opens this same scan modal, so the flag is raised from it and appears in the Scan flags tab.</li>
<li><b>Scan sessions listing</b>: a second tab <b>Scan flags</b> with the open / resolved list, so nothing flagged is lost.</li></ul></div>
<div class="box"><h4>What a flag carries</h4><ul>
<li><b>Issue type</b>: UPC missing · UPC wrong · Mapping not right · Label damaged or unreadable · Other.</li>
<li><b>Where</b>: the record (order / shipment / receiving ref), the SKU, the scanned code, and the session, filled in automatically from the row it was raised on.</li>
<li><b>Notes</b> (required) and <b>attachments</b> (photos, PDF; up to 5 files, 10 MB each), the same upload used for payment documents.</li>
<li><b>Add files later</b>: attachments are optional when flagging; more can be added from the flag drawer any time, by the flagger or anyone who can flag. Each file has its own bar with a live percentage, reported by the server (reaching the server, then storage).</li><li><b>Status</b>: Open → Resolved (with a resolution note). A resolved flag can be reopened.</li>
<li><b>Who / when</b>: flagged by, raised at, reminders sent so far, resolved by.</li></ul></div></div>
<div class="cols"><div class="box"><h4>Settings (Settings › Approvals › Notifications › Scanning › "Scan issue flagged")</h4><ul>
<li>Recipients: the same three pickers as every other event (+ Add screens, + Add departments, + Add people) plus The creator switch.</li>
<li><b>Send by</b>: bell, email (as the other events).</li>
<li><b>New: Keep reminding until resolved</b> with the interval (X minutes / hours) and which channels repeat: <b>email only</b>, or <b>email + bell</b>.</li></ul></div>
<div class="box"><h4>Not included on purpose</h4><ul><li>Auto-fixing the UPC or the mapping from the flag (it links to the product / mapping screen).</li><li>Assigning a flag to one person (everyone notified can resolve it).</li><li>Editing a past session's scans.</li></ul></div></div></section>`

/* ---------- 2. Live scan modal ---------- */
const skuRows = [['BD-SHEET-Q-WHT', '062911004520', 40, 40, ''], ['BD-PILLOW-STD', '—', 25, 0, 'miss'], ['BD-DUVET-K-GRY', '062911007712', 12, 9, '']]
const p2 = shell('Beddora · Barcode › Scan sessions › Scanning', '2 / 9 · Live scan screen', `The scanning modal as it is today, plus: ${n(1)} <b>Flag issue</b> in the header, ${n(2)} a flag button on every SKU row (a SKU with no UPC shows it highlighted), ${n(3)} a flag button on every not matched UPC. The row's SKU and code are carried into the flag.`, 'b',
  `<div class="scrim"></div><div class="modal" style="width:640px"><h3><span>Scan items · SO#4412 <span class="pill info">OUT</span></span><span style="display:flex;gap:6px;align-items:center"><span class="flagbtn hl">${FL} Flag issue</span>${n(1)}<span class="btn">End scanning</span></span></h3>
<div class="ctl ph" style="margin-bottom:8px;border-color:var(--ink)">▌ Scan a UPC, or type it and press Enter</div>
<table><tr><th class="l">SKU</th><th>UPC</th><th>Expected</th><th>Scanned</th><th>Action</th></tr>
${skuRows.map(r => `<tr><td class="l mono">${r[0]}</td><td class="mono">${r[1]}</td><td>${r[2]}</td><td class="${r[3] < r[2] ? 'red' : ''}">${r[3]}</td><td>${r[4] === 'miss' ? `<span class="flagbtn hl">${FL} Flag</span>${n(2)}` : `<span class="flagbtn">${FL} Flag</span>`}</td></tr>`).join('')}</table>
<div style="margin-top:10px;font-weight:700">Not matched · not adjusted</div>
<table><tr><th class="l">Scanned UPC</th><th>Reason</th><th>Times</th><th>Action</th></tr>
<tr><td class="l mono">0629110099987</td><td><span class="pill bad">UPC not in catalog</span></td><td>2</td><td><span class="flagbtn hl">${FL} Flag</span>${n(3)}</td></tr>
<tr><td class="l mono">0629110045001</td><td><span class="pill warn">Not on this record</span></td><td>1</td><td><span class="flagbtn">${FL} Flag</span></td></tr></table>
<p class="muted" style="margin:8px 0 0">Today the row only offers "Search product to attach". Flagging is for what the scanner cannot fix alone, and it never blocks the next scan.</p></div>`)

/* ---------- 3. Flag modal ---------- */
const p3 = shell('Beddora · Barcode › Scan sessions › Flag issue', '3 / 9 · Flag issue dialog', 'The dialog opened from any Flag button. Everything about <b>where</b> is prefilled and read-only; the person picks the type, writes what is wrong and attaches proof. The bottom line shows who will be told and how often, read from the notification setting, so nobody is surprised.', 'b',
  `<div class="scrim"></div><div class="modal" style="width:520px;top:6px"><h3><span>Flag a scan issue</span><span class="faint">✕</span></h3>
<div class="kv"><span class="muted">Record</span><b>SO#4412 · Shipping order · Amazon.ca</b></div>
<div class="kv"><span class="muted">Session</span><b>Session #318 · Out · in progress</b></div>
<div class="kv"><span class="muted">SKU</span><b class="mono">BD-PILLOW-STD</b></div>
<div class="kv"><span class="muted">Scanned code</span><b class="mono">— (nothing scanned yet)</b></div>
<div class="sec">What is wrong? *</div>
<div><span class="opt on">UPC missing</span><span class="opt">UPC wrong</span><span class="opt">Mapping not right</span><span class="opt">Label damaged / unreadable</span><span class="opt">Other</span></div>
<div class="sec">Notes *</div><div class="area">Product has no barcode on the carton. Only a handwritten SKU. Packed 25 pcs, need the UPC added to the product so it can be scanned.</div>
<div style="text-align:right;font-size:9px;color:var(--faint)">142 / 1000</div>
<div class="sec">Attachments <span class="faint" style="text-transform:none;letter-spacing:0">(optional · photos, PDF · up to 5 files, 10 MB each)</span></div>
<div class="drop">⬆ Drop files here or <b style="color:var(--info)">browse</b></div>
${upf('🖼', 'carton-no-barcode.jpg', '1.2 MB', 100, 'Uploaded 100%')}${upf('📄', 'supplier-packing-list.pdf', '3.4 MB', 62, 'Uploading 62%')}
<div class="muted" style="font-size:9.5px;margin-top:3px">One bar per file, with the percentage the server reports: Uploading n% → Saved, waiting for storage → Storing n% → Uploaded. Cancel (✕) takes the file back. Files can also be added later from the flag.</div>
<div class="box" style="margin:10px 0 0;background:var(--soft)"><b>Will notify:</b> <span class="chipx">Ahmed R. (creator)</span><span class="chipx">Scan sessions access</span><span class="chipx">Inventory heads</span><span class="chipx">Sara K.</span><span class="chipx">Hamza A.</span><br><span class="muted">By bell + email now, then every <b>30 min</b> by email + bell until it is resolved.</span></div>
<div class="fact"><span class="btn">Cancel</span><span class="btn p">⚑ Flag issue</span></div></div>`)

/* ---------- 4. Session detail ---------- */
const p4 = shell('Beddora · Barcode › Scan sessions › #318', '4 / 9 · Session detail', 'Session detail with the new <b>Action</b> column (the standard three-dot menu). A flagged row keeps a red <b>Flagged</b> chip until the flag is resolved, then it turns green <b>Resolved</b>. A banner at the top says what is open on this session.', 'b',
  `<div class="head"><h1>Session #318 · SO#4412 <span class="pill warn">IN PROGRESS</span></h1><div style="display:flex;gap:6px"><span class="btn">${FL} Flag issue</span><span class="btn p">Resume scanning</span></div></div>
<div class="box" style="border-style:solid;border-color:#fca5a5;background:#fef2f2;margin-bottom:8px"><b style="color:#991b1b">${FL} 2 open flags on this session</b> <span class="muted">· UPC missing on BD-PILLOW-STD (Ahmed R., 2 h ago) · UPC not in catalog 0629110099987 (Ahmed R., 40 min ago)</span> <span class="link" style="float:right">View flags</span></div>
<div class="card" style="margin-bottom:8px"><h3>SKUs on this record · inventory adjusted</h3>
<table><tr><th class="l">SKU</th><th>UPC</th><th>ASIN</th><th>Expected</th><th>Scanned</th><th>Flag</th><th>Action</th></tr>
<tr><td class="l mono">BD-SHEET-Q-WHT</td><td class="mono">062911004520</td><td class="mono">B09XK2L7QD</td><td>40</td><td>40</td><td></td><td>${KEB}</td></tr>
<tr><td class="l mono">BD-PILLOW-STD</td><td class="mono">-</td><td class="mono">B08PL3M9ZT</td><td>25</td><td class="red">0</td><td><span class="flagchip">${FL} Flagged</span></td><td style="position:relative">${KEB}<div class="menu"><div>${FL} Flag issue</div><div>View flags (1)</div><div class="muted">Open product</div></div></td></tr>
<tr><td class="l mono">BD-DUVET-K-GRY</td><td class="mono">062911007712</td><td class="mono">B07DV4K1QR</td><td>12</td><td>9</td><td><span class="flagchip ok">${FL} Resolved</span></td><td>${KEB}</td></tr></table></div>
<div class="card"><h3>Not matched · not adjusted</h3>
<table><tr><th class="l">Scanned UPC</th><th>Reason</th><th>Product</th><th>Times scanned</th><th>Flag</th><th>Action</th></tr>
<tr><td class="l mono">0629110099987</td><td><span class="pill bad">UPC not in catalog</span></td><td>-</td><td>2</td><td><span class="flagchip">${FL} Flagged</span></td><td>${KEB}</td></tr>
<tr><td class="l mono">0629110045001</td><td><span class="pill warn">Not on this record</span></td><td class="mono">BD-SHEET-K-WHT</td><td>1</td><td></td><td>${KEB}</td></tr></table></div>`)

/* ---------- 5. Flags list ---------- */
const fRows = [['SF#14', 'SO#4412', '#318', 'BD-PILLOW-STD', 'UPC missing', 'bad', 'Ahmed R.', '2 h ago', 2, 4, 'OPEN'], ['SF#13', 'SO#4412', '#318', '0629110099987', 'UPC wrong', 'bad', 'Ahmed R.', '40 min ago', 1, 1, 'OPEN'], ['SF#12', 'SHP#221', '#309', 'BD-DUVET-K-GRY', 'Mapping not right', 'warn', 'Bilal M.', 'Yesterday', 3, 28, 'OPEN'], ['SF#11', 'RC#57', '#301', 'BD-SHEET-Q-WHT', 'Label unreadable', 'neu', 'Sara K.', 'Nov 29', 1, 6, 'RESOLVED']]
const p5 = shell('Beddora · Barcode › Scan sessions › Scan flags', '5 / 9 · Flags list', 'A second tab on the Scan sessions screen (same filter card, pagination and three-dot menu as the sessions list). It is the working list for whoever resolves flags. The red count on the tab is the open flags.', 'b',
  `<div class="head"><h1>Scan sessions</h1><div></div></div>
<div class="tabs"><div class="tab">Sessions</div><div class="tab on">Scan flags <span class="num">3</span></div></div>
<div class="card" style="margin-bottom:8px"><h3 style="margin-bottom:4px">Filters <small>Pick filters, then filter</small></h3><div class="fgrid">${ctl('Status', 'Open', { })}${ctl('Issue type', 'All types', { ph: 1 })}${ctl('Flagged by', 'All people', { ph: 1 })}${ctl('Source', 'All sources', { ph: 1 })}${ctl('Raised', 'Any date', { ph: 1 })}
<div class="fact" style="margin:0"><span class="btn dis">Reset</span><span class="btn p">Filter</span></div></div></div>
<div class="card"><table><tr><th class="l">Flag</th><th>Record</th><th>Session</th><th class="l">SKU / UPC</th><th>Issue</th><th>Flagged by</th><th>Raised</th><th>Files</th><th>Reminders sent</th><th>Status</th><th>Action</th></tr>
${fRows.map(r => `<tr><td class="l mono"><b>${r[0]}</b></td><td class="mono">${r[1]}</td><td class="mono">${r[2]}</td><td class="l mono">${r[3]}</td><td><span class="pill ${r[5]}">${r[4]}</span></td><td>${r[6]}</td><td>${r[7]}</td><td>📎 ${r[8]}</td><td>${r[9]}</td><td><span class="pill ${r[10] === 'OPEN' ? 'warn' : 'ok'}">${r[10]}</span></td><td>${KEB}</td></tr>`).join('')}</table>
<div class="pg"><span>Showing 1–4</span><span>Rows <b>10</b> &nbsp; <b>‹</b><b class="on">1</b><b>›</b></span></div></div>
<p class="muted" style="margin-top:8px">Row menu: <b>View flag</b> · <b>Mark resolved</b> (open flags) · <b>Reopen</b> (resolved flags) · <b>Open session</b>.</p>`)

/* ---------- 6. Flag detail drawer ---------- */
const p6 = shell('Beddora · Barcode › Scan flags › SF#14', '6 / 9 · Flag detail and resolve', 'The row click or <b>View flag</b> opens a drawer (same drawer pattern as Alerts › Fees). Everything in one place: what was said, the proof, every notification sent, and the resolve box. <b>Mark resolved</b> stops the reminders immediately.', 'b',
  `<div class="head"><h1>Scan sessions</h1><div></div></div><div class="tabs"><div class="tab">Sessions</div><div class="tab on">Scan flags <span class="num">3</span></div></div>
<div class="card"><table><tr><th class="l">Flag</th><th>Record</th><th class="l">SKU / UPC</th><th>Issue</th><th>Raised</th><th>Status</th></tr>
<tr style="background:var(--neu-bg)"><td class="l mono"><b>SF#14</b></td><td class="mono">SO#4412</td><td class="l mono">BD-PILLOW-STD</td><td><span class="pill bad">UPC missing</span></td><td>2 h ago</td><td><span class="pill warn">OPEN</span></td></tr>
<tr><td class="l mono"><b>SF#13</b></td><td class="mono">SO#4412</td><td class="l mono">0629110099987</td><td><span class="pill bad">UPC wrong</span></td><td>40 min ago</td><td><span class="pill warn">OPEN</span></td></tr></table></div>
<div class="drawer" style="width:340px;overflow:hidden"><div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px">SF#14 <span class="faint">✕</span></div>
<div style="margin:4px 0 6px"><span class="pill bad">UPC missing</span> <span class="pill warn">OPEN</span></div>
<div class="kv"><span class="muted">Record</span><b class="mono">SO#4412 · Amazon.ca</b></div><div class="kv"><span class="muted">SKU</span><b class="mono">BD-PILLOW-STD</b></div><div class="kv"><span class="muted">Flagged by</span><b>Ahmed R. · 2 h ago</b></div>
<div class="sec">Notes</div><div class="area" style="min-height:0">Product has no barcode on the carton. Only a handwritten SKU. Need the UPC added so it can be scanned.</div>
<div class="sec" style="display:flex;justify-content:space-between">Attachments <span class="flagbtn" style="text-transform:none;letter-spacing:0">⬆ Add files</span></div><div class="file" style="margin-top:0"><span>🖼</span><b>carton-no-barcode.jpg</b><span class="link">Open</span></div>${upf('📄', 'supplier-packing-list.pdf', '3.4 MB', 62, 'Uploading 62%')}
<div class="muted" style="font-size:9.5px;margin-top:3px">Anyone who can flag can add more files, also after it is resolved. A reload keeps the bars: the server remembers each upload.</div>
<div class="sec">Activity</div><div class="tl"><div><b>Flagged</b> by Ahmed R. <span>2 h ago</span></div><div class="g">Ahmed R. added carton-no-barcode.jpg <span>2 h ago</span></div><div class="r">Notified: bell + email, 3 people <span>2 h ago</span></div><div class="r">Reminder 4 sent (email + bell) <span>12 min ago</span></div></div>
<div class="sec">Resolve</div><div class="area" style="min-height:34px;color:var(--faint)">What was done? (required) e.g. UPC added to the product</div>
<div class="fact"><span class="btn">Open product</span><span class="btn p">✓ Mark resolved</span></div><div class="muted" style="font-size:9.5px;margin-top:4px">Reminders stop the moment this is saved.</div></div>`)

/* ---------- 7. Notification settings ---------- */
const grp = (t, h, btn, chips) => `<div style="display:flex;gap:8px;align-items:center;margin-top:5px"><div style="width:122px"><b>${t}</b><div class="muted" style="font-size:9px">${h}</div></div><span class="btn">${btn}</span>${chips}</div>`
const RECIP = `<div class="box" style="border-style:solid;border-color:var(--border);margin:0;padding:6px 10px"><div><span class="sw on"></span>The creator <span class="muted">(the person who flagged)</span></div>${grp('Everyone with access to', 'pick as many screens as you need', '+ Add screens', '<span class="chipx">Scan sessions ✕</span><span class="chipx">Inventory ✕</span>')}${grp('Department heads', 'of these departments', '+ Add departments', '<span class="chipx">Inventory (heads) ✕</span>')}${grp('People', 'named people', '+ Add people', '<span class="chipx">Sara K. ✕</span><span class="chipx">Hamza A. ✕</span>')}</div>`
const p7 = shell('Beddora · Settings › Approvals › Notifications', '7 / 9 · Notification setting with repeat', 'New event <b>Scanning › Scan issue flagged</b> in the existing Notifications tab, with the same Recipients, Send by and Template sections as every other event. The only new block is <b>Keep reminding until resolved</b>: it is where you choose the interval and whether the reminders go out by <b>email only</b> or <b>email + bell</b>.', 's',
  `<div class="head"><h1>Approvals</h1></div><div class="tabs"><div class="tab">Rules</div><div class="tab">Departments</div><div class="tab on">Notifications</div></div>
<div class="pane2"><div class="l"><i>Finance</i><div>Payment request approved</div><i>Containers</i><div>ETA approaching</div><i>Shipping</i><div>Shipment discrepancy</div><i>Procurement</i><div>PO approved</div><i style="color:#dc2626">Scanning · new</i><div class="on">Scan issue flagged</div></div>
<div class="r"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px">Scan issue flagged</b><span><span class="sw on"></span>Active</span></div><div class="muted" style="margin-top:2px">Sent the moment someone flags a problem while scanning.</div>
<div class="sec">Recipients</div>${RECIP}<div class="sec">Send by</div><div style="display:flex;gap:26px"><span><span class="sw on"></span>Bell</span><span><span class="sw on"></span>Email</span></div>
<div class="box hl" style="margin:10px 0 0;border-style:solid;border-color:#dc2626"><div style="display:flex;justify-content:space-between;align-items:center"><b>Keep reminding until resolved</b><span><span class="sw on"></span>On</span></div>
<div style="display:flex;gap:14px;align-items:flex-end;margin-top:6px"><div class="fld" style="width:90px"><label>Every</label><div class="ctl">30</div></div><div class="fld" style="width:110px"><label>Unit</label><div class="ctl">minutes${chev}</div></div>
<div style="flex:1"><div class="muted" style="margin-bottom:3px">Reminders go out by</div><span class="opt"><span class="chk on"></span>Email</span><span class="opt"><span class="chk on"></span>Bell</span></div></div>
<div class="muted" style="margin-top:4px">Untick <b>Bell</b> for email only. First notification always uses <b>Send by</b> above. Reminders stop when the flag is marked resolved.</div>
<div style="margin-top:6px"><span class="opt"><span class="chk"></span>Stop after</span> <span class="ctl" style="display:inline-flex;width:60px;height:24px;vertical-align:middle">10</span> <span class="muted">reminders (leave off to never stop)</span></div></div>
<div class="sec" style="margin-top:5px">Template</div><div class="muted">Title</div><div class="area" style="min-height:0">Scan issue on {record}: {issueType} <span class="faint">· message and placeholders as in other events</span></div>
<div class="fact"><span class="btn dis">Reset</span><span class="btn p">Save</span></div></div></div>`)

/* ---------- 8. What people receive ---------- */
const p8 = `<section class="page"><div class="doc"><span>Beddora · Scan issue flags</span><span>8 / 9 · What people receive</span></div>
<p class="note">The first notification and every reminder use the same template, so the wording is edited in one place. A reminder says how many have been sent and how long the flag has been open. In the bell, reminders <b>bump the same item back to unread</b> instead of adding a new row every time, so a 15 minute reminder does not bury the bell. The "Open flag" link goes to the flag drawer.</p>
<div class="cols"><div><div class="sec" style="margin-top:0">Bell</div><div class="bell"><div style="padding:7px 10px;font-weight:700;border-bottom:1px solid var(--border);display:flex;justify-content:space-between">Notifications <span class="link">Mark all read</span></div>
<div class="it un"><i></i><div><b>Reminder 4 · Scan issue on SO#4412: UPC missing</b><div class="muted">Ahmed R. flagged BD-PILLOW-STD. Still open after 2 h.</div><div class="faint">12 min ago</div></div></div>
<div class="it"><i style="background:transparent"></i><div><b>Payment request approved</b><div class="muted">PR#88 · CAD 4,200.00</div><div class="faint">Yesterday</div></div></div></div>
<div class="sec">When it is resolved</div><div class="bell"><div class="it"><i style="background:transparent"></i><div><b>Resolved · Scan issue on SO#4412</b><div class="muted">Sara K.: UPC added to the product. No more reminders.</div><div class="faint">just now</div></div></div></div></div>
<div><div class="sec" style="margin-top:0">Email</div><div class="mail"><div class="h"><b>Subject:</b> Reminder 4 · Scan issue on SO#4412: UPC missing</div><div class="b">
<b style="font-size:13px">UPC missing on BD-PILLOW-STD</b><p style="margin:6px 0">Ahmed R. flagged this on <b>SO#4412</b> (Session #318) 2 hours ago and it is still open.</p>
<div class="area" style="min-height:0;margin-bottom:6px">Product has no barcode on the carton. Only a handwritten SKU. Need the UPC added so it can be scanned.</div>
<div class="muted">📎 2 attachments · carton-no-barcode.jpg, supplier-packing-list.pdf</div><p style="margin:10px 0 4px"><span class="btn p">Open flag</span></p>
<div class="faint" style="font-size:9.5px">You get this every 30 minutes until the flag is resolved. Reminder 4.</div></div></div></div></div>
<div class="cols" style="margin-top:10px"><div class="box"><h4>Reminder rules</h4><ul><li>Reminder number n goes out when <i>now − last notification ≥ interval</i>, checked every minute.</li><li>Channels for reminders come only from the repeat block (email, bell). The first send uses Send by.</li><li>If the event is switched off in settings, reminders pause; they resume if it is switched on again and the flag is still open.</li><li>A changed interval applies from the next reminder.</li></ul></div>
<div class="box"><h4>Needs a decision</h4><ul><li><b>Resolved notice</b>: shown above, sent once to everyone who was being reminded and to the person who flagged. Remove if you want silence after resolve.</li><li><b>Quiet hours</b> (no reminders at night) are not included. Say if you want them.</li><li><b>Who may resolve</b>: assumed anyone with access to Scan flags; a separate permission can limit it.</li></ul></div></div></section>`

/* ---------- 9. Build plan ---------- */
const p9 = `<section class="page"><div class="doc"><span>Beddora · Scan issue flags</span><span>9 / 9 · Build plan</span></div><p class="note">How it is built on what already exists, and what has to be added.</p>
<div class="cols"><div class="box"><h4>Data (new tables, nothing existing changes shape)</h4><ul>
<li><b>scan_flags</b>: id (SF#), session, scenario + record ref, SKU / inventory item, scanned code, issue type, note, status OPEN / RESOLVED, flagged by, resolved by + note, timestamps, reminder count, last notified at.</li>
<li><b>scan_flag_attachments</b>: flag, file, name, size, type, uploaded by. Rows can be added at any time while the flag exists, so flagging never waits for files.</li>
<li><b>scan_flag_events</b>: comments and system lines for the activity timeline.</li>
<li><b>notification_rules</b> gets three columns: repeat interval (minutes, null = off), repeat by bell, repeat by email, and an optional stop-after count. Existing events are untouched.</li></ul></div>
<div class="box"><h4>Notifications (reuse the platform)</h4><ul>
<li>New event <b>barcode.scan-flag.raised</b> on the domain event bus; one <code>registerNotificationRule</code> resolves recipients from the rule (creator, screen access, department heads, people), exactly like the fee alert and dispatch events.</li>
<li>Reminders: a scheduled sweep (same scheduler as the other jobs, every minute) finds OPEN flags whose last notification is older than the interval and dispatches through the same notifier, with a dedupe key per flag and reminder number so a retry never double sends.</li>
<li>Bell reminders update the existing notification (unread again, body shows the reminder number); email reminders use the same email template and queue.</li>
<li>Resolve sets the status, and the sweep skips it from then on. Nothing to cancel.</li></ul></div></div>
<div class="cols"><div class="box"><h4>API and permissions</h4><ul>
<li>POST flag (JSON, no files), POST files to an existing flag (one request per file with an upload id header), GET list and detail, POST comment, POST resolve, POST reopen.</li><li><b>Uploads follow the container documents pipeline</b> (the one with per-file progress), not the payment form, which posts plain FormData with no bar: built that way: the server counts the bytes as they arrive and tracks each file as RECEIVING, QUEUED, STORING, DONE or FAILED, kept per user in its own store (the container store became a factory with a key prefix per feature, container keys unchanged); the percentage reaches the browser over the realtime stream (SSE) on <b>barcode.scan-flag-upload</b>, addressed to the uploader, with a catch-up list, cancel, and a polling fallback for a missed event. When storage is Bunny the bar is receive half + storing half; on local storage it is the receive part only.</li>
<li>Permissions: <b>barcode.scan-flags.read</b> (see the tab), <b>barcode.scan-flags.write</b> (flag, comment), <b>barcode.scan-flags.resolve.write</b> (resolve and reopen). Granted per person in Settings › Users: the Update permissions dialog lists <b>Scan Flags</b> with a nested <b>Resolve flags</b>. The seed keeps the rows, so re-seeding never removes them.</li>
<li>Everyone who can scan can flag; the existing scan screens already check their own permission first.</li></ul></div>
<div class="box"><h4>Frontend (reuse, no new patterns)</h4><ul>
<li><b>FlagIssueDialog</b> (Modal, react-hook-form + zod, FileDropzone + the shared upload store (per-file bars, tab-close warning, background toasts) generalised from the container uploads), opened from the scan modal, session detail and the Scan items dialog.</li>
<li><b>ScanFlagsTab</b> on the sessions listing: FilterBar, staged filters, pagination, RowActionsMenu, status pills; <b>FlagDrawer</b> follows the Fees drawer.</li>
<li>Notifications tab: the new event appears automatically from the server's event list; the repeat block is one new section in the existing editor.</li></ul></div></div>
<div class="cols"><div class="box"><h4>Suggested build order</h4><ul><li>1 · Tables, API, flag + resolve, permissions.</li><li>2 · Flag dialog on the scan modal and session detail, Scan flags tab and drawer.</li><li>3 · First notification (bell + email) and the settings event.</li><li>4 · Repeat block, reminder sweep, resolved notice.</li><li>5 · Server-streamed upload percentage and the Scan items dialog entry. All five are built.</li></ul></div>
<div class="box"><h4>Open points</h4><ul><li>Attachment limits above (5 files, 10 MB) are a suggestion.</li><li>Reminder interval minimum (suggest 5 minutes) to protect inboxes.</li><li>Resolved notice is built as its own event, "Scan issue resolved" (to the person who flagged by default). Quiet hours are not built: see page 8.</li><li>Flags are never deleted, only resolved, so there is a full trail.</li></ul></div></div></section>`

fs.writeFileSync(path.join(dir, 'scan-flags-design.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scan issue flags design</title>${css}</head><body>${p1}${p2}${p3}${p4}${p5}${p6}${p7}${p8}${p9}</body></html>`)
