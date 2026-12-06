import { HanaLogo } from "./HanaLogo";
import { LivingHeartbeat } from "./LivingHeartbeat";
import { formatCurrency } from "../utils/currency";
import { useI18n } from "../context/I18nContext";

/**
 * Printable pharmacy receipt modal for single or multi-item completed sales transactions.
 * Uses CSS @media print rules to print only the receipt cleanly with Hana Drug Shop branding.
 */
export const ReceiptModal = ({ sale, onClose }) => {
  const { t, language } = useI18n();

  if (!sale) return null;

  const isMulti = Array.isArray(sale.items) && sale.items.length > 0;
  const lineItems = isMulti ? sale.items : [sale];

  const receiptId = String(sale._id || "").slice(-8).toUpperCase() || "POS-0001";
  const saleDate = new Date(sale.createdAt || Date.now()).toLocaleString(
    language === "am" ? "am-ET" : "en-US"
  );

  const subtotal = Number(
    lineItems
      .reduce((sum, item) => sum + Number(item.unit_price || 0) * Number(item.quantity || 1), 0)
      .toFixed(2)
  );
  const vatAmount = Number(
    lineItems
      .reduce((sum, item) => sum + (item.vatApplied ? Number(item.vat_amount || 0) : 0), 0)
      .toFixed(2)
  );
  const totalPrice = Number(
    lineItems
      .reduce(
        (sum, item) =>
          sum +
          Number(
            item.total_price ??
              Number(item.unit_price || 0) * Number(item.quantity || 1) +
                (item.vatApplied ? Number(item.vat_amount || 0) : 0)
          ),
        0
      )
      .toFixed(2)
  );
  const salesmanName = sale.salesman_id?.name || sale.salesmanName || t("common.na");

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="receipt-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sales Receipt">
      <div className="receipt-modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-modal-toolbar no-print">
          <span className="receipt-modal-toolbar-title">Official Pharmacy Receipt</span>
          <div className="receipt-modal-toolbar-actions">
            <button type="button" className="btn btn-primary" onClick={handlePrint}>
              Print Receipt
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t("settings.close") || "Close"}
            </button>
          </div>
        </div>

        <div className="printable-receipt" id="hana-printable-receipt">
          <div className="printable-receipt__header">
            <HanaLogo variant="full" surface="light" size="md" subtitleText="DRUG SHOP" />
            <div className="printable-receipt__meta">
              <span className="printable-receipt__badge">OFFICIAL RECEIPT</span>
              <span className="printable-receipt__id">#{receiptId}</span>
            </div>
          </div>

          <div className="printable-receipt__divider" />

          <div className="printable-receipt__info-grid">
            <div>
              <span className="printable-receipt__label">Date &amp; Time</span>
              <strong>{saleDate}</strong>
            </div>
            <div>
              <span className="printable-receipt__label">Served By</span>
              <strong>{salesmanName}</strong>
            </div>
            <div>
              <span className="printable-receipt__label">Payment / VAT</span>
              <strong>{vatAmount > 0 || sale.vatApplied ? "With VAT (15%)" : "Standard (No VAT)"}</strong>
            </div>
            <div>
              <span className="printable-receipt__label">Status</span>
              <strong>{sale.status === "returned_by_admin" ? "Returned" : "Completed"}</strong>
            </div>
          </div>

          <table className="printable-receipt__table">
            <thead>
              <tr>
                <th>Item</th>
                <th style={{ textAlign: "center" }}>Qty</th>
                <th style={{ textAlign: "right" }}>Unit Price</th>
                <th style={{ textAlign: "right" }}>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {lineItems.map((item, idx) => {
                const uPrice = Number(item.unit_price || 0);
                const q = Number(item.quantity || 1);
                const lineSub = Number((uPrice * q).toFixed(2));
                return (
                  <tr key={item._id || idx}>
                    <td>{item.product_name}</td>
                    <td style={{ textAlign: "center" }}>{q}</td>
                    <td style={{ textAlign: "right" }}>{formatCurrency(uPrice)}</td>
                    <td style={{ textAlign: "right" }}>{formatCurrency(lineSub)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="printable-receipt__totals">
            <div className="printable-receipt__total-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {(vatAmount > 0 || sale.vatApplied) && (
              <div className="printable-receipt__total-row">
                <span>VAT (15%)</span>
                <span>{formatCurrency(vatAmount)}</span>
              </div>
            )}
            <div className="printable-receipt__total-row printable-receipt__total-row--grand">
              <span>Total Paid</span>
              <span>{formatCurrency(totalPrice)}</span>
            </div>
          </div>

          <div className="printable-receipt__footer">
            <LivingHeartbeat size="mini" className="printable-receipt__hb no-print" />
            <p className="printable-receipt__thanks">Thank you for choosing Hana Drug Shop</p>
            <p className="printable-receipt__sub">Trusted Pharmacy &amp; Healthcare Services</p>
          </div>
        </div>
      </div>
    </div>
  );
};
