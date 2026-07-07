import { useState } from 'react';
import { X, Printer, Trash2 } from 'lucide-react';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: any; // Enriched transaction details
  storeName?: string;
  user?: any;
  onDiscardTransaction?: (txId: string) => Promise<void>;
}

export default function InvoiceModal({
  isOpen,
  onClose,
  transaction,
  storeName = 'ShopPulse',
  user,
  onDiscardTransaction
}: InvoiceModalProps) {
  const checkIsOwner = (u: any) => {
    if (!u) return false;
    if (u.isOwner === true) return true;
    if (u.id === 'usr_admin') return true;
    if (u.isOwner === undefined && !u.permissions) return true;
    return false;
  };

  const hasPermission = (u: any, key: 'hardReset' | 'deleteBill' | 'addUser') => {
    if (!u) return false;
    if (checkIsOwner(u)) return true;
    return !!u.permissions?.[key];
  };

  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  if (!isOpen || !transaction) return null;

  const invoiceTotal = transaction.totalPrice || transaction.amount || 0;
  const totalGst = transaction.cartItems && transaction.cartItems.length > 0
    ? transaction.cartItems.reduce((sum: number, c: any) => {
        const itemTotal = c.unitSize && c.unitSize > 1 ? (c.quantity / c.unitSize) * c.unitPrice : c.quantity * c.unitPrice;
        const gstPercent = c.gstPercent || 0;
        return sum + itemTotal * (gstPercent / (100 + gstPercent));
      }, 0)
    : (transaction.gstPercent ? invoiceTotal * (transaction.gstPercent / (100 + transaction.gstPercent)) : 0);

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number) => {
    const isRupee = user?.currency === 'INR';
    return new Intl.NumberFormat(isRupee ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: isRupee ? 'INR' : 'USD'
    }).format(val);
  };

  const isSale = transaction.type === 'OUT' || transaction.transactionType === 'SALE';
  const method = transaction.paymentMethod || 'CREDIT';
  const displayId = transaction.id.substring(3).toUpperCase();
  const txDate = new Date(transaction.date || transaction.createdAt);

  return (
    <div style={styles.overlay} className="invoice-modal-overlay" onClick={onClose}>
      <div style={styles.modalContent} className="glass-panel animate-fade-in print-area" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header (Hidden on print) */}
        <div style={styles.modalHeader} className="no-print">
          <h3 style={{ fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>{isSale ? 'Customer Invoice' : 'Supplier Bill'}</span>
            <span className={`badge ${method === 'CASH' ? 'badge-success' : 'badge-info'}`} style={{ fontSize: '11px', textTransform: 'uppercase' }}>
              {method}
            </span>
          </h3>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {onDiscardTransaction && hasPermission(user, 'deleteBill') && (
              <button 
                onClick={() => setIsConfirmingDiscard(true)} 
                className="btn btn-outline" 
                style={{ ...styles.actionBtn, borderColor: 'var(--danger)', color: 'var(--danger)' }}
              >
                <Trash2 size={14} />
                <span>Discard</span>
              </button>
            )}
            <button onClick={handlePrint} className="btn btn-outline" style={styles.actionBtn}>
              <Printer size={15} />
              <span>Print</span>
            </button>
            <button onClick={onClose} style={styles.closeBtn}>
              <X size={18} color="var(--text-secondary)" />
            </button>
          </div>
        </div>

        {/* Custom Confirmation Dialog for Discarding inside modal */}
        {isConfirmingDiscard && (
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            borderRadius: '16px',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            color: '#ffffff'
          }} className="no-print animate-fade-in">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '380px', textAlign: 'center' }}>
              <div style={{
                width: '48px', height: '48px', borderRadius: '12px',
                background: 'rgba(239, 68, 68, 0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto'
              }}>
                <Trash2 size={24} color="var(--danger)" />
              </div>
              <h4 style={{ fontWeight: '750', fontSize: '17px', margin: 0 }}>Discard Generated Transaction?</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: '1.5' }}>
                You are about to roll back and permanently delete transaction <strong>#{displayId}</strong>.
                This will automatically revert stock quantities and accounts balance adjustments. This action cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '4px' }}>
                <button 
                  className="btn btn-secondary" 
                  onClick={() => setIsConfirmingDiscard(false)}
                  disabled={discarding}
                  style={{ flexGrow: 1 }}
                >
                  Cancel
                </button>
                <button 
                  className="btn btn-danger" 
                  onClick={async () => {
                    if (onDiscardTransaction) {
                      setDiscarding(true);
                      try {
                        await onDiscardTransaction(transaction.id || transaction.referenceId);
                        setIsConfirmingDiscard(false);
                      } catch (err) {
                        console.error(err);
                      } finally {
                        setDiscarding(false);
                      }
                    }
                  }}
                  disabled={discarding}
                  style={{ flexGrow: 1, background: 'var(--danger-gradient)' }}
                >
                  {discarding ? 'Discarding...' : '🗑️ Yes, Discard'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Printable Receipt Paper Container */}
        <div style={styles.receiptContainer}>
          {/* Brand Header */}
          <div style={styles.brandHeader}>
            <h2 style={styles.brandTitle}>{storeName}</h2>
            <p style={styles.brandSubtitle}>Inventory Hub & Retail Ledger</p>
            <div style={styles.dividerDotted}></div>
          </div>

          {/* Metadata Grid */}
          <div style={styles.metaGrid}>
            <div style={styles.metaCol}>
              <p style={styles.metaLabel}>{isSale ? 'INVOICE NO:' : 'BILL NO:'}</p>
              <p style={styles.metaValue}>#{displayId}</p>
            </div>
            <div style={styles.metaCol}>
              <p style={styles.metaLabel}>DATE & TIME:</p>
              <p style={styles.metaValue}>
                {txDate.toLocaleDateString()} {txDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div style={styles.metaCol}>
              <p style={styles.metaLabel}>PAYMENT METHOD:</p>
              <p style={{ ...styles.metaValue, fontWeight: '700', color: method === 'CASH' ? 'var(--success)' : 'var(--primary)' }}>
                {method === 'CASH' ? '💵 CASH BILL' : '💳 CREDIT (ON ACCOUNT)'}
              </p>
            </div>
            <div style={styles.metaCol}>
              <p style={styles.metaLabel}>OPERATOR:</p>
              <p style={{ ...styles.metaValue, textTransform: 'uppercase' }}>
                {transaction.performedBy || user?.name || 'System'}
              </p>
            </div>
          </div>

          <div style={styles.dividerDotted}></div>

          {/* Parties involved */}
          <div style={styles.partiesRow}>
            <div style={styles.partyBox}>
              <p style={styles.partyLabel}>{isSale ? 'Billed To (Customer):' : 'Received From (Supplier):'}</p>
              <p style={styles.partyName}>
                {transaction.partyName && transaction.partyName !== 'Direct Adjustment' 
                  ? transaction.partyName 
                  : 'Cash Counter / Walk-in'}
              </p>
              {transaction.partyId && (
                <p style={styles.partyIdSub}>Account ID: {transaction.partyId.substring(4).toUpperCase()}</p>
              )}
            </div>
          </div>

          <div style={styles.dividerSolid}></div>

          {/* Invoice Item Details Table */}
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Item Description</th>
                  <th style={{ ...styles.th, textAlign: 'center' }}>Qty</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Price/Unit</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {transaction.cartItems && transaction.cartItems.length > 0 ? (
                  transaction.cartItems.map((cItem: any) => {
                    const isPack = cItem.unitSize && cItem.unitSize > 1;
                    const displayedQty = isPack ? cItem.quantity / cItem.unitSize : cItem.quantity;
                    const formattedQty = isPack 
                      ? `${displayedQty % 1 === 0 ? displayedQty.toString() : displayedQty.toFixed(5).replace(/\.?0+$/, '')} Pack(s)` 
                      : cItem.quantity;
                    const itemTotal = isPack 
                      ? (cItem.quantity / cItem.unitSize) * cItem.unitPrice 
                      : cItem.quantity * cItem.unitPrice;
                    return (
                      <tr key={cItem.id}>
                        <td style={styles.td}>
                          <p style={{ fontWeight: '600' }}>{cItem.name}</p>
                          <code style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{cItem.sku}</code>
                          {isPack && (
                            <span style={{ display: 'block', fontSize: '9px', color: 'var(--text-secondary)' }}>
                              Unit size: {cItem.unitSize} tabs/pack
                            </span>
                          )}
                          {Number(cItem.freeQty) > 0 && (
                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--success)' }}>
                              Free Qty: {cItem.freeQty}
                            </span>
                          )}
                          {Number(cItem.schemePercent) > 0 && (
                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--primary)' }}>
                              Scheme: {cItem.schemePercent}%
                            </span>
                          )}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center', fontWeight: '600' }}>
                          {formattedQty}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right' }}>
                          {formatCurrency(cItem.unitPrice)}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right', fontWeight: '700' }}>
                          {formatCurrency(itemTotal)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  (() => {
                    const isPack = transaction.unitSize && transaction.unitSize > 1;
                    const displayedQty = isPack ? transaction.quantity / transaction.unitSize : transaction.quantity || 1;
                    const formattedQty = isPack 
                      ? `${displayedQty % 1 === 0 ? displayedQty.toString() : displayedQty.toFixed(5).replace(/\.?0+$/, '')} Pack(s)` 
                      : displayedQty;
                    const displayedPrice = transaction.unitPrice || transaction.amount;
                    const displayedTotal = transaction.totalPrice || transaction.amount;
                    return (
                      <tr>
                        <td style={styles.td}>
                          <p style={{ fontWeight: '600' }}>{transaction.itemName || 'Product Item'}</p>
                          <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {transaction.description?.includes('Bought') || transaction.description?.includes('Sold')
                              ? 'Catalog Inventory Sync'
                              : transaction.description || 'Stock Ledger transaction'}
                          </p>
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center', fontWeight: '600' }}>
                          {formattedQty}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right' }}>
                          {formatCurrency(displayedPrice)}
                        </td>
                        <td style={{ ...styles.td, textAlign: 'right', fontWeight: '700' }}>
                          {formatCurrency(displayedTotal)}
                        </td>
                      </tr>
                    );
                  })()
                )}
              </tbody>
            </table>
          </div>

          <div style={styles.dividerSolid}></div>

          {/* Totals Section */}
          <div style={styles.totalBlock}>
            <div style={styles.totalRow}>
              <span>Subtotal:</span>
              <span>{formatCurrency(invoiceTotal)}</span>
            </div>
            <div style={styles.totalRow}>
              <span>Taxable Value (Before GST):</span>
              <span>{formatCurrency(invoiceTotal - totalGst)}</span>
            </div>
            <div style={styles.totalRow}>
              <span>CGST:</span>
              <span>{formatCurrency(totalGst / 2)}</span>
            </div>
            <div style={styles.totalRow}>
              <span>SGST:</span>
              <span>{formatCurrency(totalGst / 2)}</span>
            </div>
            <div style={styles.dividerDotted}></div>
            <div style={{ ...styles.totalRow, fontSize: '18px', fontWeight: '700' }}>
              <span>GRAND TOTAL:</span>
              <span>{formatCurrency(invoiceTotal)}</span>
            </div>
          </div>

          {transaction.notes && (
            <>
              <div style={styles.dividerDotted}></div>
              <div style={styles.notesBox}>
                <p style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                  Notes & References:
                </p>
                <p style={{ fontSize: '12px', marginTop: '4px', fontStyle: 'italic' }}>
                  {transaction.notes}
                </p>
              </div>
            </>
          )}

          {/* Receipt Footer */}
          <div style={styles.receiptFooter}>
            <div style={styles.dividerDotted}></div>
            <p style={{ fontWeight: '600', fontSize: '13px' }}>Thank you for your business!</p>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              System Generated Receipt • Local Ledger Store Engine
            </p>
          </div>
        </div>
      </div>

      {/* Printing Styles injection */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
            background: #ffffff !important;
            color: #000000 !important;
          }
          .print-area, .print-area * {
            visibility: visible;
          }
          .print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print, .no-print * {
            display: none !important;
          }
          .invoice-modal-overlay {
            background: white !important;
            position: absolute !important;
            overflow: visible !important;
            height: auto !important;
          }
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.75)',
    backdropFilter: 'blur(5px)',
    zIndex: 200,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
  },
  modalContent: {
    width: '100%',
    maxWidth: '520px',
    maxHeight: '90vh',
    background: 'var(--bg-surface-solid)',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: 'var(--shadow-lg)',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '16px',
    marginBottom: '20px',
    flexShrink: 0,
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '6px'
  },
  actionBtn: {
    padding: '6px 12px',
    fontSize: '13px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '32px'
  },
  receiptContainer: {
    display: 'flex',
    flexDirection: 'column',
  },
  brandHeader: {
    textAlign: 'center',
    marginBottom: '16px'
  },
  brandTitle: {
    fontSize: '22px',
    fontWeight: '700',
    letterSpacing: '-0.02em'
  },
  brandSubtitle: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    marginTop: '2px'
  },
  dividerDotted: {
    borderTop: '2px dashed var(--border-color)',
    height: '0px',
    margin: '16px 0'
  },
  dividerSolid: {
    borderTop: '1px solid var(--border-color)',
    height: '0px',
    margin: '16px 0'
  },
  metaGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    fontSize: '12px'
  },
  metaCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  metaLabel: {
    fontWeight: '550',
    color: 'var(--text-muted)'
  },
  metaValue: {
    fontWeight: '600'
  },
  partiesRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    fontSize: '12px'
  },
  partyBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  partyLabel: {
    color: 'var(--text-muted)',
    fontWeight: '550'
  },
  partyName: {
    fontSize: '14px',
    fontWeight: '700'
  },
  partyIdSub: {
    color: 'var(--text-secondary)',
    fontSize: '10px'
  },
  tableWrapper: {
    width: '100%',
    overflowX: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '13px'
  },
  th: {
    color: 'var(--text-secondary)',
    fontWeight: '600',
    paddingBottom: '8px',
    borderBottom: '1px solid var(--border-color)'
  },
  td: {
    padding: '12px 0',
    verticalAlign: 'top',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)'
  },
  totalBlock: {
    alignSelf: 'flex-end',
    width: '100%',
    maxWidth: '260px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px',
    marginLeft: 'auto'
  },
  totalRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontWeight: '550'
  },
  notesBox: {
    background: 'rgba(0, 0, 0, 0.1)',
    border: '1px solid var(--border-color)',
    padding: '12px',
    borderRadius: '8px',
    fontSize: '12px'
  },
  receiptFooter: {
    textAlign: 'center',
    marginTop: '20px'
  }
};
