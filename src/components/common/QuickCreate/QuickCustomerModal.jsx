import { useEffect, useState } from "react";
import { MapPin, User, UserPlus } from "lucide-react";
import toast from "react-hot-toast";

import api from "../../../services/api";
import BoxModal from "../Modal/BoxModal";
import Button from "../Form/Button";
import Input from "../Form/Input";
import Select from "../Form/Select";
import "./QuickCreate.css";

const INITIAL_FORM = {
  customerName: "",
  customerType: "Business",
  phone: "",
  email: "",
  gstNo: "",
  state: "",
  city: "",
  billingAddress: "",
  paymentTerms: "Due on Receipt",
};

const CUSTOMER_TYPES = [
  { value: "Business", label: "Business" },
  { value: "Individual", label: "Individual" },
];

const PAYMENT_TERMS = [
  { value: "Due on Receipt", label: "Due on Receipt" },
  { value: "Cash", label: "Cash" },
  { value: "15 Days", label: "15 Days" },
  { value: "30 Days", label: "30 Days" },
  { value: "45 Days", label: "45 Days" },
  { value: "60 Days", label: "60 Days" },
];

/**
 * Lightweight inline modal to create a Customer directly from Invoice,
 * Quotation, Sales Order, or Recurring Billing screens without leaving the form.
 */
export default function QuickCustomerModal({ isOpen, onClose, onSave }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(INITIAL_FORM);
      setSaving(false);
    }
  }, [isOpen]);

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (saving) return;
    const customerName = form.customerName.trim();
    if (customerName.length < 2) {
      toast.error("Customer name must contain at least 2 characters.");
      return;
    }

    const gstNo = form.gstNo.trim().toUpperCase();
    if (gstNo && gstNo.length !== 15) {
      toast.error("GST number must contain 15 characters.");
      return;
    }

    try {
      setSaving(true);
      const customerApi = api.customers || api.customer;
      const response = await customerApi.create({
        customerName,
        customerType: form.customerType,
        phone: form.phone.trim() || null,
        email: form.email.trim().toLowerCase() || null,
        gstNo: gstNo || null,
        state: form.state.trim() || null,
        city: form.city.trim() || null,
        billingAddress: form.billingAddress.trim() || null,
        paymentTerms: form.paymentTerms || "Due on Receipt",
        status: "Active",
      });

      const created =
        response?.data?.customer || response?.data?.data || response?.data;

      if (!created?._id) {
        throw new Error("Server did not return the created customer.");
      }

      toast.success(`${created.customerName} added!`);
      onSave?.(created);
      onClose?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to create customer",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <BoxModal
      show={isOpen}
      onClose={() => !saving && onClose?.()}
      title="Quick Add Customer"
      subtitle="Create a customer and select it immediately."
      icon={<UserPlus size={18} />}
      width="680px"
      className="quick-create-modal"
      footer={
        <>
          <span className="quick-modal-footer-hint">
            Selected automatically once saved
          </span>
          <div className="box-modal-footer-actions">
            <Button variant="secondary" disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-customer-form"
              variant="primary"
              loading={saving}
            >
              Save Customer
            </Button>
          </div>
        </>
      }
    >
      <form
        id="quick-customer-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <div className="box-modal-section">
          <div className="box-modal-section-header">
            <div className="box-modal-section-icon">
              <User size={16} />
            </div>
            <div className="box-modal-section-header-content">
              <h3>Customer Details</h3>
              <p>Basic identity and contact details</p>
            </div>
          </div>

          <div className="quick-customer-grid">
            <Input
              label="Customer Name"
              name="quickCustomerName"
              value={form.customerName}
              placeholder="e.g. Shree Enterprises"
              onChange={(e) => update("customerName", e.target.value)}
              required
            />

            <Select
              label="Customer Type"
              name="quickCustomerType"
              value={form.customerType}
              options={CUSTOMER_TYPES}
              onChange={(e) => update("customerType", e.target.value)}
            />

            <Input
              label="Phone Number"
              name="quickCustomerPhone"
              type="tel"
              inputMode="numeric"
              value={form.phone}
              placeholder="10-digit mobile number"
              onChange={(e) => update("phone", e.target.value)}
            />

            <Input
              label="Email"
              name="quickCustomerEmail"
              type="email"
              value={form.email}
              placeholder="billing@company.com"
              onChange={(e) => update("email", e.target.value)}
            />
          </div>
        </div>

        <div className="box-modal-section">
          <div className="box-modal-section-header">
            <div className="box-modal-section-icon">
              <MapPin size={16} />
            </div>
            <div className="box-modal-section-header-content">
              <h3>GST, Terms & Billing Address</h3>
              <p>Optional tax registration and address info</p>
            </div>
          </div>

          <div className="quick-customer-grid">
            <Input
              label="GSTIN"
              name="quickCustomerGst"
              value={form.gstNo}
              maxLength={15}
              placeholder="15-character GSTIN (optional)"
              onChange={(e) => update("gstNo", e.target.value.toUpperCase())}
            />

            <Select
              label="Payment Terms"
              name="quickCustomerTerms"
              value={form.paymentTerms}
              options={PAYMENT_TERMS}
              onChange={(e) => update("paymentTerms", e.target.value)}
            />

            <Input
              label="City"
              name="quickCustomerCity"
              value={form.city}
              placeholder="e.g. Bengaluru"
              onChange={(e) => update("city", e.target.value)}
            />

            <Input
              label="State"
              name="quickCustomerState"
              value={form.state}
              placeholder="e.g. Karnataka"
              onChange={(e) => update("state", e.target.value)}
            />

            <div className="quick-customer-full">
              <Input
                label="Billing Address"
                name="quickCustomerAddress"
                value={form.billingAddress}
                placeholder="Street, area, landmark (optional)"
                onChange={(e) => update("billingAddress", e.target.value)}
              />
            </div>
          </div>
        </div>
      </form>
    </BoxModal>
  );
}
