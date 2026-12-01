// Builds stock-dispatch-design.html, reusing the stylesheet of fee-alerts-design.html so mockups match the live system.
const fs = require('fs'), path = require('path')
const dir = __dirname
const css = fs.readFileSync(path.join(dir, 'fee-alerts-design.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0]
const chev = '<svg class="chev" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>'
const ctl = (l, v, o = {}) => `<div class="fld ${o.w ? 'w' : ''}"><label>${l}</label><div class="ctl ${o.ph ? 'ph' : ''} ${o.chg ? 'chg' : ''}">${v}${o.noChev ? '' : chev}</div></div>`
const filters = items => `<div class="card" style="margin-bottom:10px"><h3 style="margin-bottom:4px">Filters <small>Pick filters, then filter</small></h3><div class="fgrid">${items}
  <div class="fact" style="margin:0;grid-column:1/-1;justify-content:flex-end"><span class="btn dis">Reset</span><span class="btn p dis">Filter</span></div></div></div>`
const search = ph => `<div class="ctl ph" style="margin-bottom:10px;justify-content:flex-start">⌕&nbsp; ${ph}</div>`
const shell = (docL, docR, note, nav, body) => `<section class="page"><div class="doc"><span>${docL}</span><span>${docR}</span></div><p class="note">${note}</p>
<div class="app"><aside class="side"><div class="brand">beddora</div><div class="nav">Dashboard</div><div class="nav">Procurement</div>
<div class="nav ${nav === 's' ? 'on' : ''}">Shipping ▾</div>${nav === 's' ? '<div class="sub">Orders</div><div class="sub on">Stock Dispatch</div>' : ''}
<div class="nav ${nav === 'f' ? 'on' : ''}">Finance ▾</div>${nav === 'f' ? '<div class="sub">Partner profile</div><div class="sub on">Customers</div>' : ''}
<div class="nav">Inventory</div><div class="nav">Settings</div></aside>
<div class="main"><div class="top"><span>User</span><div class="avatar"></div></div><div class="content rel">${body}</div></div></div></section>`
const pg = n => `<div class="pg"><span>Showing 1–${n}</span><span>Rows <b>10</b> &nbsp; <b>‹</b><b class="on">1</b><b>2</b><b>›</b></span></div>`
const inp = (l, v, o = {}) => ctl(l, v, { noChev: !o.chev, ph: o.ph, w: o.w })

/* 1. Customers */
const custRows = [['Northwind Traders', 'Ava Lin', 'ava@northwind.com', 'Toronto', 'Canada', 'CAD', 'Net 30'], ['Pacific Home Co.', 'Mark Reid', 'mark@pacifichome.com', 'Seattle', 'United States', 'USD', 'Net 15'], ['Maple Retail Group', 'Sara Khan', 'sara@mapleretail.ca', 'Calgary', 'Canada', 'CAD', '—']]
const p1 = shell('Beddora · Finance › Customers', '1 / 5 · Customer list',
  'New <b>Customers</b> tab under Finance. It is a copy of Partner profile (same list, search, create / edit / delete, bank and payment-method sections). New and Edit open on their own screen with one difference: <b>there is no Type field</b>, so every record in it is a customer. Stored in the same table with type = CUSTOMER, so nothing is duplicated and Vendor / Supplier pickers never show customers.', 'f',
  `<div class="head"><h1>All customers (3)</h1><div style="display:flex;gap:6px"><span class="btn p">+ New customer</span></div></div>${search('Search name, contact, email or city...')}
<div class="card"><table><tr><th class="l">Name</th><th class="l">Contact</th><th class="l">Email</th><th>City</th><th>Country</th><th>Currency</th><th>Term</th></tr>
${custRows.map(r => `<tr><td class="l"><b>${r[0]}</b></td><td class="l">${r[1]}</td><td class="l muted">${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td></tr>`).join('')}</table>${pg(3)}</div>`)
const p1b = shell('Beddora · Finance › Customers › New', '2 / 5 · Create customer',
  'Create customer opens on <b>its own screen</b> (/dashboard/finance/customers/new), the same way New partner does. Same sections as the partner form, no Type field. Edit uses the same screen.', 'f',
  `<div class="head"><h1>New customer</h1><div style="display:flex;gap:6px"><span class="btn">Cancel</span><span class="btn p">Save</span></div></div>
<div class="card"><h3>Basic details <small>no Type field</small></h3><div class="fgrid" style="grid-template-columns:1fr 1fr">
${inp('Name *', 'Northwind Traders')}${inp('Contact name', 'Ava Lin')}${inp('Email', 'ava@northwind.com')}${ctl('Currency *', 'CAD')}
${ctl('Country', 'Canada')}${ctl('Province', 'Ontario')}${inp('City', 'Toronto')}${inp('Postal code', 'M5V 2T6')}${inp('Street address', '12 King St W', { w: 1 })}${ctl('Payment term', 'Net 30', { w: 1 })}</div>
<div class="box" style="margin:8px 0 0"><h4>Payment methods</h4><span class="faint">Same section as partner profile (bank / card link, documents).</span></div>
<div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px"><span class="btn">Cancel</span><span class="btn p">Save</span></div></div>`)

/* 2. Dispatch list */
const ST = { P: '<span class="pill warn">PENDING SHIPMENT</span>', I: '<span class="pill info">INTRANSIT</span>', S: '<span class="pill ok">SHIPPED</span>' }
const KEB = '<svg width="16" height="16" viewBox="0 0 20 20" fill="#6b7280"><circle cx="10" cy="4" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="10" cy="16" r="1.5"/></svg>'
const mi = (t, x = '') => `<div style="padding:6px 12px;${x}">${t}</div>`
const MENU = `<div style="position:absolute;right:14px;top:24px;z-index:5;width:170px;text-align:left;background:#fff;border:1px solid var(--border);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.12);padding:3px 0;font-size:10.5px">${mi('View dispatch')}${mi('Edit dispatch')}${mi('Delete dispatch', 'color:var(--bad)')}</div>`
const dRows = [['SD#12', 'Wholesale / B2B Sale', 'Nov 28, 2026', 'Northwind Traders', 'Toronto warehouse', 'PO-88231', 3, '240', 'CAD 5,880.00', 'P'], ['SD#11', 'Intercompany Transfer', 'Nov 24, 2026', 'Beddora US LLC', 'Toronto warehouse', '—', 2, '600', 'USD 9,300.00', 'I'], ['SD#10', 'Wholesale / B2B Sale', 'Nov 15, 2026', 'Pacific Home Co.', 'Vancouver warehouse', 'PO-87710', 5, '1,120', 'USD 17,640.00', 'S']]
const p2 = shell('Beddora · Shipping › Stock Dispatch', '3 / 5 · Listing',
  'New <b>Stock Dispatch</b> screen under Shipping. Listing follows the PO listing: search, staged filter card (Filter / Reset), status legend, row selection, page-size footer. The Action column is the standard <b>three-dot menu</b> (same RowActionsMenu as the PO listing): View dispatch, Edit dispatch, Delete dispatch. Once SHIPPED, Edit and Delete stay in the menu but are disabled with the reason shown underneath.', 's',
  `<div class="head"><h1>Stock dispatch (3)</h1><div style="display:flex;gap:6px"><span class="btn">Export Excel</span><span class="btn p">+ New dispatch</span></div></div>${search('Search dispatch #, customer, PO reference or SKU...')}
${filters(ctl('Status', 'All statuses', { ph: 1 }) + ctl('Dispatch type', 'All types', { ph: 1 }) + ctl('Customer', 'All customers', { ph: 1 }) + ctl('Warehouse', 'All warehouses', { ph: 1 }) + ctl('Currency', 'All', { ph: 1 }) + ctl('Dispatch date', 'Any date', { ph: 1, w: 1 }))}
<div class="card"><table><tr><th class="l">Dispatch ref</th><th class="l">Type</th><th>Dispatch date</th><th class="l">Customer</th><th class="l">Warehouse</th><th>PO ref</th><th>SKUs</th><th>Qty</th><th>Total cost</th><th>Status</th><th>Action</th></tr>
${dRows.map(r => `<tr><td class="l mono"><b>${r[0]}</b></td><td class="l">${r[1]}</td><td>${r[2]}</td><td class="l">${r[3]}</td><td class="l">${r[4]}</td><td class="mono">${r[5]}</td><td>${r[6]}</td><td>${r[7]}</td><td><b>${r[8]}</b></td><td>${ST[r[9]]}</td><td style="position:relative">${KEB}${r[9] === 'P' ? MENU : ''}</td></tr>`).join('')}</table>${pg(3)}</div>
<div style="margin-top:10px;display:flex;align-items:center;flex-wrap:wrap;gap:6px 16px;font-size:10px;color:var(--muted)"><span><b>Status</b></span><span>${ST.P}&nbsp; default on create</span><span>${ST.I}</span><span>${ST.S}&nbsp; locked, no edit</span></div>
<div style="margin-top:6px;font-size:10px;color:var(--muted)">On a SHIPPED row the menu shows View dispatch; Edit dispatch and Delete dispatch are disabled with the reason "Shipped dispatches cannot be edited".</div></div>`)

/* 3. Create */
const prodRows = [['BD-SHEET-Q-WHT', 'Bamboo Sheet Set Queen White', '100', '$12.50', '$1,250.00'], ['BD-PILLOW-STD', 'Memory Pillow Standard', '80', '$9.00', '$720.00'], ['BD-DUVET-K-GRY', 'Duvet King Grey', '60', '$31.50', '$1,890.00']]
const p3 = shell('Beddora · Shipping › Stock Dispatch › New', '4 / 5 · Create dispatch order',
  'Create screen uses the same card / field layout as the PO form. <b>Dispatch reference is system generated</b> (SD#12 style, like PO#12) and shown read-only. Customer address is pulled from the chosen customer, the destination is editable.', 's',
  `<div class="head"><h1>Create dispatch order <span class="pill neu" style="vertical-align:3px">SD#13</span></h1><div style="display:flex;gap:6px"><span class="btn">Cancel</span><span class="btn p">Create dispatch</span></div></div>
<div class="cols" style="align-items:start"><div class="card"><h3>Dispatch details</h3><div class="fgrid" style="grid-template-columns:1fr 1fr">
${ctl('Dispatch type *', 'Wholesale / B2B Sale')}${ctl('Dispatch date *', 'Dec 02, 2026')}${ctl('Warehouse *', 'Toronto warehouse', { w: 1 })}
<div class="fld w"><label>Warehouse address</label><div class="ctl" style="background:var(--neu-bg);color:var(--faint)">55 Industrial Rd, Mississauga, ON L5T 1A1</div></div>
${ctl('Customer *', 'Northwind Traders', { w: 1 })}${ctl('Currency *', 'CAD')}${inp('PO reference', 'PO-88231')}</div></div>
<div class="card"><h3>Destination <small>prefilled from customer, editable</small></h3><div class="fgrid" style="grid-template-columns:1fr 1fr">
${inp('Street address', '12 King St W', { w: 1 })}${ctl('Country', 'Canada')}${ctl('State / Province', 'Ontario')}${inp('City', 'Toronto')}${inp('Postal code', 'M5V 2T6')}</div></div></div>
<div class="card" style="margin-top:10px"><h3>Products <small>multi select, then enter quantity and cost</small></h3>
<div class="ctl ph" style="margin-bottom:8px">Select products... ${chev}</div>
<table><tr><th class="l">SKU</th><th class="l">Product name</th><th>Dispatch qty</th><th>Unit cost</th><th>Total cost</th><th></th></tr>
${prodRows.map(r => `<tr><td class="l mono">${r[0]}</td><td class="l">${r[1]}</td><td><span class="sel" style="width:64px;min-width:64px">${r[2]}</span></td><td><span class="sel" style="width:64px;min-width:64px">${r[3]}</span></td><td><b>${r[4]}</b></td><td class="faint">✕</td></tr>`).join('')}
<tr><td colspan="4" class="l"><b>Total</b> · 240 units</td><td><b>$3,860.00</b></td><td></td></tr></table></div>`)

/* 4. Rules */
const p4 = `<section class="page"><div class="doc"><span>Beddora · Stock Dispatch</span><span>5 / 5 · Rules and build plan</span></div><p class="note">What gets built, where it reuses existing code, and the open points.</p>
<div class="flow"><div><b>PENDING SHIPMENT</b>Default on create. Fully editable.</div><i>→</i><div><b>INTRANSIT</b>Still editable.</div><i>→</i><div><b>SHIPPED</b>Locked. API rejects edits, UI hides Edit.</div></div>
<div class="cols"><div class="box"><h4>Fields and validation</h4><ul><li><b>Dispatch type</b>: Intercompany Transfer, Wholesale / B2B Sale.</li><li><b>Dispatch date, warehouse, customer, currency</b> required. Warehouse address shown read-only.</li><li><b>Destination</b>: country, state, city, postal code, address; prefilled from the customer.</li><li><b>PO reference</b>: free text, optional.</li><li><b>Qty</b> whole number &gt; 0 (negatives blocked in UI and API). <b>Unit cost</b> ≥ 0. <b>Total</b> = qty × unit cost, line and grand total.</li><li>At least one product line, no duplicate SKU.</li></ul></div>
<div class="box"><h4>Reuse, no duplication</h4><ul><li><b>Customers</b>: partner table, API and screens reused. Customer = partner with type CUSTOMER; the form hides Type, lists filter by it.</li><li><b>Reference</b>: same sequence generator as PO#.</li><li><b>Filters, list, form, status pill</b>: existing FilterBar, staged filters, pagination, FormField, RHF + zod, useApiFeedback.</li><li><b>Product picker</b>: PO product multi select.</li><li>Menu entries and permissions added next to the existing shipping and finance ones.</li></ul></div></div>
<div class="cols"><div class="box"><h4>Needs a decision</h4><ul><li><b>Stock movement</b>: this design records the dispatch only. Deducting warehouse stock (on create or on SHIPPED) is not included unless you want it.</li><li><b>Intercompany transfer</b>: customer is picked from the same Customers list.</li><li>Can a PENDING record be deleted? Assumed: yes, until SHIPPED.</li></ul></div>
<div class="box"><h4>Left out on purpose</h4><ul><li>Documents (invoice, packing slip, BOL) for dispatches.</li><li>Partial shipments and status history.</li><li>Receiving at the destination.</li></ul></div></div></section>`

fs.writeFileSync(path.join(dir, 'stock-dispatch-design.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stock Dispatch and Customers design</title>${css}</head><body>${p1}${p1b}${p2}${p3}${p4}</body></html>`)
