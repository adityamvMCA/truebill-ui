import { QRCodeSVG } from "qrcode.react";
import { COMPANY, LABELS as L } from "./templates.config";
import { SALES_ORDER_TEMPLATES } from "./salesOrder.templates";
import { SALES_QUOTATION_TEMPLATES } from "./salesQuotation.templates";
import { PURCHASE_ORDER_TEMPLATES } from "./purchaseOrder.templates";
import { PURCHASE_REQUISITION_TEMPLATES } from "./purchaseRequisition.templates";
import { PURCHASE_RFQ_TEMPLATES } from "./purchaseRfq.templates";
import { SUPPLIER_QUOTATION_TEMPLATES } from "./supplierQuotation.templates";
import { rs, fmtDate, amountInWords, addrText, resolveTemplate, buildInvoiceVM, upiLink } from "./utils";
import { Header, docVars, useDocStyles, AuthorisedSignatory } from "./shared";
import { useDesignStyles } from "./designs";
import { getTenantCompany } from "./tenantCompany";

const PRESETS_BY_KIND = {
  salesOrder: SALES_ORDER_TEMPLATES,
  salesQuotation: SALES_QUOTATION_TEMPLATES,
  purchaseOrder: PURCHASE_ORDER_TEMPLATES,
  purchaseRequisition: PURCHASE_REQUISITION_TEMPLATES,
  purchaseRfq: PURCHASE_RFQ_TEMPLATES,
  supplierQuotation: SUPPLIER_QUOTATION_TEMPLATES,
};

const DOC_META = {
  salesOrder: {
    title: "SALES ORDER",
    partyHeading: "Customer (Order By)",
    shipHeading: "Delivery Destination",
    numberLabel: "Order No.",
    dateLabel: "Order Date",
    dueLabel: "Expected Delivery",
    refLabel: "Quotation Ref",
    highlightLabel: "Order Schedule & Delivery Commitment",
    getNumber: (d) => d.orderNumber,
    getDate: (d) => d.orderDate || d.createdAt,
    getDueDate: (d) => d.expectedDeliveryDate,
    getRef: (d) => d.sourceQuotationNumber,
    getPartyName: (d) => d.customerName,
    getPartyCode: (d) => d.customerCode,
    getPartyGstin: (d) => d.customerGstNo,
    getPartyPhone: (d) => d.customerPhone,
    getPartyAddress: (d) => addrText(d.billingAddress),
    getShipAddress: (d) => addrText(d.shippingAddress) || addrText(d.billingAddress),
    priced: true,
    signLeft: "Customer Confirmation",
  },
  salesQuotation: {
    title: "SALES QUOTATION",
    partyHeading: "Prepared For (Quote To)",
    shipHeading: "Delivery Address",
    numberLabel: "Quotation No.",
    dateLabel: "Quote Date",
    dueLabel: "Valid Until",
    refLabel: "Enquiry Ref",
    highlightLabel: "Commercial Offer & Validity",
    getNumber: (d) => (d.revision ? `${d.quotationNumber} / R${d.revision}` : d.quotationNumber),
    getDate: (d) => d.quotationDate || d.createdAt,
    getDueDate: (d) => d.validUntil,
    getRef: (d) => d.enquiryReference,
    getPartyName: (d) => d.customerName,
    getPartyCode: (d) => d.customerCode,
    getPartyGstin: (d) => d.customerGstNo,
    getPartyPhone: (d) => d.customerPhone,
    getPartyAddress: (d) => addrText(d.billingAddress),
    getShipAddress: (d) => addrText(d.shippingAddress) || addrText(d.billingAddress),
    priced: true,
    signLeft: "Customer Acceptance",
  },
  purchaseOrder: {
    title: "PURCHASE ORDER",
    partyHeading: "Vendor / Supplier",
    shipHeading: "Ship To (Warehouse / Buyer)",
    numberLabel: "PO No.",
    dateLabel: "PO Date",
    dueLabel: "Delivery By",
    refLabel: "Supplier Quote",
    highlightLabel: "Vendor Dispatch & Inward Instructions",
    getNumber: (d) => d.orderNumber,
    getDate: (d) => d.orderDate || d.createdAt,
    getDueDate: (d) => d.expectedDeliveryDate,
    getRef: (d) => d.sourceQuotationNumber,
    getPartyName: (d) => d.supplierName || d.supplier?.supplierName,
    getPartyCode: (d) => d.supplierCode || d.supplier?.supplierCode,
    getPartyGstin: (d) => d.supplierGstNo || d.supplier?.gstNo,
    getPartyPhone: (d) => d.supplierPhone || d.supplier?.phone,
    getPartyAddress: (d) => addrText(d.supplierAddress || d.supplier?.billingAddress || d.supplier?.address),
    getShipAddress: (d) => addrText(d.deliveryAddress),
    priced: true,
    signLeft: "Vendor Acceptance",
  },
  purchaseRequisition: {
    title: "PURCHASE REQUISITION",
    partyHeading: "Department & Requester",
    shipHeading: "Purpose & Priority",
    numberLabel: "Requisition No.",
    dateLabel: "Req Date",
    dueLabel: "Required By",
    refLabel: "Priority",
    highlightLabel: "Internal Material Demand",
    getNumber: (d) => d.requisitionNumber,
    getDate: (d) => d.requisitionDate || d.createdAt,
    getDueDate: (d) => d.requiredByDate,
    getRef: (d) => d.priority || "NORMAL",
    getPartyName: (d) => d.department || "Internal Department",
    getPartyCode: (d) => (d.requestedByName ? `Requested by: ${d.requestedByName}` : ""),
    getPartyAddress: (d) => d.purpose || "",
    getShipAddress: (d) => [d.priority && `Priority: ${d.priority}`, d.purpose].filter(Boolean).join("\n"),
    priced: false,
    signLeft: "Requested By / Dept Head",
  },
  purchaseRfq: {
    title: "REQUEST FOR QUOTATION",
    partyHeading: "Issuing Company / Delivery Site",
    shipHeading: "Bidding Terms & Invited Suppliers",
    numberLabel: "RFQ No.",
    dateLabel: "RFQ Date",
    dueLabel: "Bid Deadline",
    refLabel: "Requisition Ref",
    highlightLabel: "Supplier Bidding Notice",
    getNumber: (d) => d.rfqNumber,
    getDate: (d) => d.rfqDate || d.createdAt,
    getDueDate: (d) => d.quotationDueDate,
    getRef: (d) => d.sourceRequisitionNumber,
    getPartyName: (d, co) => co.name,
    getPartyCode: (d) => (Array.isArray(d.supplierIds) ? `${d.supplierIds.length} Invited Vendor(s)` : "Vendor Bidding"),
    getPartyAddress: (d, co) => addrText(d.deliveryAddress) || co.address,
    getShipAddress: (d) => [d.paymentTerms && `Payment: ${d.paymentTerms}`, d.deliveryTerms && `Delivery: ${d.deliveryTerms}`].filter(Boolean).join("\n"),
    priced: false,
    signLeft: "Procurement Officer",
  },
  supplierQuotation: {
    title: "SUPPLIER QUOTATION",
    partyHeading: "Quoted By (Supplier)",
    shipHeading: "Commercial Terms",
    numberLabel: "Quote No.",
    dateLabel: "Quote Date",
    dueLabel: "Valid Until",
    refLabel: "RFQ Ref",
    highlightLabel: "Vendor Commercial Proposal",
    getNumber: (d) => d.quotationNumber,
    getDate: (d) => d.quotationDate || d.createdAt,
    getDueDate: (d) => d.validUntil,
    getRef: (d) => d.sourceRfqNumber || d.supplierQuoteReference,
    getPartyName: (d) => d.supplierName || d.supplier?.supplierName,
    getPartyCode: (d) => d.supplierCode || d.supplier?.supplierCode,
    getPartyGstin: (d) => d.supplierGstNo || d.supplier?.gstNo,
    getPartyPhone: (d) => d.supplierPhone || d.supplier?.phone,
    getPartyAddress: (d) => addrText(d.supplierAddress || d.supplier?.billingAddress || d.supplier?.address),
    getShipAddress: (d) => [d.paymentTerms && `Payment: ${d.paymentTerms}`, d.deliveryTerms && `Delivery: ${d.deliveryTerms}`].filter(Boolean).join("\n"),
    priced: true,
    signLeft: "Reviewed By",
  },
};

const hide = (e) => (e.currentTarget.style.display = "none");

function ItemsTable({ items, meta, cfg, designTable = false }) {
  return (
    <table className={designTable ? "xd-items" : "items"}>
      <thead>
        <tr>
          <th style={{ width: 26 }}>{L.sno}</th>
          <th>{L.item}</th>
          {meta.priced && cfg.show.hsn && <th>{L.hsn}</th>}
          <th className="r">{L.qty}</th>
          <th>Unit</th>
          {meta.priced && (
            <>
              <th className="r">{L.rate}</th>
              {cfg.show.taxPercent && <th className="r">{L.taxPercent}</th>}
              <th className="r">{L.amount}</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((it, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td>
              <b>{it.name}</b>
              {(it.specification || it.description) && (
                <small className="muted sm" style={{ display: "block" }}>
                  {it.specification || it.description}
                </small>
              )}
            </td>
            {meta.priced && cfg.show.hsn && <td>{it.hsn || "-"}</td>}
            <td className="r">{it.qty}</td>
            <td>{it.unit || "-"}</td>
            {meta.priced && (
              <>
                <td className="r">{rs(it.ratePaise)}</td>
                {cfg.show.taxPercent && <td className="r">{it.taxPercent || 0}%</td>}
                <td className="r">{rs(it.totalAmountPaise ?? it.amountPaise)}</td>
              </>
            )}
          </tr>
        ))}
        {!designTable && (
          <tr className="fill">
            <td colSpan={meta.priced ? 7 : 5} />
          </tr>
        )}
      </tbody>
    </table>
  );
}

function TotalsBox({ vm, design = false }) {
  return (
    <table className={design ? "xd-totals" : "totals"}>
      <tbody>
        {vm.rows.map(([k, val]) => (
          <tr key={k}>
            <td className="muted">{k}</td>
            <td className="r">₹ {rs(val)}</td>
          </tr>
        ))}
        <tr className={design ? "g" : undefined}>
          <td style={{ fontWeight: 700, borderTop: "1.5px solid var(--line)", paddingTop: 6 }}>
            Total Amount
          </td>
          <td
            className="r"
            style={{ fontWeight: 800, fontSize: "1.1em", borderTop: "1.5px solid var(--line)", paddingTop: 6 }}
          >
            ₹ {rs(vm.total)}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function CommercialPaymentBlock({ cfg, co, invoice, vm, docKind, docNo, designer = false, qrSize = 72 }) {
  if (docKind !== "salesQuotation" && docKind !== "salesOrder") return null;
  const s = cfg.show || {};
  const b = co.bank || {};
  const hasBankInfo = Boolean(s.bank && (b.accountNo || b.name || (s.upi && co.upi)));
  const amountPaise = Number(vm?.total || invoice?.totalAmountPaise || 0);
  const qrUri = s.qr && co.upi ? upiLink(co, invoice, vm, {
    docLabel: docKind === "salesQuotation" ? "Estimate" : "Order",
    docNumber: docNo,
    amountPaise,
  }) : "";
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
          {amountPaise > 0 && <div><b>₹ {rs(amountPaise)}</b></div>}
        </div>
      )}
    </div>
  );
}

function renderDesignerCommercial({ cfg, co, invoice, meta, items, vm, ctx }) {
  const { docKind, title, docNo, docDate, dueDate, refVal, partyName, partyCode, partyGstin, partyPhone, partyAddress, shipAddress } = ctx;

  if (cfg.layout === "x-aurora") {
    return (
      <div className="doc xd" data-layout="x-aurora" data-paper={cfg.paper} style={docVars(cfg)}>
        <aside className="au-side">
          {cfg.show.logo && co.logo && <img className="xd-logo" src={co.logo} alt="" onError={hide} />}
          <div>
            <div className="xd-co">{co.name}</div>
            {co.tagline && <div className="xd-sub">{co.tagline}</div>}
          </div>
          <section>
            <h5>From</h5>
            <div className="xd-lines">{co.address}{co.phone ? `\nPh: ${co.phone}` : ""}{co.email ? `\n${co.email}` : ""}</div>
            {co.gstin && <div className="sm" style={{ marginTop: 4 }}><b>{L.gstin}:</b> {co.gstin}</div>}
          </section>
          <section>
            <h5>{meta.partyHeading}</h5>
            <b>{partyName}</b>
            {partyCode && <div className="sm">{partyCode}</div>}
            {partyPhone && <div className="sm">{partyPhone}</div>}
            {partyAddress && <div className="xd-lines">{partyAddress}</div>}
            {partyGstin && <div className="sm"><b>{L.gstin}:</b> {partyGstin}</div>}
          </section>
          {shipAddress && shipAddress !== partyAddress && (
            <section>
              <h5>{meta.shipHeading}</h5>
              <div className="xd-lines">{shipAddress}</div>
            </section>
          )}
        </aside>
        <div className="au-main">
          <div className="au-top">
            <div>
              <div className="t">{title}</div>
              {invoice.status && <span className="xd-chip" style={{ marginTop: 6 }}>{String(invoice.status).replace(/_/g, " ")}</span>}
            </div>
            <div className="r">
              <div className="n">{docNo}</div>
              <div className="sm muted">{fmtDate(docDate)}</div>
            </div>
          </div>
          <div className="au-meta">
            <div><small>{meta.dateLabel}</small><b>{fmtDate(docDate)}</b></div>
            <div><small>{meta.dueLabel}</small><b>{dueDate ? fmtDate(dueDate) : "-"}</b></div>
            <div><small>{refVal ? meta.refLabel : "Payment Terms"}</small><b>{refVal || invoice.paymentTerms || "-"}</b></div>
          </div>
          <div className="xd-grow"><ItemsTable items={items} meta={meta} cfg={cfg} designTable /></div>
          {meta.priced && (
            <div className="au-bottom">
              <div>
                {cfg.show.amountInWords && vm.total > 0 && (
                  <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(vm.total)}</b></div>
                )}
                <CommercialPaymentBlock cfg={cfg} co={co} invoice={invoice} vm={vm} docKind={docKind} docNo={docNo} designer qrSize={72} />
                {invoice.notes && <div className="xd-terms" style={{ marginTop: 6 }}><h5>{L.notes}</h5><div className="xd-pre">{invoice.notes}</div></div>}
              </div>
              <div><TotalsBox vm={vm} design /></div>
            </div>
          )}
          {co?.signatureRequired !== false && (
            <div className="xd-sign">
              <div><small>{meta.signLeft}</small></div>
              <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (cfg.layout === "x-exec") {
    return (
      <div className="doc xd" data-layout="x-exec" data-paper={cfg.paper} style={docVars(cfg)}>
        <div className="ex-band">
          <div>
            <div className="xd-brand">
              {cfg.show.logo && co.logo && <img className="xd-logo" src={co.logo} alt="" onError={hide} />}
              <div><div className="xd-co">{co.name}</div>{co.tagline && <div className="xd-sub">{co.tagline}</div>}</div>
            </div>
            <div className="xd-lines" style={{ marginTop: 6 }}>{co.address}</div>
          </div>
          <div>
            <div className="big">{title}</div>
            <div className="no">{docNo} · {fmtDate(docDate)}</div>
          </div>
        </div>
        <div className="ex-body">
          <div className="ex-cards">
            <div className="ex-card">
              <h5>{meta.partyHeading}</h5>
              <b>{partyName}</b>
              {partyCode && <div className="sm muted">{partyCode}</div>}
              {partyAddress && <div className="sm xd-pre">{partyAddress}</div>}
              {partyGstin && <div className="sm"><b>{L.gstin}:</b> {partyGstin}</div>}
            </div>
            <div className="ex-card">
              <h5>{meta.shipHeading}</h5>
              <div className="sm xd-pre">{shipAddress || partyAddress || "-"}</div>
            </div>
            <div className="ex-card">
              <h5>Details</h5>
              <div className="kv">
                <span>{meta.numberLabel}</span><b>{docNo}</b>
                <span>{meta.dateLabel}</span><b>{fmtDate(docDate)}</b>
                {dueDate && <><span>{meta.dueLabel}</span><b>{fmtDate(dueDate)}</b></>}
                {refVal && <><span>{meta.refLabel}</span><b>{refVal}</b></>}
              </div>
            </div>
          </div>
          <div className="xd-grow"><ItemsTable items={items} meta={meta} cfg={cfg} designTable /></div>
          {meta.priced && (
            <div className="ex-bottom">
              <div>
                {cfg.show.amountInWords && vm.total > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(vm.total)}</b></div>}
                <CommercialPaymentBlock cfg={cfg} co={co} invoice={invoice} vm={vm} docKind={docKind} docNo={docNo} designer qrSize={72} />
                {invoice.notes && <div className="sm muted" style={{ marginTop: 6 }}>{invoice.notes}</div>}
              </div>
              <div className="ex-tot"><TotalsBox vm={vm} design /></div>
            </div>
          )}
          {co?.signatureRequired !== false && (
            <div className="xd-sign">
              <div><small>{meta.signLeft}</small></div>
              <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
            </div>
          )}
        </div>
        <div className="ex-foot">{co.name} {co.gstin ? `· GSTIN: ${co.gstin}` : ""}</div>
      </div>
    );
  }

  if (cfg.layout === "x-editorial") {
    return (
      <div className="doc xd" data-layout="x-editorial" data-paper={cfg.paper} style={docVars(cfg)}>
        <div className="ed-head">
          <div>
            <div className="ed-title">{title}</div>
            <div className="ed-no">{meta.numberLabel} {docNo}</div>
          </div>
          <div className="rt">
            <div className="xd-co">{co.name}</div>
            <div className="xd-lines">{co.address}{co.gstin ? `\nGSTIN: ${co.gstin}` : ""}</div>
          </div>
        </div>
        <div className="ed-meta">
          <div><small>{meta.dateLabel}</small><b>{fmtDate(docDate)}</b></div>
          <div><small>{meta.dueLabel}</small><b>{dueDate ? fmtDate(dueDate) : "-"}</b></div>
          <div><small>{refVal ? meta.refLabel : "Terms"}</small><b>{refVal || invoice.paymentTerms || "-"}</b></div>
          <div><small>Status</small><b>{String(invoice.status || "ACTIVE").replace(/_/g, " ")}</b></div>
        </div>
        <div className="ed-parties">
          <div>
            <h5>{meta.partyHeading}</h5>
            <b>{partyName}</b>
            {partyAddress && <div className="sm xd-pre">{partyAddress}</div>}
            {partyGstin && <div className="sm"><b>{L.gstin}:</b> {partyGstin}</div>}
          </div>
          <div>
            <h5>{meta.shipHeading}</h5>
            <div className="sm xd-pre">{shipAddress || partyAddress || "-"}</div>
          </div>
        </div>
        <div className="xd-grow"><ItemsTable items={items} meta={meta} cfg={cfg} designTable /></div>
        {meta.priced && (
          <div className="ed-foot">
            <div>
              {cfg.show.amountInWords && vm.total > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(vm.total)}</b></div>}
              <CommercialPaymentBlock cfg={cfg} co={co} invoice={invoice} vm={vm} docKind={docKind} docNo={docNo} designer qrSize={70} />
              {invoice.notes && <div className="xd-terms" style={{ marginTop: 6 }}><h5>{L.notes}</h5>{invoice.notes}</div>}
            </div>
            <div>
              <TotalsBox vm={vm} design />
              <div className="ed-total"><span>Total</span><b>₹ {rs(vm.total)}</b></div>
            </div>
          </div>
        )}
        {co?.signatureRequired !== false && (
          <div className="xd-sign">
            <div><small>{meta.signLeft}</small></div>
            <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
          </div>
        )}
      </div>
    );
  }

  /* x-prism */
  return (
    <div className="doc xd" data-layout="x-prism" data-paper={cfg.paper} style={docVars(cfg)}>
      <div className="pr-top">
        <div className="xd-brand">
          {cfg.show.logo && co.logo && <img className="xd-logo" src={co.logo} alt="" onError={hide} />}
          <div><div className="xd-co">{co.name}</div><div className="xd-lines">{co.address}</div></div>
        </div>
        <div>
          <div className="t">{title}</div>
          <div className="r sm" style={{ marginTop: 6 }}>{docNo} · {fmtDate(docDate)}</div>
        </div>
      </div>
      <div className="pr-body">
        <div className="pr-strip">
          <div><small>{meta.numberLabel}</small><b>{docNo}</b></div>
          <div><small>{meta.dateLabel}</small><b>{fmtDate(docDate)}</b></div>
          <div><small>{meta.dueLabel}</small><b>{dueDate ? fmtDate(dueDate) : "-"}</b></div>
          <div><small>Status</small><b>{String(invoice.status || "CREATED").replace(/_/g, " ")}</b></div>
        </div>
        <div className="pr-parties">
          <div>
            <h5>{meta.partyHeading}</h5>
            <b>{partyName}</b>
            {partyCode && <div className="sm muted">{partyCode}</div>}
            {partyAddress && <div className="sm xd-pre">{partyAddress}</div>}
          </div>
          <div>
            <h5>{meta.shipHeading}</h5>
            <div className="sm xd-pre">{shipAddress || partyAddress || "-"}</div>
          </div>
        </div>
        <div className="xd-grow"><ItemsTable items={items} meta={meta} cfg={cfg} designTable /></div>
        {meta.priced && (
          <div className="pr-bottom">
            <div>
              {cfg.show.amountInWords && vm.total > 0 && <div className="sm"><h5>{L.inWords}</h5><b>{amountInWords(vm.total)}</b></div>}
              <CommercialPaymentBlock cfg={cfg} co={co} invoice={invoice} vm={vm} docKind={docKind} docNo={docNo} designer qrSize={72} />
              {invoice.notes && <div className="sm muted" style={{ marginTop: 6 }}>{invoice.notes}</div>}
            </div>
            <div className="pr-tot"><TotalsBox vm={vm} design /></div>
          </div>
        )}
        {co?.signatureRequired !== false && (
          <div className="xd-sign">
            <div><small>{meta.signLeft}</small></div>
            <AuthorisedSignatory co={co} forLabel={L.forCompany} signLabel={L.signatory} />
          </div>
        )}
      </div>
      <div className="pr-bar" />
    </div>
  );
}

export default function CommercialOrderTemplate({
  docKind = "salesOrder",
  invoice = {},
  templateId,
  template,
  company,
}) {
  useDocStyles();
  useDesignStyles();
  const meta = DOC_META[docKind] || DOC_META.salesOrder;
  const presets = PRESETS_BY_KIND[docKind] || SALES_ORDER_TEMPLATES;
  const cfg = resolveTemplate(presets, templateId, template);
  const tenant = getTenantCompany();
  const co = {
    ...COMPANY,
    ...tenant,
    ...company,
    bank: { ...COMPANY.bank, ...tenant.bank, ...company?.bank },
  };
  const vm = buildInvoiceVM(invoice);
  const items = Array.isArray(invoice.items) && invoice.items.length ? vm.items : [];

  const ctx = {
    docKind,
    title: cfg.title || meta.title,
    docNo: meta.getNumber(invoice) || "-",
    docDate: meta.getDate(invoice),
    dueDate: meta.getDueDate(invoice),
    refVal: meta.getRef(invoice),
    partyName: meta.getPartyName?.(invoice, co) || "-",
    partyCode: meta.getPartyCode?.(invoice, co),
    partyGstin: meta.getPartyGstin?.(invoice, co),
    partyPhone: meta.getPartyPhone?.(invoice, co),
    partyAddress: meta.getPartyAddress?.(invoice, co),
    shipAddress: meta.getShipAddress?.(invoice, co),
  };

  if (["x-aurora", "x-exec", "x-editorial", "x-prism"].includes(cfg.layout)) {
    return renderDesignerCommercial({ cfg, co, invoice, meta, items, vm, ctx });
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
        title={ctx.title}
        right={
          invoice.status && (
            <div className="sm" style={{ marginTop: 4 }}>
              <span className="chip" data-s={invoice.status}>
                {String(invoice.status).replace(/_/g, " ")}
              </span>
            </div>
          )
        }
      />

      <section className="parties">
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
          <h4>{meta.shipHeading}</h4>
          <div className="sm pre">{ctx.shipAddress || ctx.partyAddress || "-"}</div>
        </div>

        <div className="box">
          <div className="kv">
            <span>{meta.numberLabel}</span>
            <b>{ctx.docNo}</b>
            <span>{meta.dateLabel}</span>
            <b>{fmtDate(ctx.docDate)}</b>
            {ctx.dueDate && (
              <>
                <span>{meta.dueLabel}</span>
                <b>{fmtDate(ctx.dueDate)}</b>
              </>
            )}
            {ctx.refVal && (
              <>
                <span>{meta.refLabel}</span>
                <b>{ctx.refVal}</b>
              </>
            )}
            {invoice.paymentTerms && (
              <>
                <span>{L.paymentTerms}</span>
                <b>{invoice.paymentTerms}</b>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grow">
        <ItemsTable items={items} meta={meta} cfg={cfg} />
      </section>

      {meta.priced && (
        <section className="bottom">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {cfg.show.amountInWords && vm.total > 0 && (
              <div className="box sm">
                <b>{L.inWords}:</b> {amountInWords(vm.total)}
              </div>
            )}
            {(docKind === "salesQuotation" || docKind === "salesOrder") && (
              <CommercialPaymentBlock cfg={cfg} co={co} invoice={invoice} vm={vm} docKind={docKind} docNo={ctx.docNo} qrSize={cfg.paper === "A5" ? 64 : 76} />
            )}
            {(invoice.notes || invoice.deliveryTerms || invoice.termsAndConditions) && (
              <div className="box sm">
                {invoice.notes && (
                  <div>
                    <b>{L.notes}:</b> <span className="pre">{invoice.notes}</span>
                  </div>
                )}
                {invoice.deliveryTerms && (
                  <div style={{ marginTop: 4 }}>
                    <b>Delivery Terms:</b> <span className="pre">{invoice.deliveryTerms}</span>
                  </div>
                )}
                {invoice.termsAndConditions && (
                  <div style={{ marginTop: 4 }}>
                    <b>{L.terms}:</b> <span className="pre">{invoice.termsAndConditions}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="box">
            <TotalsBox vm={vm} />
          </div>
        </section>
      )}

      {!meta.priced && invoice.notes && (
        <div className="box sm">
          <b>{L.notes}:</b> <span className="pre">{invoice.notes}</span>
        </div>
      )}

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

export const SalesOrderTemplate = (props) => <CommercialOrderTemplate docKind="salesOrder" {...props} />;
export const SalesQuotationTemplate = (props) => <CommercialOrderTemplate docKind="salesQuotation" {...props} />;
export const PurchaseOrderTemplate = (props) => <CommercialOrderTemplate docKind="purchaseOrder" {...props} />;
export const PurchaseRequisitionTemplate = (props) => <CommercialOrderTemplate docKind="purchaseRequisition" {...props} />;
export const PurchaseRfqTemplate = (props) => <CommercialOrderTemplate docKind="purchaseRfq" {...props} />;
export const SupplierQuotationTemplate = (props) => <CommercialOrderTemplate docKind="supplierQuotation" {...props} />;
