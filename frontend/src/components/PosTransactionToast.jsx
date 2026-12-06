import { useEffect } from "react";
import { createPortal } from "react-dom";
import { formatCurrency } from "../utils/currency";

/**
 * Viewport-level POS transaction confirmation & error banner rendered via React Portal
 * directly into document.body so it stays immediately visible regardless of page or cart scroll.
 */
export const PosTransactionToast = ({ toast, onDismiss, onPrintReceipt }) => {
  useEffect(() => {
    if (!toast) return undefined;
    const duration = toast.type === "success" ? 7000 : 8000;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [toast?.id, onDismiss]);

  if (!toast || typeof document === "undefined") return null;

  const isSuccess = toast.type === "success";

  return createPortal(
    <div className="pos-tx-toast-portal" aria-live={isSuccess ? "polite" : "assertive"}>
      <div
        key={toast.id}
        className={`pos-tx-toast ${isSuccess ? "pos-tx-toast--success" : "pos-tx-toast--error"}`}
        role={isSuccess ? "status" : "alert"}
      >
        <div className="pos-tx-toast__icon" aria-hidden="true">
          {isSuccess ? (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="8.5 12.5 11 15 16 9.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12.5" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          )}
        </div>

        <div className="pos-tx-toast__body">
          <div className="pos-tx-toast__head">
            <strong className="pos-tx-toast__title">
              {toast.title || (isSuccess ? "Sale Completed Successfully!" : "Transaction Failed")}
            </strong>
            <button
              type="button"
              className="pos-tx-toast__close"
              onClick={onDismiss}
              aria-label="Close notification"
              title="Close"
            >
              ×
            </button>
          </div>

          {isSuccess ? (
            <>
              {toast.itemSummary && (
                <div className="pos-tx-toast__subtitle">{toast.itemSummary}</div>
              )}

              <div className="pos-tx-toast__meta-grid">
                <div className="pos-tx-toast__meta-chip">
                  <span>Receipt</span>
                  <strong>#{toast.receiptId || "POS-0001"}</strong>
                </div>
                <div className="pos-tx-toast__meta-chip">
                  <span>Total Paid</span>
                  <strong>{formatCurrency(toast.totalPaid ?? 0)}</strong>
                </div>
                <div className="pos-tx-toast__meta-chip">
                  <span>Payment Status</span>
                  <strong>{toast.paymentStatus || "Paid"}</strong>
                </div>
                <div className="pos-tx-toast__meta-chip">
                  <span>Date &amp; Time</span>
                  <strong>{toast.timestamp}</strong>
                </div>
              </div>

              {toast.saleBundle && typeof onPrintReceipt === "function" && (
                <div className="pos-tx-toast__actions">
                  <button
                    type="button"
                    className="pos-tx-toast__receipt-btn"
                    onClick={() => onPrintReceipt(toast.saleBundle)}
                  >
                    Print / View Receipt #{toast.receiptId || "POS"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="pos-tx-toast__error-msg">{toast.message}</div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
