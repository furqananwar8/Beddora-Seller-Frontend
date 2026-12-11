// Builds scan-photo-check-design.html on the same shell as the other design PDFs.
const fs = require('fs'), path = require('path')
const dir = __dirname
const src = fs.readFileSync(path.join(dir, 'scan-flags-design.html'), 'utf8')
const base = src.slice(0, src.indexOf('</style>')).replace('Scan issue flags design', 'Scan photo check design')
const extra = `
  .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}
  .panel{background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px}
  .panel h3{margin:0 0 6px;font-size:12px}
  ul.t{margin:0;padding-left:15px}ul.t li{margin:2px 0}
  .pfl{display:flex;align-items:stretch;gap:6px;margin:8px 0}
  .pbx{flex:1;background:#fff;border:1px solid var(--border);border-radius:8px;padding:8px 9px;font-size:10.5px}
  .pbx b{display:block;margin-bottom:3px;font-size:11px}.pbx.new{border:1.5px solid #1d4ed8;background:#eff6ff}
  .fa{flex:none;width:16px;align-self:center;text-align:center;color:#94a3b8;font-size:16px}
  .pill{display:inline-block;font-size:9px;font-weight:700;padding:1px 7px;border-radius:999px}
  .ok{background:var(--ok-bg);color:var(--ok)}.wr{background:var(--warn-bg);color:var(--warn)}.bd{background:var(--bad-bg);color:var(--bad)}.nw{background:var(--info-bg);color:var(--info)}
  table.g{width:100%;border-collapse:collapse;font-size:10.5px}
  table.g th{text-align:left;color:var(--muted);font-weight:600;padding:5px 7px;border-bottom:1px solid var(--border);background:#f8fafc}
  table.g td{text-align:left;padding:5px 7px;border-bottom:1px solid var(--border)}
  .dim{background:rgba(17,24,39,.35);border-radius:10px;padding:18px 0;display:flex;justify-content:center}
  .dlg{width:640px;background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
  .dlg h3{margin:0 0 6px;font-size:14px}
  .img{width:92px;height:92px;border-radius:8px;border:1px dashed #94a3b8;background:#f1f5f9;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:10px;text-align:center}
  .meter{height:8px;border-radius:99px;background:#e5e7eb;overflow:hidden}.meter i{display:block;height:100%}
  .cap{font-size:10px;color:var(--muted)}
`
const head = (n, t) => `<div class="doc"><span>Beddora · Barcode › Scan photo check</span><span>${n + 1} / 8 · ${t}</span></div>`
const shell = (n, t, body, z = 1) => `<section class="page">${head(n, t)}<div class="app"><aside class="side"><div class="brand">beddora</div><div class="nav on">Barcode ▾</div><div class="sub">Scan Sessions</div><div class="sub">Scanned Codes</div><div class="sub">Scan Flags</div><div class="nav">Procurement ▾</div><div class="sub">Products</div></aside><div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content"><div style="zoom:${z}">${body}</div></div></div></div></section>`
const page = (n, t, body) => `<section class="page">${head(n, t)}<div style="height:calc(100% - 22px);overflow:hidden;">${body}</div></section>`

const p1 = page(1, 'What the system does today', `
  <div style="zoom:1.3">
  <h1 style="margin:2px 0 4px">Photo check on scan: what we found in the system</h1>
  <p class="note">Plan: when a UPC is scanned, take a photo of the unit and compare it with the product's image to confirm it is the right item. Findings below are from reading both repos.</p>
  <div class="three">
   <div class="panel"><h3>How scanning works now</h3><ul class="t">
    <li>Scanners are <b>handhelds / keyboard wedge / Web Serial</b> (<code>features/barcode/scanner</code>). The scan is a <b>UPC string only</b>. No camera code exists anywhere in the web app.</li>
    <li>The scan is queued (<code>scan-queue.ts</code>) and matched in batches by <code>scanSessionService.flush()</code>: UPC or ASIN to PO product to stock item (<code>product-catalog.ts</code>).</li>
    <li>Scans are stored in <code>ScanSessionScan</code> (upc, item, onRecord). Nothing about the physical unit is kept.</li>
    <li>Each source (container, FBA/WFS, FBM order) plugs into the engine as a <code>ScanSource</code> strategy.</li></ul></div>
   <div class="panel"><h3>Images we already have</h3><ul class="t">
    <li><b>PO products</b> (<code>PoProduct</code>): <code>photoKey</code>, <code>photoName</code>, <code>photoMime</code>, JPG/PNG, stored through <code>fileStorage</code> (<code>productPhotoService</code>).</li>
    <li><b>Marketplace products</b> (<code>Product.imageUrl</code>): Amazon image, filled by the image enrichment job.</li>
    <li><b>Scan flags</b> already take photo attachments (<code>ScanFlagAttachment</code>, upload progress, compression worker).</li></ul></div>
   <div class="panel"><h3>Things we can reuse</h3><ul class="t">
    <li><code>ingestUpload</code> / <code>fileStorage</code>: storing and serving photos.</li>
    <li><b>BullMQ</b> queues (<code>config/queue.ts</code>): background jobs.</li>
    <li>Scan flags + notifications + reminders: the review inbox for mismatches.</li>
    <li><b>BullMQ workers</b>: where the image work will run, inside our own code (no external AI service).</li>
    <li>Page permissions: <code>barcode.scan-items</code>, <code>barcode.scan-flags</code>.</li></ul></div>
  </div>
  <div class="two" style="margin-top:10px">
   <div class="panel"><h3>What is missing</h3><ul class="t"><li>A way to take a photo at the scan station (the TC57 has a camera; the app does not use it yet).</li><li>Any image comparison (no embeddings, OCR or vision call in either repo).</li><li>A place to store the result per scan or per product.</li></ul></div>
   <div class="panel"><h3>The one design decision that matters</h3><p style="margin:0">Scanners scan <b>fast and in bulk</b>; a photo for every unit would stall the line. So the photo check works <b>per SKU, not per unit</b>: the worker takes <b>one photo for each SKU</b> on the record and submits each one separately. The API checks every photo on its own and returns <b>how closely it matches that SKU's catalog image, as a percentage</b>. Scanning itself is unchanged.</p></div>
  </div>`)

const p2 = page(2, 'How it fits', `<div style="zoom:1.14">
  <h1 style="margin:2px 0 2px;font-size:16px">Flow: the scan never waits for the photo</h1>
  <p class="note" style="margin-bottom:4px">Blue boxes are new. The existing scan path is not changed; the check runs beside it and reports back.</p>
  <div class="pfl">
   <div class="pbx"><b>1. Scan UPC</b>Handheld sends the code. Same as today.</div><div class="fa">→</div>
   <div class="pbx"><b>2. Queue + match</b><code>addScan</code> → <code>flush()</code> → item found, line counted.</div><div class="fa">→</div>
   <div class="pbx new"><b>3. One photo per SKU</b>Each SKU line has an Upload button. The worker captures one unit with the TC57 camera and uploads it; each SKU is submitted and checked separately.</div><div class="fa">→</div>
   <div class="pbx new"><b>4. Photo uploaded</b><code>POST /scan-sessions/:id/photo-checks</code> stores the file; a job is queued.</div><div class="fa">→</div>
   <div class="pbx new"><b>5. Compare (job)</b>Embedding similarity vs reference photos, OCR text vs brand / model / size.</div>
  </div>
  <div class="panel" style="margin:0 0 8px;padding:7px 10px"><h3 style="margin:0 0 4px">Live status to the screen (SSE, on the session's existing live channel)</h3>
   <div class="pfl" style="margin:0"><div class="pbx"><b>uploaded</b>File stored, <code>checkId</code> returned</div><div class="fa">→</div><div class="pbx"><b>reading</b>OCR / text read</div><div class="fa">→</div><div class="pbx"><b>comparing</b>Look score vs references</div><div class="fa">→</div><div class="pbx"><b>verdict</b><span class="pill ok">Photo OK</span> <span class="pill wr">Review</span> <span class="pill bd">Mismatch</span></div></div>
   <div class="cap" style="margin-top:3px">The job runs in the queue, not in the open request; a dropped connection loses nothing. After a reload the screen calls <code>GET /photo-checks/:checkId</code> to catch up.</div></div>
  <div class="pfl">
   <div class="pbx new" style="border-color:#16a34a;background:#f0fdf4"><b>Pass</b>Score high. Chip shows <span class="pill ok">Photo OK</span>. Photo is kept as a new reference.</div><div class="fa"></div>
   <div class="pbx new" style="border-color:#d97706;background:#fffbeb"><b>Review</b>Middle score. The two photos and both scores are shown side by side and the worker confirms or flags. A hosted vision model can be added later as one more matcher if needed.</div><div class="fa"></div>
   <div class="pbx new" style="border-color:#dc2626;background:#fef2f2"><b>Mismatch</b>Low score. A scan flag of the new type <code>IMAGE_MISMATCH</code> is raised with the photo attached. Counts are not blocked; the flag goes to the existing Scan Flags inbox.</div>
  </div>
  <div class="two" style="font-size:10px;line-height:1.3">
   <div class="panel"><h3>Where the code goes (follows the repo's existing layout)</h3><ul class="t">
    <li><code>bbeddora/src/modules/barcode/photo-check/</code> : routes, service, validation, <code>photo-check.worker.ts</code>.</li>
    <li><code>ImageMatcher</code> interface with one implementation per signal (<code>EmbeddingMatcher</code>, <code>OcrMatcher</code>; a hosted model would be one more). A <code>PhotoCheckPolicy</code> combines the scores. New signal = new class, no change to the service (open / closed).</li>
    <li>The matchers run <b>in our own BullMQ worker process</b> (not the web API process), using npm packages: <code>tesseract.js</code> to read text, <code>@xenova/transformers</code> (CLIP, runs on CPU in Node) for the look score. <b>No AI agent and no external AI service.</b> The models are downloaded once and cached on the server.</li>
    <li>Raising the flag goes through the existing <code>scanFlagService.create</code>; no second flag system.</li></ul></div>
   <div class="panel"><h3>Web app</h3><ul class="t">
    <li><code>features/barcode/photo-check/</code>: <code>PhotoCaptureDialog</code>, <code>PhotoCheckChip</code>, <code>usePhotoCheck</code>.</li>
    <li><code>services/api/photoCheck.api.ts</code> (RTK Query, like <code>barcode.api.ts</code>); toasts through <code>useApiFeedback</code>.</li>
    <li><b>Capture on the TC57:</b> the worker takes the photo with the scanner's own camera and taps <b>Upload</b> on the SKU line. The button is a file input (<code>accept="image/*" capture="environment"</code>) that opens the TC57 camera from Chrome; no new package and no DataWedge change.</li>
    <li>Settings stay in one place: match thresholds and on / off per scenario (a small <code>photoCheckConfig.ts</code>, like <code>scannerConfig.ts</code>).</li></ul></div>
  </div></div>`)

const modal = shell(3, 'Scan session modal', `
  <div class="head"><h1>Scan session · Container HLBU3166448 · Receiving</h1><span class="btn">Pause</span></div>
  <div class="two" style="grid-template-columns:2fr 1fr">
   <div class="card"><h3>Expected lines <small>one photo per SKU, each submitted separately</small></h3>
    <table class="g"><tr><th>SKU</th><th>UPC</th><th>Expected</th><th>Scanned</th><th>Photo</th></tr>
     <tr><td>BD-PIL-QN-WH</td><td>8901234500011</td><td>240</td><td>240</td><td><span class="pill ok">Photo OK · 97%</span></td></tr>
     <tr><td>BD-PIL-QN-GR</td><td>8901234500028</td><td>120</td><td>64</td><td><span class="pill wr">Review · 74%</span></td></tr>
     <tr><td>BD-SHT-KG-NV</td><td>8901234500035</td><td>96</td><td>1</td><td><span class="pill nw">Photo needed</span></td></tr>
     <tr><td>BD-DUV-QN-WH</td><td>8901234500042</td><td>60</td><td>0</td><td style="color:#94a3b8">Not scanned yet</td></tr></table>
   </div>
   <div class="card"><h3>Selected SKU</h3><div style="font-size:11px">BD-SHT-KG-NV · 8901234500035</div>
     <div class="img" style="margin:8px 0">Catalog photo</div>
     <div class="btn p" style="width:100%;justify-content:center">📷 Capture on TC57, then Upload</div>
     <p class="cap" style="margin:6px 0 0">One photo per SKU. Scanning continues while this is open; each SKU is submitted separately and returns its own match %.</p></div>
  </div>
  <div class="dim" style="margin-top:10px"><div class="dlg" style="width:560px;padding:10px 14px"><h3>Verify BD-SHT-KG-NV</h3>
   <div style="display:flex;gap:12px"><div><div class="img">Catalog photo</div><div class="cap">Catalog</div></div><div><div class="img" style="background:#e0f2fe">Camera</div><div class="cap">Your photo</div></div>
   <div style="flex:1;font-size:10.5px"><b>Result</b><div class="meter" style="margin:5px 0"><i style="width:74%;background:#d97706"></i></div>Look: 74% · Text: brand ✓ model ✓ <b style="color:#b45309">size ✗ (read "Queen", expected "King")</b>
   <div style="margin-top:6px" class="pill wr">Review</div></div></div>
   <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px"><span class="btn">Skip</span><span class="btn">Same product</span><span class="btn p">Flag wrong product</span></div></div></div>`, 1.22)

const flags = shell(4, 'Scan Flags + product screen', `
  <div class="head"><h1>Scan Flags</h1></div>
  <div class="tabs"><span class="tab on">Open (3)</span><span class="tab">Resolved</span></div>
  <table class="g"><tr><th>Type</th><th>Record</th><th>SKU</th><th>Note</th><th>Photo</th><th>By</th></tr>
   <tr><td><span class="pill bd">Image mismatch</span></td><td>HLBU3166448</td><td>BD-PIL-QN-GR</td><td>Photo does not match catalog: pack shows 2-pack, catalog 4-pack. Score 41%.</td><td><div class="img" style="width:34px;height:34px">▣</div></td><td>Worker A</td></tr>
   <tr><td><span class="pill wr">UPC wrong</span></td><td>FBM 112-88</td><td>BD-SHT-KG-NV</td><td>Existing type, unchanged.</td><td>–</td><td>Worker B</td></tr></table>
  
  <div class="card" style="margin-top:12px"><h3>Flag detail · Image mismatch · BD-PIL-QN-GR <small>HLBU3166448 · raised by Worker A, 10:42</small></h3>
   <div style="display:flex;gap:14px"><div><div class="img" style="width:130px;height:130px">Catalog photo<br>(4-pack)</div><div class="cap">Catalog</div></div><div><div class="img" style="width:130px;height:130px;background:#e0f2fe">Scanned photo<br>(2-pack)</div><div class="cap">Scanned</div></div>
   <div style="flex:1;font-size:10.5px"><b>Look 41%</b> <div class="meter" style="margin:4px 0 8px;width:60%"><i style="width:41%;background:#dc2626"></i></div><b>Text read from pack:</b> "Queen Pillow, 2 Pack"<br><b>Expected:</b> "Queen Pillow, 4 Pack"<br><span class="pill bd" style="margin-top:6px">Pack count differs</span>
   <div style="display:flex;gap:8px;margin-top:10px"><span class="btn">Comment</span><span class="btn p">Resolve</span></div></div></div></div>
  <div class="two" style="margin-top:12px">
   <div class="panel"><h3>Flag detail (reuses <code>FlagDrawer</code>)</h3><ul class="t"><li>Side by side: catalog image, scanned photo, both scores, OCR text found.</li><li>Resolve note and reopen work as for every other flag; reminders and notifications are unchanged.</li><li>Catalog images are read-only here: a flag never changes the product image.</li></ul></div>
   <div class="panel"><h3>Products screen (Procurement › Products)</h3><ul class="t"><li><b>No change.</b> Users cannot change or re-upload a product's catalog image as part of this feature.</li><li>The catalog image is only read, as the reference to compare against.</li></ul></div></div>`, 1.15)

const p5 = page(5, 'Data and API', `<div style="zoom:1.3">
  <h1 style="margin:2px 0 4px">Data model and endpoints</h1>
  <div class="two">
   <div class="panel"><h3>New tables (Prisma, same migration style as the barcode models)</h3>
    <table class="g"><tr><th>Table</th><th>Holds</th></tr>
     <tr><td><code>ProductReferenceImage</code></td><td>poProductId, source (CATALOG / VERIFIED_SCAN; written by the system only), storageKey, embedding (<code>Float[]</code>), model name + version, createdAt</td></tr>
     <tr><td><code>ScanPhotoCheck</code></td><td>sessionId, inventoryItemId, scanId?, storageKey, lookScore, textScore, verdict (PASS / REVIEW / MISMATCH / SKIPPED), decidedById, flagId?, createdAt</td></tr></table>
    <p class="cap" style="margin-top:6px">Existing enum <code>ScanFlagType</code> gets one value, <code>IMAGE_MISMATCH</code>. No existing column changes. Vectors are plain arrays compared in the app (a few thousand SKUs); move to pgvector only if the catalog outgrows that.</p></div>
   <div class="panel"><h3>Endpoints (under <code>/barcode/scan-sessions</code>)</h3>
    <table class="g"><tr><th>Call</th><th>Purpose</th></tr>
     <tr><td><code>GET /:id/photo-checks</code></td><td>Per SKU on the record: latest match % and status</td></tr>
     <tr><td><code>POST /:id/photo-checks</code></td><td>Upload one photo for one SKU (multer, JPG/PNG, 10 MB), queue the job; result carries <b>matchPercent</b></td></tr>
     <tr><td><code>GET /photo-checks/:checkId</code></td><td>Result (also pushed over the session's existing live channel)</td></tr>
     <tr><td><code>POST /photo-checks/:checkId/decision</code></td><td>Same product / skip / flag</td></tr></table>
    <p class="cap" style="margin-top:6px">Permissions: <code>barcode.scan-items</code> write for the worker.</p></div></div>
  <div class="two" style="margin-top:10px">
   <div class="panel"><h3>Scoring</h3><ul class="t"><li><b>Look score</b>: best cosine similarity between the photo and any reference image of the product.</li><li><b>Text score</b>: brand, model, size and pack count read from the photo, compared with the product record.</li><li>Pass needs both high; a text conflict (size, pack count) caps the verdict at Review even if the look score is high, because variants look alike.</li><li>Review is decided by the worker, who sees both photos side by side; the decision is stored with the check.</li></ul></div>
   <div class="panel"><h3>Rules that protect the line</h3><ul class="t"><li>Scan counting never depends on the check; a failed or slow job leaves the chip as "Check pending".</li><li>Model failure or timeout = verdict SKIPPED, logged; never a false mismatch.</li><li>Photos are compressed by the existing compression worker and follow the same storage and retention as flag files.</li><li>The check is switched on per scenario (receiving and returns first).</li></ul></div></div></div>`)

const p6 = page(6, 'Accuracy', `<div style="zoom:1.4">
  <h1 style="margin:2px 0 4px">Expected accuracy (estimates, to be measured)</h1>
  <p class="note">These ranges are typical for this kind of matching, not results from your data. Phase 1 measures the real numbers before anything can raise a flag.</p>
  <table class="g"><tr><th>Situation</th><th>Look only</th><th>Look + text</th><th>Comment</th></tr>
   <tr><td>Clearly different product</td><td>90–97%</td><td>97%+</td><td>Easy case.</td></tr>
   <tr><td>Same line, different color</td><td>85–92%</td><td>90–95%</td><td>Color is visible; works well.</td></tr>
   <tr><td>Same line, different size / pack count</td><td>70–85%</td><td>90–95%</td><td>Needs the printed text; this is why OCR is in.</td></tr>
   <tr><td>Poor photo (glare, blur, polybag)</td><td>–10 to –20 pts</td><td>–10 to –15 pts</td><td>The capture dialog shows a "retake" hint on a blurry photo.</td></tr>
   <tr><td>Studio catalog photo vs warehouse photo</td><td>–5 to –15 pts</td><td>–5 to –10 pts</td><td>Verified scan photos become references, so this improves over time.</td></tr></table>
  <div class="two" style="margin-top:12px">
   <div class="panel"><h3>How we make the number real</h3><ul class="t"><li>Phase 1 runs in <b>shadow mode</b>: photos are scored and stored, no flag, no prompt result shown to the worker.</li><li>A reviewer labels a few hundred checks (same / different). Thresholds are set from that sample.</li><li>Thresholds favor catching wrong items: a false "review" costs seconds, a missed wrong item costs a return.</li></ul></div>
   <div class="panel"><h3>Risks</h3><ul class="t"><li>Catalog photos that are lifestyle shots lower scores: fix with reference images.</li><li>Photo adds time per SKU: one photo per SKU, not per unit, and each is submitted on its own.</li><li>In-house models (CLIP + Tesseract) usually score a few points below hosted vision models, and text on curved or glossy packs is the weakest part: thresholds are set from your own photos in shadow mode.</li><li>Model work uses server CPU and memory: it runs in its own worker with limited concurrency.</li><li>Photos of customers' goods in storage: same retention as flag files.</li></ul></div></div></div>`)

const p7 = page(7, 'Rollout', `<div style="zoom:1.4">
  <h1 style="margin:2px 0 4px">Rollout in four steps</h1>
  <table class="g"><tr><th style="width:60px">Step</th><th>What ships</th><th>What the team sees</th></tr>
   <tr><td>1</td><td>Capture + store + score in <b>shadow mode</b> (container receiving and returns). Tables, endpoints, job, reference images from existing photos.</td><td>An Upload button per SKU; no verdicts yet.</td></tr>
   <tr><td>2</td><td>Measure: review labeled sample, set thresholds, report real accuracy.</td><td>Nothing new; we share the numbers.</td></tr>
   <tr><td>3</td><td>Turn on verdicts and <code>IMAGE_MISMATCH</code> flags for receiving and returns.</td><td>Chips on lines, flags in Scan Flags.</td></tr>
   <tr><td>4</td><td>Later, if wanted: outbound shipment (FBA / WFS) and order (FBM) scanning, through each <code>ScanSource</code>'s settings.</td><td>Same dialog everywhere.</td></tr></table>
  <div class="two" style="margin-top:12px">
   <div class="panel"><h3>Not changing</h3><ul class="t"><li>UPC scanning, queueing, matching, counts, closing and stock movements.</li><li>Existing flag types, reminders and notifications.</li><li>Existing product photo upload.</li></ul></div>
   <div class="panel"><h3>Decided</h3><ul class="t"><li><b>Capture:</b> from the TC57 camera, then an Upload button on each SKU line.</li><li><b>Low match = warning only:</b> it never blocks closing a session. The end-of-session review lists SKUs with a low or missing photo result as a warning.</li><li><b>Catalog images are read-only:</b> no change or re-upload of a catalog image by users.</li><li><b>Scenarios:</b> container receiving and returns, together.</li><li><b>Model work:</b> our own code in a BullMQ worker (tesseract.js + CLIP); no AI agent or external service.</li></ul><h3 style="margin-top:8px">Still open</h3><ul class="t"><li>Does the server have the CPU and memory for the models (about 1 GB for the worker)?</li></ul></div></div></div>`)

const cover = `<section class="page" style="display:flex;flex-direction:column;justify-content:center;background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;border-radius:10px;padding:0 60px">
  <div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#93c5fd">Beddora · Barcode design proposal</div>
  <h1 style="font-size:42px;line-height:1.1;margin:14px 0 10px;font-weight:800">Photo check on scan</h1>
  <div style="font-size:17px;color:#cbd5e1;max-width:720px">Confirm a scanned unit is the right product by comparing a photo of it with the product's catalog image, without slowing the scan line.</div>
  <div style="display:flex;gap:14px;margin-top:34px">
   <div style="flex:1;border:1px solid #334155;border-radius:10px;padding:14px 16px"><b style="color:#93c5fd;font-size:11px;letter-spacing:.08em">WHAT</b><div style="margin-top:6px;font-size:13px;line-height:1.5">One photo per SKU, submitted separately; each is checked in the background and returns a match percentage.</div></div>
   <div style="flex:1;border:1px solid #334155;border-radius:10px;padding:14px 16px"><b style="color:#93c5fd;font-size:11px;letter-spacing:.08em">HOW</b><div style="margin-top:6px;font-size:13px;line-height:1.5">Queued job plus live status on the session channel; mismatches raise a scan flag. UPC scanning is not changed.</div></div>
   <div style="flex:1;border:1px solid #334155;border-radius:10px;padding:14px 16px"><b style="color:#93c5fd;font-size:11px;letter-spacing:.08em">RISK CONTROL</b><div style="margin-top:6px;font-size:13px;line-height:1.5">Shadow mode first: measure real accuracy before any flag is raised.</div></div>
  </div>
  <div style="margin-top:34px;font-size:11px;color:#94a3b8">Contents: 1 Current system · 2 Flow and live status · 3 Scan modal · 4 Flags and products · 5 Data and API · 6 Accuracy · 7 Rollout</div>
  <div style="margin-top:6px;font-size:11px;color:#94a3b8">December 2026</div>
</section>`
const html = base + extra + '</style></head><body>' + [cover, p1, p2, modal, flags, p5, p6, p7].join('\n') + '</body></html>'
fs.writeFileSync(path.join(dir, 'scan-photo-check-design.html'), html)
console.log('ok', html.length)
