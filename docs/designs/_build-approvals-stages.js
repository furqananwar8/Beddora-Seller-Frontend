// Builds approvals-stages-preview.html (then printed to PDF with Chrome) on the shared design shell.
const fs = require('fs'), path = require('path')
const dir = __dirname
const base = fs.readFileSync(path.join(dir, 'fbm-dashboard-design.html'), 'utf8').split('\n').slice(0, 90).join('\n').replace('FBM Dashboard design (Shipping > Orders)', 'Approvals: stages and Applies to')
const css = `
  .stage{background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:4px}
  .sh{display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .num{width:20px;height:20px;border-radius:50%;background:#2563eb;color:#fff;font-weight:700;font-size:11px;display:inline-flex;align-items:center;justify-content:center}
  .rrow{border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px;background:var(--soft)}
  .rrow.chg{border-color:#2563eb;box-shadow:0 0 0 1px #2563eb inset}
  .ap{display:flex;align-items:center;gap:6px;font-size:10.5px;flex-wrap:wrap}
  .tg{border:1px solid #cbd5e1;border-radius:999px;padding:2px 11px;background:#fff;color:#475569;font-size:10.5px}
  .tg.on{background:#1e293b;border-color:#1e293b;color:#fff;font-weight:700}
  .tg.dim{opacity:.4}
  .who{display:flex;gap:6px;align-items:center;margin-top:7px;flex-wrap:wrap}
  .pp{border:1px solid #bfdbfe;background:#eff6ff;border-radius:999px;padding:2px 10px;font-size:10.5px}
  .add{border:1px solid var(--border);background:#fff;border-radius:6px;padding:3px 9px;color:var(--muted);font-size:10.5px}
  .or{display:flex;align-items:center;gap:8px;color:#b45309;font-size:9.5px;font-weight:800;margin:2px 0 6px 4px}
  .or:before,.or:after{content:"";flex:1;border-top:1px dashed #fcd34d}
  .arrow{font-size:10px;color:var(--faint);margin:3px 0 3px 8px}
  .callout{position:absolute;background:#fffbeb;border:1px solid #fcd34d;color:#78350f;font-size:9.5px;padding:3px 8px;border-radius:6px}
  table.m td,table.m th{font-size:10.5px;padding:6px 8px;text-align:left}
</style>`
const row = (applies, people, chg) => `<div class="rrow${chg ? ' chg' : ''}"><div class="ap"><span class="muted">Applies to</span>${applies}<span class="muted" style="margin-left:auto">Move on when</span><span class="tg">Any one approves ▾</span></div><div class="who"><span class="add">+ Add person or department head</span>${people.map(p => `<span class="pp">${p}</span>`).join('')}</div></div>`
const t = (l, on, dim) => `<span class="tg${on ? ' on' : ''}${dim ? ' dim' : ''}">${on ? '✓ ' : ''}${l}</span>`
const ALL = on => t('All payments', on)
const sel = (all, ship, oth) => `${ALL(all)}<span class="muted">|</span>${t('Shipment', ship, all)}${t('Other payments', oth, all)}`

const p1 = `<section class="page"><div class="doc"><span>Settings › Approvals · Payment request · Submit</span><span>Draft for review · schematic</span></div>
<div class="note">A <b>stage</b> is one step of the chain. A stage holds one or more <b>rules</b>. A request takes the rule in that stage that matches its type (Shipment or Other payments), or the All payments rule. Stages run one after another; rules inside a stage never follow each other.</div>
<div class="cols" style="grid-template-columns:1.35fr .8fr;gap:14px">
<div>
 <div class="stage"><div class="sh"><span class="num">1</span><b>Stage 1</b><span class="pill info">All payments</span></div>
  ${row(sel(true, false, false), ['Radhika ×'], true)}
  <div class="muted" style="font-size:10px">Runs for every payment request, whatever its type.</div></div>
 <div class="arrow">↓ when approved</div>
 <div class="stage"><div class="sh"><span class="num">2</span><b>Stage 2</b><span class="pill warn">Shipment or Other payments</span></div>
  ${row(sel(false, true, false), ['Khanjan Thaker ×'], true)}
  <div class="or">OR · the request's type picks one</div>
  ${row(sel(false, false, true), ['Ali Irtiza ×'], true)}
  <span class="add">+ Add rule to this stage</span></div>
 <div class="arrow">↓ when approved</div>
 <div class="stage"><div class="sh"><span class="num">3</span><b>Stage 3</b><span class="pill info">All payments</span></div>
  ${row(sel(true, false, false), ['Salman Rehan ×'])}</div>
 <div style="margin-top:8px"><span class="add">+ Add stage</span></div>
</div>
<div>
 <div class="panel" style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px">
  <h3 style="margin:0 0 6px;font-size:12px">What changed on the toggles</h3>
  <ul class="t"><li><b>All payments</b> is new, first in the row. When on, Shipment and Other payments go grey: the rule covers every request.</li>
  <li>Picking Shipment or Other payments switches All payments off, and the other way round.</li>
  <li>Shipment and Other payments can both be on in one rule only when the same people approve both. To use different people, add a second rule in the same stage (Stage 2 above).</li>
  <li>The sub-kind pills (Invoice, PO, Sample) stay for narrowing Other payments.</li></ul></div>
 <div class="panel" style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-top:8px">
  <h3 style="margin:0 0 6px;font-size:12px">Today (wrong)</h3>
  <ul class="t"><li>No All payments option, so Radhika's rule has to be ticked for each type.</li>
  <li>Shipment and Other payments rules are separate steps, so a shipment request waits on both in order.</li></ul></div>
</div></div></section>`

const route = (k, r, why) => `<tr><td><b>${k}</b></td><td>${r}</td><td class="muted">${why}</td></tr>`
const p2 = `<section class="page"><div class="doc"><span>Settings › Approvals · how the rules run</span><span>Same rule as page 1</span></div>
<h2>Route each request takes</h2>
<table class="m" style="background:#fff;border:1px solid var(--border);border-radius:8px"><tr><th>Request</th><th>Path</th><th>Why</th></tr>
${route('Shipment', 'Radhika → Khanjan Thaker → Salman Rehan', 'Stage 1 and 3 are All payments; stage 2 picks the Shipment rule')}
${route('Other payment (Invoice, PO, Sample)', 'Radhika → Ali Irtiza → Salman Rehan', 'Stage 2 picks the Other payments rule')}
${route('Other payment, rule narrowed to PO only', 'a Sample request skips that rule, so stage 2 has no match and is skipped', 'No matching rule in a stage = stage skipped')}</table>
<div class="cols" style="margin-top:12px">
<div class="panel" style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px"><h3 style="margin:0 0 6px;font-size:12px">Stored shape</h3>
<ul class="t"><li>A rule's <span class="mono">appliesTo</span> empty = All payments (the server's <span class="mono">stepsFor</span> already treats it so).</li>
<li>Rules in one stage share a new <span class="mono">stage</span> number; each keeps its own people and completion.</li>
<li>Approval progress moves when every stage has an approved rule for that request's type.</li></ul></div>
<div class="panel" style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px"><h3 style="margin:0 0 6px;font-size:12px">Save checks</h3>
<ul class="t"><li>Every type must be covered or deliberately skipped in each stage; the live route preview shows both paths.</li>
<li>Two rules in one stage cannot overlap on a type (All payments cannot sit beside another rule in the same stage).</li>
<li>Every rule needs at least one person.</li></ul></div></div>
<div class="verdict mid" style="background:#fffbeb;border:1px solid #fcd34d;color:#78350f;border-radius:8px;padding:8px 12px;margin-top:10px"><b>Needs your OK:</b> this adds a stage number to saved rules (small backend change). Shall I proceed once you approve the look?</div>
</section>`

const menu = `<div style="border:1px solid var(--border);border-radius:8px;background:#fff;width:300px;box-shadow:0 4px 14px rgba(0,0,0,.12)">
 <div style="padding:8px 12px;border-bottom:1px solid var(--border)"><b>All payments</b><div class="muted" style="font-size:10px">One rule for every request</div></div>
 <div style="padding:8px 12px;background:#eff6ff"><b>Shipment or Other payments</b><div class="muted" style="font-size:10px">Two rules in one stage, different people for each</div></div></div>`
const p3 = `<section class="page"><div class="doc"><span>Settings › Approvals · adding and moving stages</span><span>Draft for review · schematic</span></div>
<div class="note">The bottom button becomes <b>+ Add stage</b> with a choice. The new stage lands at the bottom and can be dragged anywhere: first, middle or last. The drag handle moves the whole stage, with all its rules.</div>
<div class="cols" style="grid-template-columns:1fr 1.5fr;gap:14px;zoom:.78"><div>
 <h3 style="font-size:12px;margin:0 0 6px">1. + Add stage ▾</h3>${menu}
 <h3 style="font-size:12px;margin:14px 0 6px">2. Inside a stage</h3>
 <ul class="t"><li><b>+ Add rule to this stage</b> shows only when the stage has no All payments rule and a type is still uncovered. It adds that missing type, so Shipment + Other payments is two clicks at most.</li>
 <li>Removing one of the two rules leaves a normal single-rule stage. Removing the last rule removes the stage.</li>
 <li>The stage badge follows the content: All payments, Shipment only, Other payments, Shipment or Other payments.</li></ul></div>
<div>
 <div class="stage"><div class="sh"><span style="color:var(--faint)">⋮⋮</span><span class="num">1</span><b>Stage 1</b><span class="pill warn">Shipment or Other payments</span></div>
  ${row(sel(false, true, false), ['Khanjan Thaker ×'])}<div class="or">OR · the request's type picks one</div>${row(sel(false, false, true), ['Ali Irtiza ×'])}</div>
 <div class="arrow">↓ when approved</div>
 <div class="stage"><div class="sh"><span style="color:var(--faint)">⋮⋮</span><span class="num">2</span><b>Stage 2</b><span class="pill info">All payments</span></div>${row(sel(true, false, false), ['Radhika ×'])}</div>
 <div class="arrow">↓ when approved</div>
 <div class="stage"><div class="sh"><span style="color:var(--faint)">⋮⋮</span><span class="num">3</span><b>Stage 3</b><span class="pill warn">Shipment or Other payments</span></div>
  ${row(sel(false, true, false), ['Salman Rehan ×'])}<div class="or">OR · the request's type picks one</div>${row(sel(false, false, true), ['Radhika ×'])}</div>
 <div style="margin-top:8px"><span class="add">+ Add stage ▾</span></div>
 <div class="muted" style="font-size:10px;margin-top:6px">Same rule moved: the split stage can be first, middle or last, and any number of them can coexist.</div>
</div></div></section>`
fs.writeFileSync(path.join(dir, 'approvals-stages-preview.html'), `${base}\n${css}\n</head>\n<body>\n${p1}\n${p2}\n${p3}\n</body></html>\n`)
