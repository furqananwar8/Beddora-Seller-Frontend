// Builds system-performance-tab-design.html on the same shell/stylesheet as the other design PDFs (fbm-dashboard-design.html).
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n').replace('FBM Dashboard design (Shipping > Orders)', 'System > Jobs & Redis > Performance')
const extra = `
  .live{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:700;color:#166534;background:var(--ok-bg);border-radius:999px;padding:2px 9px;margin-left:8px;vertical-align:middle}
  .panel{background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:9px}
  .panel h3{margin:0;font-size:12px}.panel p.s{margin:1px 0 6px;color:var(--muted);font-size:10px}
  .k4{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-bottom:9px}
  .kpi.bad{background:#fef2f2}.kpi.warn{border-color:#fcd34d;background:#fffbeb}
  svg.ch2{display:block;width:100%;height:62px}svg.ch2.t{height:42px}svg.ch2 polyline,svg.ch2 line{vector-effect:non-scaling-stroke}
  .lg{display:flex;gap:12px;font-size:9.5px;color:var(--muted);margin-top:2px}.lg s{text-decoration:none;display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
  .hintrow{display:flex;gap:8px;align-items:flex-start;padding:3px 0;font-size:10.5px}.hintrow code{font-family:ui-monospace,Consolas,monospace;font-size:9.5px;font-weight:700}
  .verdict{border:1px solid #bbf7d0;background:#f0fdf4;color:#166534;border-radius:6px;padding:5px 9px;margin-bottom:6px;font-size:10.5px}
  .vbad{border-color:#fecaca;background:#fef2f2;color:#991b1b}
  .flow{display:flex;gap:5px;align-items:stretch;margin:6px 0}.flow div{flex:1;border:1px solid var(--border);border-radius:8px;padding:6px 8px;background:#fff;font-size:10px}
  .flow div b{display:block;font-size:10.5px;margin-bottom:2px}.flow i{align-self:center;color:var(--faint);font-style:normal}
  td.r{color:var(--bad);font-weight:600}td.o{color:var(--warn);font-weight:600}
`
const shell = (n, title, body, extraNav = '') => `
<section class="page">
  <div class="doc"><span>Beddora · System › Jobs &amp; Redis › Performance</span><span>${n} / 7 · ${title}</span></div>
  ${extraNav}
  <div class="app">
    <aside class="side">
      <div class="brand">beddora</div>
      <div class="nav">Dashboard</div><div class="nav">Procurement</div><div class="nav">Shipping</div><div class="nav">Inventory</div><div class="nav">Profit</div>
      <div class="nav on">System ▾</div><div class="sub">Users</div><div class="sub on">Jobs &amp; Redis</div>
    </aside>
    <div class="main">
      <div class="top"><span>User</span><div class="avatar"></div></div>
      <div class="content">${body}</div>
    </div>
  </div>
</section>`
const head = `<div class="head" style="display:block"><h1>Jobs &amp; Redis <span class="live">● LIVE</span></h1><div class="muted" style="margin-top:2px">What the app is doing in the background, and what it is remembering right now. Updates by itself.</div></div>
  <div class="tabs" style="margin-top:8px"><div class="tab">Jobs</div><div class="tab">Redis</div><div class="tab on">Performance <span class="pill info">new</span></div></div>`
const sample = `<p class="note"><b>Sample figures</b> to show the layout; the live tab fills from your server every 5 s.</p>`
const range = `<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;font-size:10.5px"><span class="muted">Tables and rankings cover the last</span><span class="btn">5 min</span><span class="btn">15 min</span><span class="btn p">1 hour</span></div><div class="verdict vbad" style="font-weight:600">3 urgent problems right now. See "What to do".</div>`
const kpis = `<div class="k4">
  <div class="kpi bad"><span>Server pause</span><b>240 ms</b><i>main thread is being blocked</i></div>
  <div class="kpi warn"><span>CPU used</span><b>93%</b><i>of one core; near 100% = server is the bottleneck</i></div>
  <div class="kpi"><span>Requests running now</span><b>18</b><i>API calls in progress on this server</i></div>
  <div class="kpi"><span>Memory</span><b>1,412 MB</b><i>880 MB of it is live data</i></div></div>`
const grid = (h) => `<g stroke="#e5e7eb" stroke-dasharray="3 3"><line x1="0" y1="${h * .25}" x2="700" y2="${h * .25}"/><line x1="0" y1="${h * .6}" x2="700" y2="${h * .6}"/></g>`
const stall = `<svg class="ch2 t" viewBox="0 0 700 100" preserveAspectRatio="none">${grid(100)}
  <polyline fill="rgba(220,38,38,.12)" stroke="#dc2626" stroke-width="2" points="0,92 60,88 120,90 180,82 230,44 260,24 290,62 340,86 400,84 450,32 480,20 520,54 580,88 640,86 700,90 700,95 0,95"/>
  <polyline fill="none" stroke="#d97706" stroke-width="2" points="0,90 60,82 120,86 180,72 230,32 260,12 290,52 340,80 400,76 450,22 480,10 520,42 580,82 640,78 700,84"/>
  </svg>
  <div class="lg"><span><s style="background:#dc2626"></s>Pause (p99)</span><span>peaks: daily catalog refresh, order import</span><span><s style="background:#d97706"></s>Longest pause</span></div>`
const cpu = `<svg class="ch2 t" viewBox="0 0 700 60" preserveAspectRatio="none">${grid(60)}
  <polyline fill="rgba(79,70,229,.1)" stroke="#4f46e5" stroke-width="2" points="0,40 100,36 200,22 260,8 340,34 450,6 520,20 600,38 700,36 700,55 0,55"/>
  <polyline fill="none" stroke="#7c3aed" stroke-width="2" points="0,50 100,48 200,40 260,30 340,46 450,28 520,38 600,48 700,47"/></svg>
  <div class="lg"><span><s style="background:#4f46e5"></s>CPU %</span><span><s style="background:#7c3aed"></s>Requests running</span></div>`

const p1 = shell(1, 'Performance tab · is the server stalling?', `${head}${range}${kpis}
  <div class="panel"><h3>What to do</h3><p class="s">Worked out from the numbers below. The first line is the most urgent.</p>
    <div class="hintrow"><span class="pill bad">Urgent</span><div><code>Main thread</code> — the server paused up to 240 ms at a time. Something is doing heavy work in the request thread.</div></div>
    <div class="hintrow"><span class="pill warn">Fix</span><div><code>GET /api/shipping/orders</code> — asked 412 times, 380 ms each. Cache it (Redis) so most visits skip the work.</div></div>
    <div class="hintrow"><span class="pill warn">Fix</span><div><code>ChannelShipment.findMany</code> — 1,900 queries, 210 ms each. Check its filters have an index, or cache the result.</div></div>
    <div class="hintrow"><span class="pill bad">Urgent</span><div><code>Stalls</code> — 7 stalls of 200 ms or more in the last 15 minutes. See "Recent stalls".</div></div>
    <div class="hintrow"><span class="pill bad">Urgent</span><div><code>VPS</code> — 14% of CPU time is being taken by other guests on the same host. This is the provider, not our code.</div></div>
    <div class="hintrow"><span class="pill info">Note</span><div><code>amazon-catalog · refresh</code> — runs up to 95 s. Run it as a sandboxed processor so it cannot stall requests.</div></div></div>
  <div class="panel"><h3>Is the server stalling?</h3><p class="s">Server pause is how late the server answers even a tiny task. Spikes mean one piece of work is hogging the main thread; match the time with the stall list (page 2) and the tables (page 4).</p>${stall}</div>`)

const path2 = `<svg class="ch2" style="height:84px" viewBox="0 0 700 90" preserveAspectRatio="none">${grid(90)}
  <polyline fill="rgba(148,163,184,.25)" stroke="#94a3b8" stroke-width="2" points="0,84 90,84 160,40 175,84 700,84"/>
  <polyline fill="rgba(79,70,229,.12)" stroke="#4f46e5" stroke-width="2" points="0,62 100,60 200,63 300,58 400,62 500,61 600,59 700,62 700,84 0,84"/>
  <polyline fill="none" stroke="#dc2626" stroke-width="2" points="0,83 700,83"/></svg>
  <div class="lg"><span><s style="background:#94a3b8"></s>Connect (incl. TLS)</span><span><s style="background:#4f46e5"></s>Wait for first byte</span><span><s style="background:#16a34a"></s>Download</span><span><s style="background:#dc2626"></s>Server pause</span></div>`
const p2 = shell(3, 'Browser → VPS · network or our code?', `${head}${sample}
  <div class="panel"><h3>From the browser to the VPS</h3><p class="s">Your browser sends a tiny request every 5 seconds. If it is slow while the server is not stalling, the problem is the way there, not our code.</p>
    <div class="verdict">A tiny request answers in 48 ms and the server is not stalling. The way to the VPS is healthy.</div>${path2}
    <p class="muted" style="margin:4px 0 0;font-size:10px">Shows your own connection only. Someone in another city may see a different line, so ask them to open this tab too.</p></div>
  <div class="cols">
    <div class="panel"><h3>The path of one request</h3><p class="s">Where each number comes from.</p>
      <div class="flow"><div><b>Browser</b>measures total, DNS, connect, TLS, wait, download</div><i>→</i><div><b>Internet / proxy</b>the part we cannot see directly</div><i>→</i><div><b>VPS · our app</b>reports its own time in a <span class="mono">Server-Timing</span> header</div></div>
      <p class="muted" style="margin:4px 0 0">Total − app time = time on the way. Both are shown, so the blame is not a guess.</p></div>
    <div class="panel"><h3>How to read the verdict</h3>
      <table class="spec"><tr><th>You see</th><th>Meaning</th></tr>
      <tr><td><b>Wait high, Server pause low</b></td><td>Slow path: distance, VPS network or proxy.</td></tr>
      <tr><td><b>Server pause high</b></td><td>Our code is blocking the server (even a tiny ping waits).</td></tr>
      <tr><td><b>Connect spikes</b></td><td>New connections or TLS handshakes are slow.</td></tr></table></div></div>`)

const row = (k, c, t, a, ac, p, pc, w, wc) => `<tr><td class="l mono">${k}</td><td class="mono">${c}</td><td class="mono"><b>${t}</b></td><td class="mono ${ac}">${a}</td><td class="mono ${pc}">${p}</td><td class="mono ${wc}">${w}</td></tr>`
const thead = (what, extra = '') => `<tr><th class="l">${what}</th><th>Times</th><th>Total time</th><th>Average</th><th>Slowest 1 in 20</th><th>Worst</th>${extra}</tr>`
const p3 = shell(4, 'Ranked tables · who is hogging the server', `${head}${sample}
  <div class="panel"><h3>Slowest requests (API)</h3><p class="s">Ranked by total time spent, so a quick call made thousands of times shows up next to a slow call made twice. Frequent and slow GETs are the ones to cache.</p>
    <table>${thead('Request')}
    ${row('GET /api/shipping/orders', 412, '156 s', '380 ms', 'o', '1.9 s', 'r', '4.2 s', 'r')}
    ${row('GET /api/product-managers/pickers', 96, '71 s', '740 ms', 'r', '2.6 s', 'r', '6.1 s', 'r')}
    ${row('POST /api/barcode/sessions/:id/scan', '1,640', '49 s', '30 ms', '', '90 ms', '', '310 ms', '')}
    ${row('GET /api/inventory/warehouse', 130, '38 s', '290 ms', 'o', '1.1 s', 'r', '2.0 s', 'r')}</table></div>
  <div class="cols">
    <div class="panel"><h3>Database queries</h3><p class="s">Which table and action keep the database busy.</p>
      <table>${thead('Query')}
      ${row('ChannelShipment.findMany', '1,900', '399 s', '210 ms', 'o', '600 ms', 'o', '2.4 s', 'r')}
      ${row('raw.queryRaw', 620, '248 s', '400 ms', 'r', '1.5 s', 'r', '3.0 s', 'r')}
      ${row('Product.findMany', 740, '111 s', '150 ms', '', '420 ms', 'o', '900 ms', 'o')}</table></div>
    <div class="panel"><h3>Background jobs</h3><p class="s">How long each kind of job ran in the last hour.</p>
      <table>${thead('Queue · job', '<th>Failed</th>')}
      <tr><td class="l mono">parcel-tracking · poll</td><td class="mono">120</td><td class="mono"><b>16 min</b></td><td class="mono o">8 s</td><td class="mono">21 s</td><td class="mono">31 s</td><td class="mono">0</td></tr>
      <tr><td class="l mono">amazon-catalog · refresh</td><td class="mono">3</td><td class="mono"><b>3 min</b></td><td class="mono r">62 s</td><td class="mono r">95 s</td><td class="mono r">95 s</td><td class="mono">0</td></tr>
      <tr><td class="l mono">email · send</td><td class="mono">340</td><td class="mono"><b>2.3 min</b></td><td class="mono">0.4 s</td><td class="mono">1 s</td><td class="mono">2 s</td><td class="mono">4</td></tr></table></div></div>`)

const p4 = shell(7, 'Where to look first · limits', `<div class="head"><h1>Where to look first</h1></div>
  <p class="note">Backend commits since Tuesday 8 Dec that add work on the server. These are <b>suspects to check with the new tab, not proven causes</b>: nothing here has been measured on the live server yet.</p>
  <div class="panel"><table class="spec"><tr><th>Commit</th><th>What it added</th><th>Why it can cost time</th></tr>
    <tr><td class="mono">ec2424c / 7cbd448</td><td>Poll carrier status for channel packages</td><td>Recurring job reading ChannelShipment by tracking state. Watch its runs and whether it shares the main process.</td></tr>
    <tr><td class="mono">a867f58 / c13b0c6</td><td>Daily refresh of Amazon parent/child relationships</td><td>Large catalog pass; if it runs in the main process it stalls requests while it works.</td></tr>
    <tr><td class="mono">2e41aa5, 3757fa9</td><td>Best Buy and Walmart Retail order sources (raw SQL)</td><td>Shipping › Orders now queries more channels per page load.</td></tr>
    <tr><td class="mono">2549bd6</td><td>Shopify fulfilled / cancelled webhooks refresh Shipping › Orders</td><td>Each webhook triggers a refresh for everyone watching the screen.</td></tr>
    <tr><td class="mono">57837d8, 1d19023 + other PM Managers picker commits</td><td>Variations grouped under parents, SKUs listed per country</td><td>Heavy grouping on every open of the picker; a good cache candidate.</td></tr>
    <tr><td class="mono">e073e46, facd00f</td><td>Scan sessions re-read the SKU mapping; one line per channel and internal SKU</td><td>More rows read and written on every scan, and scans are very frequent.</td></tr>
    <tr><td class="mono">e41f59e</td><td>Email priority lanes and Gmail throttle pause</td><td>More queue activity; check the email queue's run counts.</td></tr></table></div>
  <div class="cols">
    <div class="panel"><h3>Also worth knowing</h3><ul class="t">
      <li>Going from a few users to 30 multiplies every frequent request: slow <i>and</i> frequent page-load GETs are the first to cache.</li>
      <li>Jobs share the API's Node process unless they are sandboxed processors (PDF, exports, imports, catalog sync are). A heavy non-sandboxed job shows as a Server pause spike.</li>
      <li>Flat pause chart but slow browser ping: look at the VPS (CPU steal, network, proxy) rather than the code.</li></ul></div>
    <div class="panel"><h3>Limits of this first version</h3><ul class="t">
      <li>Request, query, stall and per-person numbers live in server memory: they reset on restart and cover one server each. Alerts show on the screen only: nothing is emailed or pushed, by design.</li>
      <li>"What people actually wait" comes from browsers that report every 30 s: a tab closed before its first report is not counted, and "our code" needs the Server-Timing header to reach the browser through the proxy (shows a dash when it does not).</li>
      <li>Machine stats read the VPS's own counters; "stolen" is available on Linux only.</li>
      <li>Job timings come from the finished jobs Redis still keeps (last 200 per queue).</li>
      <li>The pause chart says <i>when</i> the server stalled and the tables say what was busy then. A CPU profile is the next step if that is not enough.</li></ul></div></div>`)


const pStalls = shell(2, 'Recent stalls · who uses the server', `${head}
  <div class="panel"><h3>Recent stalls</h3><p class="s">Each time the server froze for 200 ms or more, with what was running when it came back. The first request or job listed is the likeliest cause, not a proof: a short blocking step may already be finished.</p>
    <table><tr><th class="l">When</th><th>Froze for</th><th class="l">Requests running</th><th class="l">Jobs running</th></tr>
    <tr><td class="l mono">14:32:08</td><td class="mono r">1.4 s</td><td class="l mono">GET /api/product-managers/pickers ×3, GET /api/shipping/orders</td><td class="l mono">amazon-catalog · refresh</td></tr>
    <tr><td class="l mono">14:31:41</td><td class="mono o">420 ms</td><td class="l mono">POST /api/purchase-invoices, GET /api/shipping/orders ×2</td><td class="l mono">none</td></tr>
    <tr><td class="l mono">14:29:15</td><td class="mono o">310 ms</td><td class="l mono">GET /api/inventory/warehouse</td><td class="l mono">parcel-tracking · poll</td></tr></table></div>
  <div class="panel"><h3>Who is using the server</h3><p class="s">People ranked by the server time their requests took. One person refreshing a heavy page all day can outweigh ten others.</p>
    <table><tr><th class="l">Person</th><th>Requests</th><th>Total time</th><th>Average in our code</th><th>Average they waited</th><th>Worst</th></tr>
    <tr><td class="l">Warehouse user 1</td><td class="mono">2,310</td><td class="mono"><b>141 s</b></td><td class="mono">61 ms</td><td class="mono">95 ms</td><td class="mono o">900 ms</td></tr>
    <tr><td class="l">Procurement user 2</td><td class="mono">480</td><td class="mono"><b>96 s</b></td><td class="mono o">200 ms</td><td class="mono r">1.4 s</td><td class="mono r">4.2 s</td></tr>
    <tr><td class="l">Shipping user 3</td><td class="mono">1,120</td><td class="mono"><b>88 s</b></td><td class="mono">79 ms</td><td class="mono">110 ms</td><td class="mono">1.1 s</td></tr></table></div>
  <div class="panel"><h3>What people actually wait</h3><p class="s">Measured in each person's browser for every screen's calls. Gap on one person → their connection; on everyone → VPS or proxy. "People" = who made the call.</p>
    <table><tr><th class="l">Call (as the browser sees it)</th><th>Times</th><th>People</th><th class="l">Most active</th><th>People waited</th><th>Our code</th><th>Everything else</th><th>Slowest 1 in 20</th></tr>
    <tr><td class="l mono">GET /shipping/orders</td><td class="mono">412</td><td class="mono">21</td><td class="l muted">User A (88), User B (61), User C (40)</td><td class="mono o"><b>720 ms</b></td><td class="mono">380 ms</td><td class="mono o">340 ms</td><td class="mono r">2.6 s</td></tr>
    <tr><td class="l mono">GET /product-managers/pickers</td><td class="mono">96</td><td class="mono">3</td><td class="l muted">User D (70), User E (18), User F (8)</td><td class="mono r"><b>1.9 s</b></td><td class="mono r">740 ms</td><td class="mono r">1.2 s</td><td class="mono r">4.8 s</td></tr>
    <tr><td class="l mono">POST /barcode/sessions/:id/scan</td><td class="mono">1,640</td><td class="mono">6</td><td class="l muted">User G (910), User H (400), User I (210)</td><td class="mono"><b>110 ms</b></td><td class="mono">30 ms</td><td class="mono">80 ms</td><td class="mono">260 ms</td></tr></table></div>`)

const pConn = shell(5, 'Live connections · database · Redis', `${head}${sample}
  <div class="panel"><h3>Live connections</h3><p class="s">Each open screen keeps a live-update connection to the server. More people means more connections, and every update is sent down each one.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr 2fr;gap:9px">
      <div class="kpi"><span>Open connections</span><b>74</b><i>on this server</i></div><div class="kpi"><span>People connected</span><b>29</b><i>distinct users</i></div>
      <table><tr><th class="l">Live topic</th><th>Listening</th><th>Updates sent (last hour)</th></tr>
      <tr><td class="l mono">notification</td><td class="mono">29</td><td class="mono">186</td></tr>
      <tr><td class="l mono">shipping.orders</td><td class="mono">21</td><td class="mono r">1,940</td></tr>
      <tr><td class="l mono">system.jobs</td><td class="mono">2</td><td class="mono">310</td></tr></table></div></div>
  <div class="cols">
    <div class="panel"><h3>Database</h3><p class="s">Connections the database is holding open for us.</p>
      <div class="k4" style="grid-template-columns:1fr 1fr"><div class="kpi warn"><span>Connections</span><b>83 / 100</b><i>12 running a query</i></div><div class="kpi warn"><span>Waiting on a lock</span><b>2</b><i>4 open but idle</i></div></div>
      <div class="muted">Longest query running now: <b style="color:var(--text)">6.2 s</b></div><div class="mono" style="background:#f1f5f9;border-radius:4px;padding:5px 7px;margin-top:3px">SELECT … FROM channel_shipments WHERE tracking_done = false AND (tracked_at IS NULL OR tracked_at &lt; …</div></div>
    <div class="panel"><h3>Redis</h3><p class="s">Every request checks the login session in Redis, so a slow Redis slows everything.</p>
      <div class="k4" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><span>Answer time</span><b>2.1 ms</b><i>one PING</i></div><div class="kpi"><span>Per second</span><b>1,420</b><i>operations</i></div><div class="kpi"><span>From memory</span><b>94%</b><i>212 MB used</i></div></div>
      <div class="muted">Slowest recent commands</div><div class="mono" style="display:flex;justify-content:space-between"><span>HGETALL bull:…</span><span class="o">38.2 ms · 14:30:02</span></div><div class="mono" style="display:flex;justify-content:space-between"><span>KEYS sess:…</span><span class="r">21.5 ms · 14:12:47</span></div></div></div>`)

const pVps = shell(6, 'The VPS itself · alerts', `${head}${sample}
  <div class="panel"><h3>The VPS itself</h3><p class="s">The whole machine, not just our app. If these are bad, the code can look slow when it is not.</p>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:9px;margin-bottom:6px">
      <div class="kpi warn"><span>Machine CPU</span><b>91%</b><i>2 core(s), load 2.4</i></div><div class="kpi bad"><span>Stolen by host</span><b>14%</b><i>CPU taken by other guests</i></div>
      <div class="kpi"><span>Memory used</span><b>72%</b><i>of the machine</i></div><div class="kpi"><span>Disk used</span><b>58%</b><i>where the app runs</i></div><div class="kpi"><span>Up for</span><b>312 h</b><i>since the machine started</i></div></div>
    <svg class="ch2" viewBox="0 0 700 100" preserveAspectRatio="none">${grid(100)}
      <polyline fill="none" stroke="#4f46e5" stroke-width="2" points="0,50 100,44 200,30 300,22 400,28 500,18 600,24 700,20"/>
      <polyline fill="none" stroke="#dc2626" stroke-width="2" points="0,92 100,90 200,80 300,70 400,76 500,66 600,72 700,68"/>
      <polyline fill="none" stroke="#d97706" stroke-width="2" points="0,48 100,48 200,47 300,46 400,46 500,45 600,45 700,44"/></svg>
    <div class="lg"><span><s style="background:#4f46e5"></s>Machine CPU %</span><span><s style="background:#dc2626"></s>Stolen %</span><span><s style="background:#d97706"></s>Memory %</span></div></div>
  <div class="panel"><h3>When the screen raises an alert</h3><p class="s">Checked on every refresh; the red banner at the top counts the urgent ones. It does not send emails or messages (see limits).</p>
    <table class="spec"><tr><th>Level</th><th>Condition</th><th>What it tells you</th></tr>
    <tr><td><span class="pill bad">Urgent</span></td><td>3+ stalls of 200 ms in 15 min · server pause 100 ms+ · CPU stolen 10%+ · database 80%+ of its connections</td><td>The server or the machine is the bottleneck, now.</td></tr>
    <tr><td><span class="pill warn">Fix</span></td><td>Machine CPU or memory or disk 90%+ · lock waits · 3+ idle transactions · Redis PING 20 ms+ · slow, frequent GET · query 200 ms+ average</td><td>A specific thing to cache, index or move.</td></tr>
    <tr><td><span class="pill info">Note</span></td><td>A job that runs 60 s+ several times</td><td>Candidate for a sandboxed processor.</td></tr></table></div>`)

fs.writeFileSync(path.join(dir, 'system-performance-tab-design.html'), `${base}\n${extra}\n</style>\n</head>\n<body>\n${p1}\n${pStalls}\n${p2}\n${p3}\n${pConn}\n${pVps}\n${p4}\n</body></html>\n`)
