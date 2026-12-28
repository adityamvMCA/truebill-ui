import { QRCodeSVG } from "qrcode.react";
import { COMPANY, LABELS as L } from "./templates.config";
import { CUSTOMER_RECEIPT_TEMPLATES } from "./customerReceipt.templates";
import { SUPPLIER_PAYMENT_TEMPLATES } from "./supplierPayment.templates";
import { ACCOUNTING_NOTE_TEMPLATES } from "./accountingNote.templates";
import { EXPENSE_TEMPLATES } from "./expense.templates";
import { rs, fmtDate, amountInWords, addrText, resolveTemplate, upiLink } from "./utils";
import { Header, docVars, useDocStyles, AuthorisedSignatory } from "./shared";
import { useDesignStyles } from "./designs";
import { getTenantCompany } from "./tenantCompany";

const PRESETS_BY_KIND = {
  customerReceipt: CUSTOMER_RECEIPT_TEMPLATES,
  supplierPayment: SUPPLIER_PAYMENT_TEMPLATES,
  accountingNote: ACCOUNTING_NOTE_TEMPLATES,
  expense: EXPENSE_TEMPLATES,
};

const DOC_META = {
  customerReceipt: {
    title: "PAYMENT RECEIPT",
    heroSubtitle: "Amount Received with Thanks",
    partyHeading: "Received From (Customer)",
    getNumber: (d) => d.receiptNumber,
    getDate: (d) => d.receiptDate || d.createdAt,
    getPartyName: (d) => d.customerName,
    getPartyCode: (d) => d.customerCode,
    getPartyGstin: (d) => d.customerGstNo,
    getPartyPhone: (d) => d.customerPhone,
    getPartyAddress: (d) => addrText(d.billingAddress),
    ledgerLabel: "Deposited / Received In",
    getLedger: (d) => d.receiptLedgerName || d.receiptLedgerCode,
    methodLabel: "Receipt Method",
    getMethod: (d) => d.receiptMethod,
    totalLabel: "Total Amount Received",
    getTotalPaise: (d) => d.amountPaise || 0,
    signLeft: "Payer Signature",
  },
  supplierPayment: {
    title: "PAYMENT VOUCHER",
    heroSubtitle: "Vendor Remittance Issued",
    partyHeading: "Paid To (Supplier)",
    getNumber: (d) => d.paymentNumber,
    getDate: (d) => d.paymentDate || d.createdAt,
    getPartyName: (d) => d.supplierName || d.supplier?.supplierName,
    getPartyCode: (d) => d.supplierCode || d.supplier?.supplierCode,
    getPartyGstin: (d) => d.supplierGstNo || d.supplier?.gstNo,
    getPartyPhone: (d) => d.supplierPhone || d.supplier?.phone,
    getPartyAddress: (d) => addrText(d.supplierAddress || d.supplier?.billingAddress || d.supplier?.address),
    ledgerLabel: "Paid From Account",
    getLedger: (d) => d.paymentLedgerName || d.paymentLedgerCode,
    methodLabel: "Payment Method",
    getMethod: (d) => d.paymentMethod,
    totalLabel: "Total Amount Paid",
    getTotalPaise: (d) => d.amountPaise || 0,
    signLeft: "Receiver Signature",
  },
  accountingNote: {
    title: "CREDIT / DEBIT NOTE",
    heroSubtitle: "Accounting Adjustment Note",
    getDynamicTitle: (d) => (d.noteType === "DEBIT_NOTE" ? "DEBIT NOTE" : "CREDIT NOTE"),
    partyHeading: "Party Details",
    getNumber: (d) => d.noteNumber,
    getDate: (d) => d.noteDate || d.createdAt,
    getPartyName: (d) => d.partyName || d.customerName || d.supplierName,
    getPartyCode: (d) => d.partyType,
    getPartyGstin: (d) => d.partyGstin || d.customerGstNo || d.supplierGstNo,
    getPartyPhone: (d) => d.partyPhone || d.customerPhone || d.supplierPhone,
    getPartyAddress: (d) => addrText(d.partyAddress || d.billingAddress || d.supplierAddress),
    ledgerLabel: "Reason",
    getLedger: (d) => d.reason?.replace(/_/g, " "),
    methodLabel: "Against Document",
    getMethod: (d) => d.originalDocNumber || "-",
    totalLabel: "Total Note Amount",
    getTotalPaise: (d) => d.totalAmountPaise || 0,
    signLeft: "Party Acknowledgement",
  },
  expense: {
    title: "EXPENSE VOUCHER",
    heroSubtitle: "Authorized Expense Statement",
    partyHeading: "Paid To / Supplier",
    getNumber: (d) => d.expenseNumber,
    getDate: (d) => d.expenseDate || d.createdAt,
    getPartyName: (d) => d.payeeName || d.supplierName || "General Expense",
    getPartyCode: (d) => d.supplierCode || d.paymentMode,
    getPartyGstin: (d) => d.supplierGstNo,
    getPartyPhone: (d) => d.supplierPhone,
    getPartyAddress: (d) => addrText(d.supplierAddress),
    ledgerLabel: "Paid From / Mode",
    getLedger: (d) => d.paymentLedgerName || d.paymentMode,
    methodLabel: "Payment Method",
    getMethod: (d) => d.paymentMethod || d.paymentMode,
    totalLabel: "Total Expense Amount",
    getTotalPaise: (d) => d.totalAmountPaise || 0,
    signLeft: "Prepared / Verified By",
  },
};

const hide = (e) => (e.currentTarget.style.display = "none");

function VoucherTable({ docKind, allocations, lines, totalPaise = 0, designTable = false }) {
  const cls = designTable ? "xd-items" : "items";
  if (allocations.length > 0) {
    return (
      <table className={cls}>
        <thead>
          <tr>
            <th style={{ width: 32 }}>#</th>
            <th>{docKind === "supplierPayment" ? "Purchase Bill No." : "Sales Invoice No."}</th>
            {docKind === "supplierPayment" && <th>Supplier Inv. No.</th>}
            <th className="r">Allocated Amount</th>
          </tr>
        </thead>
        <tbody>
          {allocations.map((a, idx) => (
            <tr key={idx}>
              <td>{idx + 1}</td>
              <td><b>{a.invoiceNumber || a.billNumber || "-"}</b></td>
              {docKind === "supplierPayment" && <td>{a.supplierInvoiceNumber || "-"}</td>}
              <td className="r">₹ {rs(a.amountPaise || 0)}</td>
            </tr>
          ))}
          {!designTable && <tr className="fill"><td colSpan={docKind === "supplierPayment" ? 4 : 3} /></tr>}
        </tbody>
      </table>
    );
  }

  if (docKind === "supplierPayment" || docKind === "customerReceipt") {
    return (
      <table className={cls}>
        <thead>
          <tr>
            <th style={{ width: 32 }}>#</th>
            <th>Particulars</th>
            <th className="r">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td>
              {docKind === "supplierPayment"
                ? "On-Account / Advance Supplier Payment"
                : "On-Account / Advance Customer Receipt"}
            </td>
            <td className="r">₹ {rs(totalPaise)}</td>
          </tr>
          {!designTable && <tr className="fill"><td colSpan={3} /></tr>}
        </tbody>
      </table>
    );
  }

  return (
    <table className={cls}>
      <thead>
        <tr>
          <th style={{ width: 28 }}>#</th>
          {docKind === "expense" && <th>Account / Ledger</th>}
          <th>Description</th>
          {docKind === "accountingNote" && <th>HSN/SAC</th>}
          <th className="r">Taxable</th>
          <th className="r">GST</th>
          <th className="r">Total</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l, idx) => {
          const taxPaise =
            l.taxPaise !== undefined
              ? l.taxPaise
              : (l.cgstPaise || 0) + (l.sgstPaise || 0) + (l.igstPaise || 0);
          const taxable = l.taxablePaise ?? l.amountPaise ?? 0;
          const rowTotal = l.lineTotalPaise ?? l.totalPaise ?? taxable + taxPaise;
          return (
            <tr key={idx}>
              <td>{idx + 1}</td>
              {docKind === "expense" && <td>{l.ledgerName || l.ledgerCode || "-"}</td>}
              <td>{l.description || "-"}</td>
              {docKind === "accountingNote" && <td>{l.hsnSac || "-"}</td>}
              <td className="r">{rs(taxable)}</td>
              <td className="r">{rs(taxPaise)} {l.gstRate ? `(${l.gstRate}%)` : ""}</td>
              <td className="r">{rs(rowTotal)}</td>
            </tr>
          );
        })}
        {!designTable && <tr className="fill"><td colSpan={6} /></tr>}
      </tbody>
    </table>
  );
}

function VoucherTotals({ invoice, meta, totalPaise, design = false }) {
  return (
    <table className={design ? "xd-totals" : "totals"}>
      <tbody>
        {(invoice.totalTaxablePaise || invoice.taxableTotalPaise) > 0 && (
          <tr>
            <td className="muted">Taxable Total</td>
            <td className="r">₹ {rs(invoice.totalTaxablePaise ?? invoice.taxableTotalPaise)}</td>
          </tr>
        )}
        {(invoice.totalTaxPaise || invoice.taxTotalPaise) > 0 && (
          <tr>
            <td className="muted">Total GST</td>
            <td className="r">₹ {rs(invoice.totalTaxPaise ?? invoice.taxTotalPaise)}</td>
          </tr>
        )}
        {Number(invoice.tdsAmountPaise) > 0 && (
          <tr>
            <td className="muted">TDS Deducted</td>
            <td className="r">- ₹ {rs(invoice.tdsAmountPaise)}</td>
          </tr>
        )}
        <tr className={design ? "g" : undefined}>
          <td style={{ fontWeight: 700 }}>{meta.totalLabel}</td>
          <td className="r" style={{ fontWeight: 800, fontSize: "1.15em" }}>
            ₹ {rs(totalPaise)}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function ReceiptPaymentBlock({ cfg, co, invoice, totalPaise, ctx, designer = false, qrSize = 70 }) {
  if (ctx?.docKind !== "customerReceipt") return null;
  const s = cfg.show || {};
  const b = co.bank || {};
  const hasBankInfo = Boolean(s.bank && (b.accountNo || b.name || (s.upi && co.upi)));
  const qrUri = s.qr && co.upi && totalPaise > 0
    ? upiLink(co, invoice, { total: totalPaise, paid: totalPaise, due: totalPaise }, {
        docLabel: "Receipt",
        docNumber: ctx.docNo,
        amountPaise: totalPaise,
      })
    : "";
  if (!hasBankInfo && !qrUri) return null;

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", marginTop: 6 }}>
      {hasBankInfo && (
        <div className={designer ? "xd-bank" : "sm"}>
          {designer ? <h5>{L.bank}</h5> : <div className="muted">{L.bank}</div>}
          {(b.name || b.branch) && <div>{b.name} {b.branch ? `- ${b.branch}` : ""}</div>}
          {b.accountNo && <div>A/c: {b.accountNo}</div>}
          {b.ifsc && <div>IFSC: {b.ifsc}</div>}
          {s.upi && co.upi && <div>{L.upi}: {co.upi}</div>}
        </div>
      )}
      {qrUri && (
        <div className={designer ? "xd-qr" : "sm c"}>
          <QRCodeSVG value={qrUri} size={qrSize} />
          <div className={designer ? undefined : "muted"}>{L.scanToPay}</div>
          <div><b>₹ {rs(totalPaise)}</b></div>
        </div>
      )}
    </div>
  );
}

function renderThermalVoucher({ cfg, co, invoice, meta, allocations, lines, totalPaise, ctx }) {
  const s = cfg.show || {};
  const b = co.bank || {};
  const receiptQr =
    ctx.docKind === "customerReceipt" && s.qr && co.upi && totalPaise > 0
      ? upiLink(co, invoice, { total: totalPaise, paid: totalPaise, due: totalPaise }, {
          docLabel: "Receipt",
          docNumber: ctx.docNo,
          amountPaise: totalPaise,
        })
      : "";
  return (
    <div className="doc" data-layout="thermal" data-paper={cfg.paper || "T80"} style={docVars(cfg)}>
      <div className="th-c">
        <b>{co.name}</b>
        {co.address && <div className="sm pre">{co.address}</div>}
        {co.phone && <div className="sm">Ph: {co.phone}</div>}
        {co.gstin && <div className="sm">GSTIN: {co.gstin}</div>}
      </div>
      <div className="th-hr" />
      <div className="th-c"><b>{ctx.titleText}</b></div>
      <div className="th-hr" />
      <div className="th-row sm"><span>No: {ctx.docNo}</span><span>{fmtDate(ctx.docDate)}</span></div>
      <div className="sm"><b>Party:</b> {ctx.partyName}</div>
      {ctx.ledger && <div className="sm"><b>Account:</b> {ctx.ledger}</div>}
      {ctx.method && <div className="sm"><b>Mode:</b> {ctx.method}</div>}
      {invoice.referenceNumber && <div className="sm"><b>Ref:</b> {invoice.referenceNumber}</div>}
      <div className="th-hr" />
      {allocations.map((a, idx) => (
        <div key={idx} className="th-row sm">
          <span>{a.invoiceNumber || a.billNumber}</span>
          <span>₹ {rs(a.amountPaise || 0)}</span>
        </div>
      ))}
      {allocations.length === 0 &&
        lines.length === 0 &&
        (ctx.docKind === "supplierPayment" || ctx.docKind === "customerReceipt") && (
          <div className="th-row sm">
            <span>
              {ctx.docKind === "supplierPayment" ? "On-Account Payment" : "On-Account Receipt"}
            </span>
            <span>₹ {rs(totalPaise)}</span>
          </div>
        )}
      {lines.map((l, idx) => (
        <div key={idx} className="th-row sm">
          <span>{l.ledgerName ? `${l.ledgerName}: ` : ""}{l.description}</span>
          <span>₹ {rs(l.lineTotalPaise ?? l.totalPaise ?? l.amountPaise ?? 0)}</span>
        </div>
      ))}
      <div className="th-row grand">
        <b>TOTAL</b>
        <b>₹ {rs(totalPaise)}</b>
      </div>
      {totalPaise > 0 && <div className="sm">{amountInWords(totalPaise)}</div>}
      {(invoice.narration || invoice.notes) && <div className="sm muted">{invoice.narration || invoice.notes}</div>}
      {ctx.docKind === "customerReceipt" && s.bank && (b.accountNo || b.name) && (
        <div className="th-c sm" style={{ marginTop: 4, fontSize: "0.82em" }}>
          {b.name && <div><b>{b.name}</b> {b.branch ? `- ${b.branch}` : ""}</div>}
          {b.accountNo && <div>A/c: {b.accountNo}</div>}
          {b.ifsc && <div>IFSC: {b.ifsc}</div>}
        </div>
      )}
      {receiptQr && (
        <div className="th-c" style={{ marginTop: 4 }}>
          <QRCodeSVG value={receiptQr} size={cfg.paper === "T58" ? 76 : 92} />
          <div className="sm">{L.scanToPay}</div>
          <div className="sm"><b>₹ {rs(totalPaise)}</b></div>
        </div>
      )}
      <div className="th-hr" />
      <div className="th-c sm muted">Thank you!</div>
    </div>
  );
}

function renderDesignerVoucher({ cfg, co, invoice, meta, allocations, lines, totalPaise, ctx }) {
  if (cfg.layout === "x-card") {
    return (
      <div className="doc xd" data-layout="x-card" data-paper={cfg.paper} style={docVars(cfg)}>
        <div className="cd-box cd-head">
          <div className="xd-brand">
            {cfg.show.logo && co.logo && <img className="xd-logo" src={co.logo} alt="" onError={hide} />}
            <div><div className="xd-co">{co.name}</div><div className="xd-sub">{co.tagline || co.phone || co.email}</div></div>
          </div>
          <div className="r">
            <b>{ctx.docNo}</b>
            <div className="sm muted">{fmtDate(ctx.docDate)}</div>
          </div>
        </div>

        <div className="cd-box cd-hero">
          <div className="lbl">{ctx.titleText} · {meta.heroSubtitle}</div>
          <div className="amt">₹ {rs(totalPaise)}</div>
          {invoice.status && <span className="xd-chip">{invoice.status}</span>}
          {totalPaise > 0 && <div className="sub">{amountInWords(totalPaise)}</div>}
        </div>

        <div className="cd-two">
          <div className="cd-box">
            <h5>{meta.partyHeading}</h5>
            <b>{ctx.partyName}</b>
            {ctx.partyCode && <div className="sm muted">{ctx.partyCode}</div>}
            {ctx.partyAddress && <div className="sm xd-pre">{ctx.partyAddress}</div>}
            {ctx.partyGstin && <div className="sm"><b>{L.gstin}:</b> {ctx.partyGstin}</div>}
          </div>
          <div className="cd-box">
            <h5>Transaction Summary</h5>
            <div className="cd-sum"><span>{meta.ledgerLabel}</span><b>{ctx.ledger || "-"}</b></div>
            <div className="cd-sum"><span>{meta.methodLabel}</span><b>{ctx.method || "-"}</b></div>
            {invoice.referenceNumber && <div className="cd-sum"><span>Reference No.</span><b>{invoice.referenceNumber}</b></div>}
          </div>
        </div>

        <div className="cd-box xd-grow">
          <VoucherTable docKind={ctx.docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} designTable />
        </div>

        <div className="cd-box cd-foot">
          <div>
            <div className="sm muted">{invoice.narration || invoice.notes || `Authorised by ${co.name}`}</div>
            <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} designer qrSize={68} />
          </div>
          <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
        </div>
      </div>
    );
  }

  if (cfg.layout === "x-aurora") {
    return (
      <div className="doc xd" data-layout="x-aurora" data-paper={cfg.paper} style={docVars(cfg)}>
        <aside className="au-side">
          <div><div className="xd-co">{co.name}</div><div className="xd-lines">{co.address}{co.phone ? `\nPh: ${co.phone}` : ""}</div></div>
          <section>
            <h5>{meta.partyHeading}</h5>
            <b>{ctx.partyName}</b>
            {ctx.partyCode && <div className="sm">{ctx.partyCode}</div>}
            {ctx.partyAddress && <div className="xd-lines">{ctx.partyAddress}</div>}
          </section>
          <section>
            <h5>Payment Info</h5>
            <div className="sm">{meta.ledgerLabel}: <b>{ctx.ledger || "-"}</b></div>
            <div className="sm">{meta.methodLabel}: <b>{ctx.method || "-"}</b></div>
            {invoice.referenceNumber && <div className="sm">Ref: <b>{invoice.referenceNumber}</b></div>}
          </section>
        </aside>
        <div className="au-main">
          <div className="au-top">
            <div><div className="t">{ctx.titleText}</div>{invoice.status && <span className="xd-chip" style={{ marginTop: 4 }}>{invoice.status}</span>}</div>
            <div className="r"><div className="n">{ctx.docNo}</div><div className="sm muted">{fmtDate(ctx.docDate)}</div></div>
          </div>
          <div className="xd-grow"><VoucherTable docKind={ctx.docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} designTable /></div>
          <div className="au-bottom">
            <div>
              {totalPaise > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(totalPaise)}</b></div>}
              <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} designer qrSize={70} />
            </div>
            <div><VoucherTotals invoice={invoice} meta={meta} totalPaise={totalPaise} design /></div>
          </div>
          {co?.signatureRequired !== false && <div className="xd-sign"><div><small>{meta.signLeft}</small></div><AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} /></div>}
        </div>
      </div>
    );
  }

  if (cfg.layout === "x-exec") {
    return (
      <div className="doc xd" data-layout="x-exec" data-paper={cfg.paper} style={docVars(cfg)}>
        <div className="ex-band">
          <div><div className="xd-co">{co.name}</div><div className="xd-lines">{co.address}</div></div>
          <div><div className="big">{ctx.titleText}</div><div className="no">{ctx.docNo} · {fmtDate(ctx.docDate)}</div></div>
        </div>
        <div className="ex-body">
          <div className="ex-cards">
            <div className="ex-card"><h5>{meta.partyHeading}</h5><b>{ctx.partyName}</b>{ctx.partyAddress && <div className="sm xd-pre">{ctx.partyAddress}</div>}</div>
            <div className="ex-card"><h5>{meta.ledgerLabel}</h5><b>{ctx.ledger || "-"}</b><div className="sm muted">{ctx.method || ""}</div></div>
            <div className="ex-card"><h5>Amount</h5><b style={{ fontSize: "1.4em", color: "var(--accent)" }}>₹ {rs(totalPaise)}</b><div className="sm muted">{invoice.referenceNumber || invoice.status || ""}</div></div>
          </div>
          <div className="xd-grow"><VoucherTable docKind={ctx.docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} designTable /></div>
          <div className="ex-bottom">
            <div>
              {totalPaise > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(totalPaise)}</b></div>}
              <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} designer qrSize={70} />
            </div>
            <div className="ex-tot"><VoucherTotals invoice={invoice} meta={meta} totalPaise={totalPaise} design /></div>
          </div>
          {co?.signatureRequired !== false && <div className="xd-sign"><div><small>{meta.signLeft}</small></div><AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} /></div>}
        </div>
        <div className="ex-foot">{co.name}</div>
      </div>
    );
  }

  if (cfg.layout === "x-editorial") {
    return (
      <div className="doc xd" data-layout="x-editorial" data-paper={cfg.paper} style={docVars(cfg)}>
        <div className="ed-head">
          <div><div className="ed-title">{ctx.titleText}</div><div className="ed-no">{ctx.docNo}</div></div>
          <div className="rt"><div className="xd-co">{co.name}</div><div className="xd-lines">{co.address}</div></div>
        </div>
        <div className="ed-meta">
          <div><small>Date</small><b>{fmtDate(ctx.docDate)}</b></div>
          <div><small>{meta.partyHeading}</small><b>{ctx.partyName}</b></div>
          <div><small>{meta.ledgerLabel}</small><b>{ctx.ledger || "-"}</b></div>
          <div><small>{meta.methodLabel}</small><b>{ctx.method || "-"}</b></div>
        </div>
        <div className="xd-grow"><VoucherTable docKind={ctx.docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} designTable /></div>
        <div className="ed-foot">
          <div>
            {totalPaise > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(totalPaise)}</b></div>}
            <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} designer qrSize={68} />
          </div>
          <div><VoucherTotals invoice={invoice} meta={meta} totalPaise={totalPaise} design /><div className="ed-total"><span>{meta.totalLabel}</span><b>₹ {rs(totalPaise)}</b></div></div>
        </div>
        {co?.signatureRequired !== false && <div className="xd-sign"><div><small>{meta.signLeft}</small></div><AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} /></div>}
      </div>
    );
  }

  /* x-prism */
  return (
    <div className="doc xd" data-layout="x-prism" data-paper={cfg.paper} style={docVars(cfg)}>
      <div className="pr-top">
        <div><div className="xd-co">{co.name}</div><div className="xd-lines">{co.address}</div></div>
        <div><div className="t">{ctx.titleText}</div><div className="r sm" style={{ marginTop: 6 }}>{ctx.docNo}</div></div>
      </div>
      <div className="pr-body">
        <div className="pr-strip">
          <div><small>Voucher No.</small><b>{ctx.docNo}</b></div>
          <div><small>Date</small><b>{fmtDate(ctx.docDate)}</b></div>
          <div><small>{meta.methodLabel}</small><b>{ctx.method || "-"}</b></div>
          <div><small>Status</small><b>{invoice.status || "POSTED"}</b></div>
        </div>
        <div className="pr-parties">
          <div><h5>{meta.partyHeading}</h5><b>{ctx.partyName}</b>{ctx.partyAddress && <div className="sm xd-pre">{ctx.partyAddress}</div>}</div>
          <div><h5>{meta.ledgerLabel}</h5><b>{ctx.ledger || "-"}</b>{invoice.referenceNumber && <div className="sm">Ref: {invoice.referenceNumber}</div>}</div>
        </div>
        <div className="xd-grow"><VoucherTable docKind={ctx.docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} designTable /></div>
        <div className="pr-bottom">
          <div>
            {totalPaise > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(totalPaise)}</b></div>}
            <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} designer qrSize={70} />
          </div>
          <div className="pr-tot"><VoucherTotals invoice={invoice} meta={meta} totalPaise={totalPaise} design /></div>
        </div>
        {co?.signatureRequired !== false && <div className="xd-sign"><div><small>{meta.signLeft}</small></div><AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} /></div>}
      </div>
      <div className="pr-bar" />
    </div>
  );
}

export default function FinancialVoucherTemplate({
  docKind = "customerReceipt",
  invoice = {},
  templateId,
  template,
  company,
}) {
  useDocStyles();
  useDesignStyles();
  const meta = DOC_META[docKind] || DOC_META.customerReceipt;
  const presets = PRESETS_BY_KIND[docKind] || CUSTOMER_RECEIPT_TEMPLATES;
  const cfg = resolveTemplate(presets, templateId, template);
  const tenant = getTenantCompany();
  const co = {
    ...COMPANY,
    ...tenant,
    ...company,
    bank: { ...COMPANY.bank, ...tenant.bank, ...company?.bank },
  };
  const totalPaise = meta.getTotalPaise(invoice);
  const allocations = Array.isArray(invoice.allocations) ? invoice.allocations : [];
  const lines = Array.isArray(invoice.lines) ? invoice.lines : [];

  const ctx = {
    docKind,
    titleText: meta.getDynamicTitle?.(invoice) || cfg.title || meta.title,
    docNo: meta.getNumber(invoice) || "-",
    docDate: meta.getDate(invoice),
    partyName: meta.getPartyName(invoice) || "-",
    partyCode: meta.getPartyCode(invoice),
    partyGstin: meta.getPartyGstin(invoice),
    partyPhone: meta.getPartyPhone(invoice),
    partyAddress: meta.getPartyAddress(invoice),
    ledger: meta.getLedger(invoice),
    method: meta.getMethod(invoice),
  };

  if (cfg.layout === "thermal") {
    return renderThermalVoucher({ cfg, co, invoice, meta, allocations, lines, totalPaise, ctx });
  }

  if (["x-card", "x-aurora", "x-exec", "x-editorial", "x-prism"].includes(cfg.layout)) {
    return renderDesignerVoucher({ cfg, co, invoice, meta, allocations, lines, totalPaise, ctx });
  }

  return (
    <div
      className="doc"
      data-layout={cfg.layout}
      data-table={cfg.table}
      data-paper={cfg.paper}
      style={docVars(cfg)}
    >
      <Header
        cfg={cfg}
        co={co}
        title={ctx.titleText}
        right={
          invoice.status && (
            <div className="sm" style={{ marginTop: 4 }}>
              <span className="chip" data-s={invoice.status}>
                {invoice.status}
              </span>
            </div>
          )
        }
      />

      <section className="parties" style={{ gridTemplateColumns: "1.2fr 1fr" }}>
        <div className="box">
          <h4>{meta.partyHeading}</h4>
          <b>{ctx.partyName}</b>
          {ctx.partyCode && <div className="sm muted">{ctx.partyCode}</div>}
          {ctx.partyPhone && <div className="sm">{ctx.partyPhone}</div>}
          {ctx.partyAddress && <div className="sm pre">{ctx.partyAddress}</div>}
          {ctx.partyGstin && (
            <div className="sm">
              <b>{L.gstin}:</b> {ctx.partyGstin}
            </div>
          )}
        </div>

        <div className="box">
          <div className="kv">
            <span>Voucher No.</span>
            <b>{ctx.docNo}</b>
            <span>Date</span>
            <b>{fmtDate(ctx.docDate)}</b>
            <span>{meta.ledgerLabel}</span>
            <b>{ctx.ledger || "-"}</b>
            <span>{meta.methodLabel}</span>
            <b>{ctx.method || "-"}</b>
            {invoice.referenceNumber && (
              <>
                <span>Reference No.</span>
                <b>{invoice.referenceNumber}</b>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grow">
        <VoucherTable docKind={docKind} allocations={allocations} lines={lines} totalPaise={totalPaise} />
      </section>

      <section className="bottom">
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {totalPaise > 0 && (
            <div className="box sm">
              <b>{L.inWords}:</b> {amountInWords(totalPaise)}
            </div>
          )}
          {(invoice.narration || invoice.notes) && (
            <div className="box sm">
              <b>{L.notes}:</b> <span className="pre">{invoice.narration || invoice.notes}</span>
            </div>
          )}
          <ReceiptPaymentBlock cfg={cfg} co={co} invoice={invoice} totalPaise={totalPaise} ctx={ctx} qrSize={cfg.paper === "A5" ? 64 : 74} />
        </div>

        <div className="box">
          <VoucherTotals invoice={invoice} meta={meta} totalPaise={totalPaise} />
        </div>
      </section>

      {co?.signatureRequired !== false && (
        <section className="sign">
          <div>
            <small>{meta.signLeft}</small>
          </div>
          <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
        </section>
      )}
    </div>
  );
}

export const CustomerReceiptTemplate = (props) => <FinancialVoucherTemplate docKind="customerReceipt" {...props} />;
export const SupplierPaymentTemplate = (props) => <FinancialVoucherTemplate docKind="supplierPayment" {...props} />;
export const AccountingNoteTemplate = (props) => <FinancialVoucherTemplate docKind="accountingNote" {...props} />;
export const ExpenseTemplate = (props) => <FinancialVoucherTemplate docKind="expense" {...props} />;
