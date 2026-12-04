// Builds threepl-stats-design.html from the FBM design's stylesheet so the mockups match the live system.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n')
const extra = `
  .rel{position:relative;flex:1}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .cols3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
  .box{border:1px dashed var(--faint);border-radius:8px;padding:8px 10px;margin-bottom:8px;background:#fff}
  .box h4{margin:0 0 4px;font-size:11px}
  .box ul{margin:2px 0 0 14px;padding:0;color:var(--muted)}
  .box p{margin:2px 0;color:var(--muted)}
  .flow{display:flex;gap:6px;align-items:stretch;margin:6px 0 10px}
  .flow div{flex:1;border:1px solid var(--border);border-radius:8px;padding:7px 8px;background:#fff;font-size:10px}
  .flow div b{display:block;margin-bottom:2px;font-size:10.5px}
  .flow i{align-self:center;color:var(--faint);font-style:normal}
  .kv{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px solid var(--border)}
  .kv:last-child{border:0}
  .live{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:700;color:#166534;background:var(--ok-bg);border-radius:999px;padding:2px 9px}
  .live::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--ok)}
  .gauge{position:relative;height:16px;border-radius:8px;overflow:hidden;background:var(--ok-bg);margin:8px 0 2px}
  .gauge s{position:absolute;top:0;bottom:0;text-decoration:none}
  .gauge u{position:absolute;top:0;bottom:0;left:0;background:var(--ink);opacity:.9}
  .gmarks{position:relative;height:38px;font-size:9px;color:var(--muted)}
  .gmarks span{position:absolute;transform:translateX(-50%);text-align:center;line-height:1.2;white-space:nowrap}
  
  .sw{display:inline-block;width:26px;height:14px;border-radius:8px;background:#cbd5e1;position:relative;vertical-align:middle}
  .sw::after{content:"";position:absolute;top:2px;left:2px;width:10px;height:10px;border-radius:50%;background:#fff}
  .sw.on{background:var(--ink)} .sw.on::after{left:14px}
  .sw.red{background:var(--bad)} .sw.red::after{left:14px}
  .sw.dis{opacity:.4}
  .in{border:1px solid var(--border);border-radius:6px;padding:2px 8px;background:#fff;font-size:10px;line-height:15px;display:inline-block;min-width:74px;text-align:left;height:auto}
  .in.chg{border-color:#f59e0b;background:#fffbeb}
  .cells{display:flex;gap:3px;margin:6px 0 3px}
  .cells i{flex:1;height:18px;border-radius:3px}
  .dim{opacity:.4}
  .drawer{position:absolute;top:0;right:0;bottom:0;width:410px;background:#fff;border-left:1px solid var(--border);box-shadow:-6px 0 18px rgba(0,0,0,.1);padding:12px;font-size:10.5px}
  .scrim{position:absolute;inset:0;background:rgba(17,24,39,.15)}
  .fld{margin-bottom:7px} .fld label{display:block;font-size:9.5px;color:var(--muted);margin-bottom:2px}
  .dlg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:330px;background:#fff;border:1px solid var(--border);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:12px;font-size:10.5px}
  .seg{display:inline-block;min-width:24px;text-align:center;border:1px solid var(--border);border-radius:5px;padding:2px 4px;background:#fff;font-weight:600;font-size:11px}
  .seg.chg{border-color:#f59e0b;background:#fffbeb}
  .ap{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-left:5px;vertical-align:middle}
  .ap b,.ap i{font-style:normal;padding:2px 7px;font-size:10px;font-weight:600;color:var(--muted)}
  .ap b{background:var(--ink);color:#fff}
  .pre{display:inline-block;border:1px solid var(--border);border-radius:999px;padding:1px 8px;margin:4px 3px 0 0;font-size:9.5px;color:var(--muted)}
  .pre.on{background:var(--ink);color:#fff;border-color:var(--ink)}
  .callout{border-radius:8px;padding:6px 9px;font-size:10px;margin:6px 0}
  .callout.w{background:var(--warn-bg);color:#92400e} .callout.b{background:var(--bad-bg);color:#991b1b} .callout.o{background:var(--ok-bg);color:#166534} .callout.i{background:var(--info-bg);color:var(--info)}
  .hl{background:#fffbeb;font-weight:700}
  .grey td{color:var(--faint)}
  .mini{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:#fff}
  .mini h4{margin:0 0 2px;font-size:11.5px;display:flex;justify-content:space-between;align-items:center}
  .code{font-family:ui-monospace,Consolas,monospace;font-size:9.5px;background:var(--neu-bg);border-radius:6px;padding:6px 8px;white-space:pre;overflow:hidden;color:#1f2937}
  .step{display:flex;gap:8px;align-items:flex-start;padding:4px 0;border-bottom:1px solid var(--border)}
  .step:last-child{border:0}
  .step em{flex:none;width:18px;height:18px;border-radius:50%;background:var(--ink);color:#fff;font-style:normal;font-size:10px;font-weight:700;text-align:center;line-height:18px}
  .step div{flex:1} .step span{color:var(--muted)}
`
const JOB = { stock: '#111827', rec: '#2563eb', ord: '#f59e0b' }
const shell = (docL, docR, note, body) => `<section class="page"><div class="doc"><span>${docL}</span><span>${docR}</span></div><p class="note">${note}</p>
<div class="app"><aside class="side"><div class="brand">beddora</div><div class="nav">Dashboard</div><div class="nav">Procurement</div><div class="nav">Shipping</div><div class="nav">Inventory</div><div class="nav on">Settings ▾</div><div class="sub">Users</div><div class="sub on">Thrive 3PL stats</div></aside>
<div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content rel">${body}</div></div></div></section>`
const plain = (docL, docR, note, body) => `<section class="page"><div class="doc"><span>${docL}</span><span>${docR}</span></div><p class="note">${note}</p>${body}</section>`

// The 0-500 gauge: bands, fill and the thresholds that matter.
const gauge = (used, compact = false) => {
  const p = n => (n / 500 * 100).toFixed(2)
  return `<div class="gauge"><s style="left:0;width:${p(384)}%;background:var(--ok-bg)"></s><s style="left:${p(384)}%;width:${p(96)}%;background:var(--warn-bg)"></s><s style="left:${p(480)}%;width:${p(19)}%;background:#fecaca"></s><s style="left:${p(499)}%;right:0;background:#7f1d1d"></s><u style="width:${p(used)}%"></u></div>
  <div class="gmarks"><span style="left:0;transform:none">0</span>${compact ? '' : `<span style="left:${p(384)}%">384<br>80% · watch</span>`}<span style="left:${p(480)}%;transform:translateX(-100%)">480 · <b style="color:var(--bad)">chain blocks</b>▏</span><span style="left:100%;top:13px;transform:translateX(-100%)">499 · <b style="color:#7f1d1d">hard stop</b> · 500 quota▕</span></div>`
}
const kpi = (l, v, i, c = '') => `<div class="kpi ${c}"><span>${l}</span><b>${v}</b><i>${i}</i></div>`
const cells = (spent, plan) => `<div class="cells">${plan.flatMap(([k, n]) => Array(n).fill(JOB[k])).map((c, i) => `<i style="background:${c};opacity:${i < spent ? 1 : .28}"></i>`).join('')}</div>`
const legend = `<div class="legend"><span><s style="background:${JOB.stock}"></s>Stock details · 8</span><span><s style="background:${JOB.rec}"></s>Receivers · 4</span><span><s style="background:${JOB.ord}"></s>Orders · 4</span><span>Solid = spent today, faded = still to spend</span></div>`

const jobRow = (j, o = {}) => `<tr class="${o.hl ? 'hl' : ''}${o.grey ? ' grey' : ''}"><td class="l"><b>${j.name}</b> ${j.tag || ''}<div class="faint mono">${j.ep}</div></td><td>${j.cpr}</td>
<td><span class="in ${o.chg ? 'chg' : ''}">${j.every}</span></td><td>${j.next}</td><td>${j.rpd}</td>
<td><b>${j.cpd}</b></td><td>${j.lock ? '🔒' : '<span class="faint">–</span>'}</td><td>${o.ov || '<span class="sw dis"></span>'}</td><td>${j.last}</td><td><span class="btn" style="height:22px">${o.run || 'Run now'}</span></td></tr>`
const J = {
  stock: { name: 'Stock details', ep: 'GET /inventory/stockdetails', cpr: '2', every: '6 h', first: '00:00', next: 'Today 18:00', rpd: '4', cpd: '8', last: '<span class="pill ok">OK · 2 calls</span>' },
  rec: { name: 'Inbound receivers', tag: '<span class="pill neu">planned</span>', ep: 'GET /inventory/receivers', cpr: '2', every: '12 h', first: '06:00', next: 'Tomorrow 06:00', rpd: '2', cpd: '4', last: '<span class="pill ok">OK · 2 calls</span>' },
  ord: { name: 'Shipped orders', tag: '<span class="pill neu">planned</span>', ep: 'GET /orders', cpr: '2', every: '12 h', first: '09:00', next: 'Today 21:00', rpd: '2', cpd: '4', last: '<span class="pill ok">OK · 2 calls</span>' },
  fac: { name: 'Facilities', ep: 'GET /properties/facilities', cpr: '2', every: 'manual only', first: '–', next: '–', rpd: '0', cpd: '0', last: '<span class="faint">never</span>' },
  cus: { name: 'Customers', ep: 'GET /customers', cpr: '2', every: 'manual only', first: '–', next: '–', rpd: '0', cpd: '0', last: '<span class="faint">never</span>' },
}
const jobsHead = '<thead><tr><th class="l">Job</th><th>Calls / run</th><th>Every</th><th>Next run</th><th>Runs / day</th><th>Calls / day</th><th>Lock</th><th>Override</th><th>Last run</th><th></th></tr></thead>'
const feed = rows => `<table><thead><tr><th class="l">Time</th><th class="l">Job</th><th class="l">Request</th><th>Status</th><th>ms</th><th>Trigger</th><th>Used after</th></tr></thead><tbody>${rows}</tbody></table>`
const fr = (t, j, r, s, ms, tr, u, g) => `<tr class="${g ? 'grey' : ''}"><td class="l mono">${t}</td><td class="l">${j}</td><td class="l mono">${r}</td><td>${s}</td><td>${ms}</td><td>${tr}</td><td><b>${u}</b></td></tr>`

// 1 ── Overview
const p1 = plain('Thrive 3PL · API stats and budget guard', 'Design v1 · for review', 'Design only, nothing is built from this yet. Today main already caps the 3PL at 450 calls a month and refreshes stock every 8 hours (about 6 calls a day), so adding the keys cannot overrun the quota while this is designed.', `
<h2 style="font-size:20px">Thrive 3PL API stats: see every call live, set the schedule from the app, never pass the quota</h2>
<div class="grid" style="grid-template-columns:repeat(5,1fr);margin:10px 0">
${kpi('Provider quota', '500', 'calls per month')}${kpi('Chain blocks at', '480', 'scheduled + manual stop', 'act')}${kpi('Hard stop at', '499', 'nothing can pass, ever', 'bad')}${kpi('Daily budget', '16', '480 ÷ 30 days')}${kpi('Override room', '19', '480 → 499, per job, opt-in')}</div>
<div class="cols"><div>
<div class="box"><h4>What the screen gives you</h4><ul>
<li><b>Every API hit, live.</b> A feed over SSE: time, job, request, status, duration, who triggered it and the month total after the call. Blocked attempts show too, greyed, because they cost nothing.</li>
<li><b>The numbers that matter at a glance.</b> Used this month, left until 480, left until 499, spent today of 16, days left, a 0 to 500 gauge with the thresholds drawn on it.</li>
<li><b>Schedule per job, from the app.</b> How often it runs. The worker reads it from the database on every tick, so no deploy and no restart.</li>
<li><b>One shared budget of 16 calls a day.</b> Raise one job and the others slow down automatically so the total never passes 16.</li></ul></div>
<div class="box"><h4>Rules in one place</h4><ul>
<li>Under 480: jobs run on their schedule.</li>
<li>480 reached: the whole chain is blocked, nothing runs by itself. From the screen you can <b>override one job or several</b>, each with its own small allowance.</li>
<li>499 reached: refused by the backend for everyone. No setting, no override, no manual run can pass it. 1 call stays unspent under the 500 as a safety margin.</li></ul></div></div>
<div>
<div class="box"><h4>How the pieces fit</h4>
<div class="flow"><div><b>Dispatcher</b>checks the job table each minute</div><i>›</i><div><b>Gate</b>the one place that allows or refuses a call</div><i>›</i><div><b>Client</b>sends it to the 3PL</div></div>
<div class="flow"><div><b>Ledger</b>every attempt is a row</div><i>›</i><div><b>Redis pub/sub</b>existing realtime hub</div><i>›</i><div><b>SSE</b>to the screen</div></div></div>
<div class="box"><h4>Why a gate and not just a counter</h4><p>A counter you only read can be bypassed by a new code path, a retry, or a second worker. The gate is the only door to the 3PL client: each call is counted by one atomic database update before it is sent, so two workers can never both take the last call.</p></div>
<div class="box"><h4>Pages in this document</h4><p>2 Main screen · 3 Editing a schedule · 4 How the 16 calls are rebalanced · 5 Screen at 80%, 480 and 499 · 6 Gate and enforcement · 7 Data, endpoints, events, open questions</p></div>
</div></div>`)

// 2 ── Main screen
const p2 = shell('Settings › Thrive 3PL stats', 'Screen 1 of 4 · healthy month', 'Live view. The feed fills by itself over SSE; the numbers and the job table update in place. Sample data: Dec 15, 230 calls used.', `
<div class="head"><div><h1>Thrive 3PL stats <span class="live">LIVE</span></h1><div class="faint" style="font-size:10.5px">Every call to the 3PL (Extensiv) API · time zone America/Los_Angeles · month resets Jan 1</div></div><div style="display:flex;gap:6px"><span class="btn">Add manual correction</span><span class="btn p">Override…</span></div></div>
<div class="grid" style="grid-template-columns:repeat(5,1fr);margin-bottom:6px">
${kpi('Used this month', '230', 'of 480 · 46% of 500')}${kpi('Left until 480', '250', 'chain blocks after that')}${kpi('Left until 499', '269', 'hard stop, cannot be passed', 'bad')}${kpi('Today', '9 / 16', 'recomputed each midnight')}${kpi('Days left', '16', 'incl. today · pace −2')}</div>
<div class="card" style="margin-bottom:6px;padding:4px 12px 2px">${gauge(230)}</div>
<div class="grid" style="grid-template-columns:1.05fr 1fr;margin-bottom:5px;align-items:start">
<div class="card"><h3>Today's 16 calls by job <small>split of the daily budget</small></h3>${cells(9, [['stock', 8], ['rec', 4], ['ord', 4]])}${legend}</div>
<div class="card"><h3>Live feed <small>newest first · over SSE</small></h3>${feed(
  fr('14:02:11', 'Stock details', 'GET /inventory/stockdetails', '<span class="pill ok">200</span>', '412', 'schedule', '230') +
  fr('14:02:10', 'Stock details', 'POST /AuthServer/api/Token', '<span class="pill ok">200</span>', '188', 'schedule', '229') +
  fr('08:00:03', 'Shipped orders', 'GET /orders', '<span class="pill ok">200</span>', '530', 'schedule', '228'))}</div></div>
<div class="card" style="padding:0"><table>${jobsHead}<tbody>${jobRow(J.stock)}${jobRow(J.rec)}${jobRow(J.ord)}</tbody></table></div>
<p class="faint" style="margin:4px 2px 0;font-size:9.5px">Calls / run includes the auth token and follows the last real run. Facilities and customers are cached and run by hand only (not shown).</p>`)

// 3 ── Edit schedule drawer
const planRows = (rows) => rows.map(r => `<tr class="${r[5] ? 'hl' : ''}"><td class="l"><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('')
const p3 = shell('Settings › Thrive 3PL stats', 'Screen 2 of 4 · editing a schedule', 'Raising Stock details to 6 runs a day (every 4 hours). The preview shows what the other jobs would become before anything is saved. Nothing is applied until Apply.', `
<div class="head"><div><h1>Thrive 3PL stats <span class="live">LIVE</span></h1></div></div>
<div class="card dim" style="padding:0"><table>${jobsHead}<tbody>${jobRow(J.stock, { hl: 1, chg: 1 })}${jobRow(J.rec)}${jobRow(J.ord)}${jobRow(J.fac, { grey: 1 })}</tbody></table></div>
<div class="scrim"></div>
<div class="drawer"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:13px">Edit schedule · Stock details</b><span class="faint">✕</span></div>
<div class="faint mono" style="margin-bottom:6px">GET /inventory/stockdetails · 2 calls per run (token + 1 page)</div>
<div class="cols" style="gap:8px"><div class="fld"><label>Runs per day</label><span class="in chg" style="min-width:100%">6</span></div>
<div class="fld"><label>…or every (digits only)</label><span class="seg chg">4</span> h &nbsp;<span class="seg chg">00</span> m<div><span class="pre">1 h</span><span class="pre">2 h</span><span class="pre on">4 h</span><span class="pre">6 h</span><span class="pre">12 h</span><span class="pre">24 h</span></div></div></div>
<div class="faint" style="font-size:9.5px;margin:-2px 0 6px">Type digits only: hours 0 to 24, minutes in steps of 5. Next run = last run + this interval (never earlier than 1 minute from now).</div>
<div class="fld"><span class="sw"></span>&nbsp; Lock this job: the planner never takes calls from it when you change another job</div>
<div style="font-weight:700;margin:8px 0 3px">Budget preview <span class="faint" style="font-weight:400">· daily budget 16</span></div>
<table><thead><tr><th class="l">Job</th><th>Runs / day</th><th>Every</th><th>Calls / day</th><th>Change</th></tr></thead><tbody>${planRows([
  ['Stock details', '4 → 6', '6 h → 4 h', '8 → 12', '+4', 1],
  ['Inbound receivers', '2 → 1', '12 h → 24 h', '4 → 2', '−2'],
  ['Shipped orders', '2 → 1', '12 h → 24 h', '4 → 2', '−2'],
  ['Spare', '', '', '0 → 0', '']])}</tbody></table>
<div class="hb" style="margin:6px 0 2px;height:11px"><u style="width:100%;background:linear-gradient(90deg,#111827 75%,#2563eb 75% 87.5%,#f59e0b 87.5%)"></u></div>
<div style="display:flex;justify-content:space-between;font-size:10px"><b>16 of 16 calls allocated</b><span class="faint">12 + 2 + 2</span></div>
<div class="callout i"><b>Taken from the others:</b> Receivers and Orders each give 2 calls, in proportion to their share. Both are now at their minimum of 1 run a day.</div>
<div class="callout w"><b>If you ask for more:</b> 8 runs a day would need 16 calls but the most possible is 6 runs (12 calls) because the others are at their minimum. The field turns red and Apply is disabled. Pause a job to free its calls.</div>
<div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px"><span class="btn">Cancel</span><span class="btn p">Apply schedule</span></div>
<p class="faint" style="font-size:9.5px;margin:5px 0 0">Apply saves in one transaction; the server re-runs the planner and refuses a total above the daily budget.</p></div>`)

// 4 ── Planner rules + scenarios
const sc = (t, a, b, c, d) => `<tr><td class="l"><b>${t}</b></td><td class="l">${a}</td><td class="l">${b}</td><td class="l">${c}</td><td class="l">${d}</td></tr>`
const p4 = plain('Thrive 3PL · budget planner', 'Page 4 of 7', 'One rule keeps the month safe: the sum of every job\'s calls a day never exceeds the daily budget. The planner is a pure function (same code on the server and in the preview), which makes it easy to test.', `
<div class="cols"><div>
<div class="box"><h4>Daily budget, kept honest all month</h4><ul>
<li>Daily budget = floor((480 − used so far) ÷ days left, today included). On a 30-day month with an on-pace start that is 16 (480 ÷ 30).</li>
<li>It is recomputed at midnight, so a quiet day gives calls back to the following days and an over-spend is paid back, instead of the month drifting.</li>
<li>31-day months come out at 15 or 16 by themselves; no special case.</li></ul></div>
<div class="box"><h4>How a job costs calls</h4><ul>
<li>Calls a day = calls per run × runs a day. Runs a day = 24 h ÷ interval (4 h 48 m is allowed: 5 runs).</li>
<li>Calls per run starts as an estimate, then follows the last real run (token + pages), never below the estimate. The first run per job is therefore the measuring run.</li>
<li>The token call (1 per run) is counted in every run on purpose. When two runs fall within 50 minutes they share one token and the saved calls are credited back to the pool, so reality is always at or under the plan.</li></ul></div>
<div class="box"><h4>The planner, step by step</h4>
<div class="step"><em>1</em><div><b>You change job X</b><br><span>to a number of runs a day or an interval; the planner converts it to calls a day.</span></div></div>
<div class="step"><em>2</em><div><b>Spare first</b><br><span>unallocated calls are used before anything is taken from another job.</span></div></div>
<div class="step"><em>3</em><div><b>Then take from the pool</b><br><span>pool = enabled, scheduled jobs that are not locked. Each gives in proportion to its share, rounded to whole calls.</span></div></div>
<div class="step"><em>4</em><div><b>Floor per job</b><br><span>a pooled job never drops below 1 run a day unless you pause it.</span></div></div>
<div class="step"><em>5</em><div><b>Not enough?</b><br><span>X is capped at the largest feasible value and the screen says which job to pause or unlock.</span></div></div>
<div class="step"><em>6</em><div><b>Lowering X</b><br><span>the freed calls become Spare, not silently handed out. A Spread spare button shares them with the pool.</span></div></div></div>
</div><div>
<div class="card"><h3>Worked examples <small>start: Stock 8 · Receivers 4 · Orders 4 calls a day</small></h3>
<table class="spec"><thead><tr><th class="l">You do</th><th class="l">Stock</th><th class="l">Receivers</th><th class="l">Orders</th><th class="l">Result</th></tr></thead><tbody>
${sc('Stock to 6 runs a day (every 4 h)', '12 calls', '2 · every 24 h', '2 · every 24 h', '<span class="pill ok">16 / 16</span>')}
${sc('Stock to 8 runs a day (every 3 h)', 'capped at 12', '2', '2', '<span class="pill warn">max 6 runs</span> others at minimum')}
${sc('Lock Orders, Stock to 6 runs', 'capped at 10 · 5 runs (every 4 h 48 m)', '2', '4 · locked', '<span class="pill warn">max 5 runs</span>')}
${sc('Pause Receivers, Stock to 8 runs', 'capped at 14 · 7 runs (every 3 h 26 m)', 'paused · 0', '2 (4 minus its minimum 2)', '<span class="pill warn">max 7 runs</span> 16 / 16')}
${sc('Orders to 1 run a day (every 24 h)', '8', '4', '2', '<span class="pill info">Spare 2</span> not redistributed')}
${sc('Then click Spread spare', '9', '5', '2', '<span class="pill ok">16 / 16</span> shared 8 : 4')}
</tbody></table></div>
<div class="box" style="margin-top:8px"><h4>Edge cases</h4><ul>
<li><b>Manual runs</b> spend from today's budget but never move the schedule. After a manual run the day shows e.g. 11 / 16.</li>
<li><b>Next run = last run + interval.</b> A saved change moves it to last run + the new interval, never earlier than a minute from now. A brand-new job runs once when enabled.</li>
<li><b>Server was down at a run time:</b> that run happens once when it is back. No catch-up burst of missed runs.</li>
<li><b>Daily pacing:</b> a scheduled run that would take today past the daily budget waits for tomorrow (deferred, costs nothing, shown grey).</li>
<li><b>Minimum interval 30 minutes</b> per job, to stop a typo from draining a day in one go.</li>
<li><b>Two people editing:</b> the save carries the plan version; a stale version is refused and the screen reloads.</li></ul></div>
</div></div>`)

// 5 ── States
const mini = (title, pill, used, rows, note, extra = '') => `<div class="mini"><h4><span>${title}</span>${pill}</h4><div class="faint" style="font-size:10px">${used} used of 480 · ${note}</div>${gauge(parseInt(used), true)}<table style="margin-top:2px"><thead><tr><th class="l">Job</th><th>Next run</th><th>Override</th><th></th></tr></thead><tbody>${rows}</tbody></table>${extra}</div>`
const mr = (n, nx, ov, run, cls = '') => `<tr class="${cls}"><td class="l"><b>${n}</b></td><td>${nx}</td><td>${ov}</td><td><span class="btn" style="height:21px">${run}</span></td></tr>`
const p5 = plain('Thrive 3PL · the four states of the month', 'Page 5 of 7', 'The same screen in each state. The state is computed on the server and pushed over SSE; the screen never decides it on its own.', `
<div class="cols">
${mini('Normal', '<span class="pill ok">Below 384</span>', '230', mr('Stock details', 'Today 18:00', '<span class="sw dis"></span>', 'Run now') + mr('Shipped orders', 'Today 21:00', '<span class="sw dis"></span>', 'Run now'), 'everything on schedule', '<div class="callout o">Jobs run by themselves. Override switches are off and disabled: nothing to override yet.</div>')}
${mini('Watch · 80% of 480', '<span class="pill warn">384 to 479</span>', '391', mr('Stock details', 'Today 18:00', '<span class="sw dis"></span>', 'Run now') + mr('Shipped orders', 'Today 21:00', '<span class="sw dis"></span>', 'Run now'), '89 left until the block', '<div class="callout w">Amber banner and one notification through the existing notification engine. Still fully automatic. The screen shows how many days the remaining 89 calls last at today\'s pace.</div>')}
${mini('Chain blocked · 480', '<span class="pill bad">480 to 498</span>', '480', mr('Stock details', '<span class="pill bad">blocked</span>', '<span class="sw"></span> 0 / 5', 'Run now', '') + mr('Shipped orders', '<span class="pill bad">blocked</span>', '<span class="sw red"></span> 4 / 4', 'Run now'), '19 left until the hard stop', '<div class="callout b"><b>All scheduled runs stop.</b> The dispatcher no longer queues anything. Override per job (the switch asks for an allowance) or use Override… to pick several. Allowances share the 19 calls left and expire at month end.</div>')}
${mini('Hard stop · 499', '<span class="pill bad">499</span>', '499', mr('Stock details', '<span class="pill bad">refused</span>', '<span class="sw dis"></span> locked', 'Run now') + mr('Shipped orders', '<span class="pill bad">refused</span>', '<span class="sw dis"></span> locked', 'Run now'), '0 allowed, 1 left under 500', '<div class="callout b"><b>Nothing can pass.</b> Run now and Override are disabled, and the server refuses even a direct API call or an edited schedule. Only the month rolling over or an admin correction of the used count lifts it.</div>')}
</div>
<div class="cols" style="margin-top:6px"><div class="box"><h4>Override dialog (state: chain blocked)</h4><p><b>Allow Shipped orders to use up to</b> <span class="in chg" style="min-width:36px">4</span> <b>more calls this month?</b> 19 calls are left under the hard stop; 4 would be reserved for this job. Reason (required): <span class="in" style="min-width:120px">Need stock before Monday</span> <span class="btn p" style="height:22px">Grant</span></p></div>
<div class="box"><h4>Override rules</h4><ul><li>Per job allowance in calls, not a time window: it is used up call by call and the gate counts it down.</li><li>Sum of open allowances can never exceed what is left under 499. Asking for more is refused with the maximum shown.</li><li>Who, when, how many and why is kept in the ledger. Needs the separate override permission.</li></ul></div></div>`)

// 6 ── Gate and enforcement
const p6 = plain('Thrive 3PL · gate and enforcement', 'Page 6 of 7', 'The gate sits inside the 3PL client, so the dispatcher, the Run now button, a script or a future job all pass through it. There is no second way to reach the API.', `
<div class="cols"><div>
<div class="card"><h3>Gate order <small>first refusal wins · a refusal makes no API call</small></h3>
<table class="spec"><thead><tr><th>#</th><th class="l">Check</th><th class="l">Outcome</th></tr></thead><tbody>
<tr><td>1</td><td class="l"><b>Hard cap.</b> used ≥ 499, constant in code, not a setting</td><td class="l"><span class="pill bad">HARD_STOP</span> no override can pass</td></tr>
<tr><td>2</td><td class="l"><b>Soft cap.</b> used ≥ 480 and the job has no allowance left</td><td class="l"><span class="pill bad">CHAIN_BLOCKED</span></td></tr>
<tr><td>3</td><td class="l"><b>Job on?</b> scheduled trigger and job paused or manual only</td><td class="l"><span class="pill neu">SKIPPED</span></td></tr>
<tr><td>4</td><td class="l"><b>Daily pacing.</b> scheduled trigger and today + run estimate &gt; daily budget</td><td class="l"><span class="pill neu">DEFERRED</span> to tomorrow</td></tr>
<tr><td>5</td><td class="l"><b>Run headroom.</b> calls left under the cap &lt; calls the run needs</td><td class="l"><span class="pill warn">NOT_STARTED</span> avoids a wasted token</td></tr>
<tr><td>6</td><td class="l"><b>Atomic count.</b> one UPDATE adds 1 only where calls &lt; cap and returns the new total</td><td class="l"><span class="pill ok">ALLOWED</span> or refused if a race used the last call</td></tr></tbody></table></div>
<div class="box" style="margin-top:8px"><h4>Things that quietly burn calls, and what stops them</h4><ul>
<li><b>BullMQ retries.</b> The channel-sync queue retries a failed job twice. The 3PL queue gets attempts = 1: a failed run waits for its next slot.</li>
<li><b>401 re-auth.</b> The client retries once with a new token (2 calls). Kept, but both calls pass the gate.</li>
<li><b>Counted before sending.</b> A timeout or 5xx still counts, because the provider may have counted it.</li>
<li><b>Paging.</b> A run stops at the cap mid-way; stock rows are only replaced after every page was read, so a cut-off run never wipes data.</li>
<li><b>Calls from outside the app</b> (Postman, a test script, the key tests already done). Use Add manual correction to add them to the used count, with a note. The gate then protects the real number.</li></ul></div>
</div><div>
<div class="card"><h3>From click to screen <small>what happens on a schedule change</small></h3>
<div class="step"><em>1</em><div><b>Screen</b> → PUT /threepl/stats/jobs/:key with the new interval and the plan version<br><span>the server runs the planner again; invalid totals get 422 with the maximum possible</span></div></div>
<div class="step"><em>2</em><div><b>Database</b> job rows updated in one transaction, next run recomputed<br><span>nothing to deploy, the worker reads the table, never a constant</span></div></div>
<div class="step"><em>3</em><div><b>Dispatcher</b> (every 60 s, a database read, no API call)<br><span>finds jobs with next run due and state not blocked, queues them with a slot id so it cannot queue twice</span></div></div>
<div class="step"><em>4</em><div><b>Worker</b> runs the sync, every request goes through the gate and the client</div></div>
<div class="step"><em>5</em><div><b>Ledger row + counters</b> written with each attempt, then published to Redis<br><span>topics threepl.call, threepl.budget, threepl.jobs, threepl.state on the existing realtime hub</span></div></div>
<div class="step"><em>6</em><div><b>SSE</b> to every open screen<br><span>reconnect sends Last-Event-ID and the server replays missed rows from the ledger</span></div></div></div>
<div class="box" style="margin-top:8px"><h4>Where it plugs into what exists</h4><ul>
<li><b>Replaces</b> the static 450 limit and the fixed 8 hour interval in the code now on main (threepl.usage.ts, threepl.sync.ts).</li>
<li><b>Reuses</b> platform/realtime (topic registry, SSE connection, Redis transport) and its per-topic authorize hook.</li>
<li><b>Reuses</b> the channel-sync runner for status and logging; only the trigger changes from a fixed repeat to the dispatcher.</li>
<li><b>Month key</b> uses one time zone (Los Angeles, like the business day), not UTC as today.</li></ul></div>
</div></div>`)

// 7 ── Data, API, events, open questions
const p7 = plain('Thrive 3PL · data, endpoints, events', 'Page 7 of 7', 'What would be built, in the order it would ship.', `
<div class="cols3">
<div><div class="box"><h4>Tables</h4><ul>
<li><b>threepl_job_config</b> job_key, enabled, mode (scheduled | manual), interval_minutes, locked, calls_per_run_est / last, next_run_at, last_run_at, last_status, override_remaining, override_by / at, version</li>
<li><b>threepl_api_call</b> (ledger) id, at, month, job_key, trigger (schedule | manual | override | correction), method, path, status, duration_ms, outcome, used_after, run_id</li>
<li><b>threepl_api_usage</b> (exists) month, calls, + adjustment and note</li>
<li><b>threepl_budget_settings</b> one row: soft cap (default 480, editable only down), no hard cap here: 499 is a constant</li></ul></div>
<div class="box"><h4>Permissions</h4><ul><li><b>view</b> the screen and feed</li><li><b>manage</b> edit schedules, Run now</li><li><b>override</b> grant allowances, add corrections (separate, narrower)</li></ul><p>Same permission-tab pattern as the other settings screens.</p></div></div>
<div><div class="box"><h4>Endpoints · /threepl/stats</h4><div class="code">GET    /summary
GET    /jobs
POST   /jobs/plan          dry run
PUT    /jobs/:key          apply
POST   /jobs/:key/run      manual run
POST   /overrides          grant
DELETE /overrides/:key     revoke
POST   /usage/adjust       correction
GET    /calls?cursor=      ledger page
GET    /stream             SSE</div></div>
<div class="box"><h4>SSE events</h4><div class="code">threepl.call    {id, at, job, method, path,
                 status, ms, outcome,
                 trigger, usedAfter}
threepl.budget  {used, softCap, hardCap,
                 leftSoft, leftHard,
                 today, dailyBudget, state}
threepl.jobs    {job, nextRunAt, every,
                 callsPerDay, status}
threepl.state   {from, to}   # NORMAL WATCH
                             # BLOCKED HARD_STOP</div></div></div>
<div><div class="box"><h4>Build order</h4><ul>
<li><b>1. Guard + ledger + read-only screen.</b> Gate, counters, ledger, SSE, gauge and feed. Ship first: from here every call is visible and capped.</li>
<li><b>2. Schedule from the database.</b> Dispatcher, job table, planner, edit drawer.</li>
<li><b>3. Block, override, notifications.</b> The 480 chain block, allowances, 80% and 480 alerts.</li>
<li><b>4. More jobs.</b> Receivers and Orders only once a screen needs them; their share sits in Spare until then.</li></ul></div>
<div class="box"><h4>Please confirm before building</h4><ul>
<li>Does the 3PL count the token call and failed calls in the 500? Design assumes yes (safest).</li>
<li>Does their month reset on the 1st, and in which time zone? Reset day will be a setting.</li>
<li>Have calls already been made outside the app this month? They go in as a correction first.</li>
<li>Home for the screen: Settings › Thrive 3PL stats, or under Inventory?</li>
<li>Minimum 1 run a day per job and 30 minute minimum interval: right limits?</li>
<li>Soft cap 480 and hard cap 499: fixed as specified; soft cap editable only downward.</li></ul></div></div>
</div>`)

const html = `${base.replace(/<\/style>[\s\S]*$/, '')}${extra}</style></head><body>${p1}${p2}${p3}${p4}${p5}${p6}${p7}</body></html>`
fs.writeFileSync(path.join(dir, 'threepl-stats-design.html'), html.replace('<title>FBM Dashboard design (Shipping > Orders)</title>', '<title>Thrive 3PL API stats and budget guard</title>'))
