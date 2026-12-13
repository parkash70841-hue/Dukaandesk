import "./style.css";

const DB_NAME = "dukaandesk-local";
const STORE = "records";
let db;
let state = { tab: "overview", theme: localStorage.getItem("dd-theme") || "dark" };

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function allRecords() {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
function putRecord(record) {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
}
function money(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n || 0));
}
function uid() { return crypto.randomUUID(); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function recordsOf(type, records) { return records.filter(x => x.type === type); }

async function render() {
  const records = await allRecords();
  const customers = recordsOf("customer", records);
  const invoices = recordsOf("invoice", records);
  const payments = recordsOf("payment", records);
  const totalSales = invoices.reduce((s, x) => s + Number(x.total || 0), 0);
  const paid = payments.reduce((s, x) => s + Number(x.amount || 0), 0);
  const outstanding = Math.max(0, totalSales - paid);
  document.documentElement.dataset.theme = state.theme;

  document.querySelector("#app").innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand"><div class="brand-mark">D</div><div><b>DukaanDesk</b><small>BUSINESS MANAGER</small></div></div>
        <nav>
          ${navItem("overview","▦","Overview")}
          ${navItem("invoices","▤","Invoices")}
          ${navItem("customers","♙","Customers")}
          ${navItem("payments","₹","Payments")}
          ${navItem("settings","⚙","Settings")}
        </nav>
        <div class="side-note"><span class="dot"></span> Offline data stored on this device</div>
      </aside>
      <main class="main">
        <header class="topbar"><div><span class="eyebrow">BUSINESS WORKSPACE</span><h1>${pageTitle()}</h1></div>
          <button class="icon-btn" id="themeBtn" title="Switch theme">${state.theme === "dark" ? "☼" : "☾"}</button>
        </header>
        ${state.tab === "overview" ? overview(customers,invoices,totalSales,outstanding) : ""}
        ${state.tab === "invoices" ? invoicePage(invoices,customers) : ""}
        ${state.tab === "customers" ? customerPage(customers) : ""}
        ${state.tab === "payments" ? paymentPage(payments,customers,invoices) : ""}
        ${state.tab === "settings" ? settingsPage() : ""}
        <footer>DukaanDesk <span>•</span> MVP preview <span>•</span> Built for Indian small businesses</footer>
      </main>
    </div>
    <div id="modal-root"></div>
  `;
  document.querySelectorAll("[data-tab]").forEach(el => el.addEventListener("click", () => { state.tab = el.dataset.tab; render(); }));
  document.querySelector("#themeBtn").onclick = () => { state.theme = state.theme === "dark" ? "light" : "dark"; localStorage.setItem("dd-theme",state.theme); render(); };
  bindPage(records);
}
function navItem(tab, icon, label) { return `<button data-tab="${tab}" class="nav-item ${state.tab===tab?"active":""}"><span>${icon}</span>${label}</button>`; }
function pageTitle() { return ({overview:"Overview",invoices:"Invoices",customers:"Customers",payments:"Payments",settings:"Settings"})[state.tab]; }
function overview(customers,invoices,sales,outstanding) {
  const recent = [...invoices].sort((a,b)=>b.createdAt-a.createdAt).slice(0,5);
  return `<section class="welcome"><div><span class="eyebrow">YOUR BUSINESS AT A GLANCE</span><h2>Keep business moving.</h2><p>Track invoices, customers and payments in one place.</p></div><button class="primary" id="newInvoice">＋ Create invoice</button></section>
    <section class="stats">
      ${stat("Total sales",money(sales),"↗","Based on saved invoices")}
      ${stat("Outstanding",money(outstanding),"◷","Invoices less recorded payments")}
      ${stat("Invoices",invoices.length,"▤","All saved invoices")}
      ${stat("Customers",customers.length,"♙","Saved customer records")}
    </section>
    <section class="panel"><div class="panel-head"><div><h3>Recent invoices</h3><p>Your latest billing activity</p></div><button class="text-btn" data-tab="invoices">View all →</button></div>
    ${recent.length ? `<div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th>Amount</th></tr></thead><tbody>${recent.map(i=>`<tr><td><b>${esc(i.number)}</b></td><td>${esc(i.customerName)}</td><td>${new Date(i.createdAt).toLocaleDateString("en-IN")}</td><td class="amount">${money(i.total)}</td></tr>`).join("")}</tbody></table></div>` : empty("No invoices yet","Create your first invoice to see activity here.")}</section>
    <div class="notice"><b>Local-first preview</b><span>Your records currently stay in this browser on this device. Cloud sync and secure accounts are not connected in this prototype.</span></div>`;
}
function stat(label,value,icon,desc) { return `<article class="stat-card"><div class="stat-top"><span>${label}</span><i>${icon}</i></div><strong>${value}</strong><small>${desc}</small></article>`; }
function empty(title,desc) { return `<div class="empty"><div class="empty-icon">＋</div><b>${title}</b><p>${desc}</p></div>`; }
function invoicePage(invoices,customers) {
  return `<section class="panel"><div class="panel-head"><div><h3>All invoices</h3><p>Create and review your business bills.</p></div><button class="primary" id="newInvoice">＋ New invoice</button></div>
  ${invoices.length ? `<div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th>Amount</th><th></th></tr></thead><tbody>${[...invoices].sort((a,b)=>b.createdAt-a.createdAt).map(i=>`<tr><td><b>${esc(i.number)}</b></td><td>${esc(i.customerName)}</td><td>${new Date(i.createdAt).toLocaleDateString("en-IN")}</td><td class="amount">${money(i.total)}</td><td><button class="mini-btn" data-print="${i.id}">Print / PDF</button></td></tr>`).join("")}</tbody></table></div>` : empty("No invoices created","Your invoices will appear here.")}</section>`;
}
function customerPage(customers) {
  return `<section class="panel"><div class="panel-head"><div><h3>Customers</h3><p>Keep customer contact details together.</p></div><button class="primary" id="newCustomer">＋ Add customer</button></div>
  ${customers.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Added</th></tr></thead><tbody>${customers.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone||"—")}</td><td>${esc(c.email||"—")}</td><td>${new Date(c.createdAt).toLocaleDateString("en-IN")}</td></tr>`).join("")}</tbody></table></div>` : empty("No customers yet","Add a customer before creating your first invoice.")}</section>`;
}
function paymentPage(payments,customers,invoices) {
  return `<section class="panel"><div class="panel-head"><div><h3>Payment records</h3><p>Record money received against invoices.</p></div><button class="primary" id="newPayment">＋ Record payment</button></div>
  ${payments.length ? `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Invoice</th><th>Date</th><th>Amount received</th></tr></thead><tbody>${[...payments].sort((a,b)=>b.createdAt-a.createdAt).map(p=>`<tr><td>${esc(p.customerName)}</td><td>${esc(p.invoiceNumber)}</td><td>${new Date(p.createdAt).toLocaleDateString("en-IN")}</td><td class="amount">${money(p.amount)}</td></tr>`).join("")}</tbody></table></div>` : empty("No payments recorded","Payments you record will appear here.")}</section>`;
}
function settingsPage() {
  return `<section class="panel settings"><h3>Business settings</h3><p>Set up your business identity for invoices.</p><form id="businessForm" class="form-grid">
    <label>Business name<input name="name" placeholder="e.g. Om Traders" required /></label>
    <label>Phone number<input name="phone" placeholder="+91" /></label>
    <label>GSTIN (optional)<input name="gstin" placeholder="15-character GSTIN" maxlength="15" /></label>
    <label>Business address<textarea name="address" placeholder="Shop / street / city / PIN code"></textarea></label>
    <div class="form-actions"><button class="primary">Save business profile</button></div></form>
    <div class="notice"><b>Data controls</b><span>Export and cloud sync are not enabled in this MVP preview. Do not enter sensitive customer or financial data yet.</span></div>
    <button class="danger-btn" id="clearData">Clear all local demo data</button></section>`;
}
function bindPage(records) {
  const n = id => document.getElementById(id);
  if (n("newCustomer")) n("newCustomer").onclick = () => modal("Add customer",`<form id="customerForm" class="modal-form"><label>Customer name<input name="name" required></label><label>Phone<input name="phone" inputmode="tel"></label><label>Email<input name="email" type="email"></label><button class="primary">Save customer</button></form>`, async form => {
    const d = new FormData(form); await putRecord({id:uid(),type:"customer",name:d.get("name").trim(),phone:d.get("phone"),email:d.get("email"),createdAt:Date.now()}); render();
  });
  if (n("newInvoice")) n("newInvoice").onclick = () => {
    const customers = recordsOf("customer",records);
    if (!customers.length) return alert("Add a customer first.");
    const opts = customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("");
    modal("Create invoice",`<form id="invoiceForm" class="modal-form">
      <label>Customer<select name="customerId">${opts}</select></label>
      <div class="two"><label>Invoice number<input name="number" value="DD-${new Date().getFullYear()}-${String(recordsOf("invoice",records).length+1).padStart(4,"0")}" required></label><label>Invoice date<input name="date" type="date" value="${new Date().toISOString().slice(0,10)}" required></label></div>
      <label>Item / service<input name="item" placeholder="Product or service" required></label>
      <div class="two"><label>Quantity<input name="qty" type="number" min="0.01" step="0.01" value="1" required></label><label>Rate (₹)<input name="rate" type="number" min="0" step="0.01" required></label></div>
      <div class="two"><label>GST rate<select name="gst"><option value="0">No GST</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></label><label>Tax type<select name="taxType"><option value="intra">CGST + SGST</option><option value="inter">IGST</option></select></label></div>
      <button class="primary">Save invoice</button></form>`, async form => {
        const d = new FormData(form), customer = customers.find(c=>c.id===d.get("customerId"));
        const subtotal = Number(d.get("qty"))*Number(d.get("rate")), tax = subtotal*Number(d.get("gst"))/100;
        await putRecord({id:uid(),type:"invoice",number:d.get("number"),date:d.get("date"),customerId:customer.id,customerName:customer.name,item:d.get("item"),qty:Number(d.get("qty")),rate:Number(d.get("rate")),gst:Number(d.get("gst")),taxType:d.get("taxType"),subtotal,tax,total:subtotal+tax,createdAt:Date.now()});
        render();
      });
  };
  if (n("newPayment")) n("newPayment").onclick = () => {
    const invoices = recordsOf("invoice",records);
    if (!invoices.length) return alert("Create an invoice first.");
    modal("Record payment",`<form id="paymentForm" class="modal-form"><label>Invoice<select name="invoiceId">${invoices.map(i=>`<option value="${i.id}">${esc(i.number)} — ${esc(i.customerName)} (${money(i.total)})</option>`).join("")}</select></label><label>Amount received (₹)<input name="amount" type="number" min="0.01" step="0.01" required></label><button class="primary">Save payment</button></form>`, async form => {
      const d=new FormData(form), inv=invoices.find(i=>i.id===d.get("invoiceId"));
      const already=recordsOf("payment",records).filter(p=>p.invoiceId===inv.id).reduce((s,p)=>s+Number(p.amount),0);
      const amount=Number(d.get("amount"));
      if(amount>inv.total-already+0.001) return alert("Payment cannot exceed the invoice's remaining balance.");
      await putRecord({id:uid(),type:"payment",invoiceId:inv.id,invoiceNumber:inv.number,customerName:inv.customerName,amount,createdAt:Date.now()}); render();
    });
  };
  document.querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printInvoice(records.find(x=>x.id===b.dataset.print)));
  if(n("businessForm")) {
    const saved=JSON.parse(localStorage.getItem("dd-business")||"{}");
    Object.entries(saved).forEach(([k,v])=>{const el=n("businessForm").elements[k];if(el)el.value=v;});
    n("businessForm").onsubmit=e=>{e.preventDefault();localStorage.setItem("dd-business",JSON.stringify(Object.fromEntries(new FormData(e.target))));alert("Business profile saved on this device.");};
  }
  if(n("clearData")) n("clearData").onclick=async()=>{if(confirm("Delete all DukaanDesk data stored in this browser?")){await new Promise((res,rej)=>{const r=indexedDB.deleteDatabase(DB_NAME);r.onsuccess=res;r.onerror=rej;});db=await openDB();render();}};
}
function modal(title,body,onSave) {
  const root=document.querySelector("#modal-root");
  root.innerHTML=`<div class="modal-backdrop"><section class="modal"><div class="modal-head"><h3>${title}</h3><button class="icon-btn" id="closeModal">×</button></div>${body}</section></div>`;
  root.querySelector("#closeModal").onclick=()=>root.innerHTML="";
  root.querySelector(".modal-backdrop").onclick=e=>{if(e.target.classList.contains("modal-backdrop"))root.innerHTML="";};
  const form=root.querySelector("form");
  form.onsubmit=async e=>{e.preventDefault();await onSave(form);root.innerHTML="";};
}
function printInvoice(inv) {
  const biz=JSON.parse(localStorage.getItem("dd-business")||"{}");
  const taxRows=inv.taxType==="inter"?`<tr><td>IGST (${inv.gst}%)</td><td>${money(inv.tax)}</td></tr>`:`<tr><td>CGST (${inv.gst/2}%)</td><td>${money(inv.tax/2)}</td></tr><tr><td>SGST (${inv.gst/2}%)</td><td>${money(inv.tax/2)}</td></tr>`;
  const w=window.open("","_blank");
  if(!w) return alert("Allow pop-ups to print the invoice.");
  w.document.write(`<html><head><title>${esc(inv.number)}</title><style>body{font:14px Arial;padding:35px;color:#111}h1{margin:0}small{color:#555}.row{display:flex;justify-content:space-between;margin:25px 0}table{width:100%;border-collapse:collapse;margin-top:25px}td,th{padding:12px;border-bottom:1px solid #ddd;text-align:left}.right{text-align:right}.total{font-size:20px;font-weight:bold}</style></head><body><h1>${esc(biz.name||"Your Business")}</h1><p>${esc(biz.address||"")}</p><p>${esc(biz.phone||"")}${biz.gstin?" · GSTIN: "+esc(biz.gstin):""}</p><hr><div class="row"><div><b>INVOICE</b><h2>${esc(inv.number)}</h2><small>Date: ${esc(inv.date)}</small></div><div><b>Bill to</b><p>${esc(inv.customerName)}</p></div></div><table><tr><th>Item</th><th>Qty</th><th>Rate</th><th class="right">Amount</th></tr><tr><td>${esc(inv.item)}</td><td>${inv.qty}</td><td>${money(inv.rate)}</td><td class="right">${money(inv.subtotal)}</td></tr></table><table>${taxRows}<tr><td class="total">Total</td><td class="right total">${money(inv.total)}</td></tr></table><p style="margin-top:45px">Thank you for your business.</p><script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}
async function start() {
  db=await openDB();
  if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});
  await render();
}
start().catch(err=>{document.querySelector("#app").innerHTML=`<p class="fatal">Could not start local database: ${esc(err.message)}</p>`;});
