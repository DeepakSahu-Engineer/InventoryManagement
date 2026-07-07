import { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  X,
  CreditCard,
  AlertCircle
} from 'lucide-react';

interface PartyManagerProps {
  suppliers: any[];
  customers: any[];
  onRefresh: () => void;
  user: any;
}

export default function PartyManager({
  suppliers,
  customers,
  onRefresh,
  user
}: PartyManagerProps) {
  const [activeSubTab, setActiveSubTab] = useState<'customers' | 'suppliers'>('customers');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modals state
  const [showAddPartyModal, setShowAddPartyModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedParty, setSelectedParty] = useState<any>(null);
  const [partyLedger, setPartyLedger] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Form states - Add Party
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyEmail, setPartyEmail] = useState('');
  const [partyAddress, setPartyAddress] = useState('');

  // Form states - Payment Record
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().substring(0, 10));

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Retrieve Ledger history for selected customer/supplier when clicked
  const fetchPartyLedger = async (party: any) => {
    setSelectedParty(party);
    setLoadingLedger(true);
    try {
      const response = await fetch(`http://localhost:5000/api/ledger/party/${party.id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to fetch ledger statement');
      setPartyLedger(data);
    } catch (err) {
      console.error(err);
      setPartyLedger([]);
    } finally {
      setLoadingLedger(false);
    }
  };

  useEffect(() => {
    if (selectedParty) {
      // Re-fetch ledger if refresh occurs
      const currentList = activeSubTab === 'customers' ? customers : suppliers;
      const updatedParty = currentList.find(p => p.id === selectedParty.id);
      if (updatedParty) {
        fetchPartyLedger(updatedParty);
      }
    }
  }, [suppliers, customers]);

  const activeList = activeSubTab === 'customers' ? customers : suppliers;

  const filteredParties = activeList.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone.includes(searchTerm) ||
    p.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Create Party
  const handleAddParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName) {
      setError('Name is required.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const endpoint = activeSubTab === 'customers' ? '/api/customers' : '/api/suppliers';
      const response = await fetch(`http://localhost:5000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: partyName,
          phone: partyPhone,
          email: partyEmail,
          address: partyAddress
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create entry');

      setPartyName('');
      setPartyPhone('');
      setPartyEmail('');
      setPartyAddress('');
      setShowAddPartyModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Record Payment/Receipt
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payAmount || Number(payAmount) <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const txType = activeSubTab === 'customers' ? 'RECEIPT' : 'PAYMENT';
      const response = await fetch('http://localhost:5000/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partyId: selectedParty.id,
          partyType: activeSubTab === 'customers' ? 'customer' : 'supplier',
          amount: payAmount,
          type: txType,
          notes: payNotes,
          date: new Date(payDate).toISOString(),
          performedBy: user?.name
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to submit payment');

      setPayAmount('');
      setPayNotes('');
      setShowPaymentModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (val: number) => {
    const isRupee = user?.currency === 'INR';
    return new Intl.NumberFormat(isRupee ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: isRupee ? 'INR' : 'USD'
    }).format(val);
  };

  return (
    <div style={styles.container} className="animate-fade-in">
      {/* Sub Tabs Selection (Supplier vs Customer) */}
      <div style={styles.tabRow}>
        <button
          onClick={() => {
            setActiveSubTab('customers');
            setSelectedParty(null);
            setSearchTerm('');
          }}
          style={{
            ...styles.subTabBtn,
            borderBottom: activeSubTab === 'customers' ? '3px solid var(--primary)' : '3px solid transparent',
            color: activeSubTab === 'customers' ? 'var(--primary)' : 'var(--text-secondary)'
          }}
        >
          Customers (Accounts Receivable)
        </button>
        <button
          onClick={() => {
            setActiveSubTab('suppliers');
            setSelectedParty(null);
            setSearchTerm('');
          }}
          style={{
            ...styles.subTabBtn,
            borderBottom: activeSubTab === 'suppliers' ? '3px solid var(--primary)' : '3px solid transparent',
            color: activeSubTab === 'suppliers' ? 'var(--primary)' : 'var(--text-secondary)'
          }}
        >
          Suppliers (Accounts Payable)
        </button>
      </div>

      <div style={styles.splitLayout} className="split-layout-responsive">
        {/* Left Side: Directory Grid */}
        <div style={styles.directoryCol}>
          {/* Action Header */}
          <div style={styles.actionHeader} className="glass-panel">
            <div style={styles.searchBox}>
              <Search size={16} color="var(--text-secondary)" style={styles.searchIcon} />
              <input
                type="text"
                placeholder={`Search ${activeSubTab}...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '36px' }}
              />
            </div>
            <button onClick={() => setShowAddPartyModal(true)} className="btn btn-primary" style={{ padding: '8px 14px', fontSize: '13px' }}>
              <Plus size={14} />
              <span>New {activeSubTab === 'customers' ? 'Customer' : 'Supplier'}</span>
            </button>
          </div>

          {/* List display */}
          <div style={styles.partyList}>
            {filteredParties.length === 0 ? (
              <div style={styles.emptyState}>No registered {activeSubTab} found.</div>
            ) : (
              filteredParties.map((party) => {
                const isActive = selectedParty?.id === party.id;
                const outstandingLabel = activeSubTab === 'customers' ? 'Outstanding Receivable' : 'Outstanding Payable';
                const hasBalance = party.balance > 0;
                
                return (
                  <div
                    key={party.id}
                    onClick={() => fetchPartyLedger(party)}
                    className="glass-panel"
                    style={{
                      ...styles.partyCard,
                      border: isActive ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
                      background: isActive ? 'var(--primary-glow)' : 'var(--glass-bg)'
                    }}
                  >
                    <div style={styles.cardInfo}>
                      <h4 style={{ fontWeight: '700' }}>{party.name}</h4>
                      <div style={styles.cardContacts}>
                        {party.phone && (
                          <div style={styles.contactItem}>
                            <Phone size={12} color="var(--text-muted)" />
                            <span>{party.phone}</span>
                          </div>
                        )}
                        {party.email && (
                          <div style={styles.contactItem}>
                            <Mail size={12} color="var(--text-muted)" />
                            <span>{party.email}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={styles.cardBalanceBox}>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {outstandingLabel}
                      </span>
                      <span style={{
                        fontSize: '16px',
                        fontWeight: '700',
                        color: hasBalance ? (activeSubTab === 'customers' ? 'var(--success)' : 'var(--danger)') : 'var(--text-primary)'
                      }}>
                        {formatCurrency(party.balance)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Ledger Statement & Payment Drawer */}
        <div style={styles.statementCol}>
          {selectedParty ? (
            <div className="glass-panel" style={styles.statementCard}>
              <div style={styles.statementHeader}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: '700' }}>{selectedParty.name}</h3>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Statement & Ledger Summary
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => setShowPaymentModal(true)}
                    className={`btn ${activeSubTab === 'customers' ? 'btn-success' : 'btn-danger'}`}
                    style={{ padding: '8px 12px', fontSize: '12px' }}
                  >
                    <CreditCard size={14} />
                    <span>{activeSubTab === 'customers' ? 'Record Receipt' : 'Record Payment'}</span>
                  </button>
                </div>
              </div>

              {/* Party Profile Summary */}
              <div style={styles.profileSummaryRow}>
                {selectedParty.address && (
                  <div style={styles.summaryMetaItem}>
                    <MapPin size={14} color="var(--text-secondary)" />
                    <span>{selectedParty.address}</span>
                  </div>
                )}
                <div style={styles.summaryMetaItem}>
                  <DollarSign size={14} color="var(--text-secondary)" />
                  <span>
                    Current Balance:{' '}
                    <b>
                      {formatCurrency(selectedParty.balance)}{' '}
                      {selectedParty.balance > 0 ? (activeSubTab === 'customers' ? '(Receivable)' : '(Payable)') : ''}
                    </b>
                  </span>
                </div>
              </div>

              {/* Detailed Ledger Transactions for Party */}
              <h4 style={styles.ledgerSectionTitle}>Transaction Ledger List</h4>
              <div className="table-container" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                {loadingLedger ? (
                  <div style={styles.loadingContainer}>Loading Ledger History...</div>
                ) : partyLedger.length === 0 ? (
                  <div style={styles.emptyState}>No ledger transaction entries found for this party.</div>
                ) : (
                  <table className="custom-table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Debit (Receivable +)</th>
                        <th>Credit (Payable +)</th>
                        <th>Balance After</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {partyLedger.map((entry) => (
                        <tr key={entry.id}>
                          <td>{new Date(entry.date).toLocaleDateString()}</td>
                          <td>
                            <span className={`badge ${
                              entry.transactionType === 'SALE' || entry.transactionType === 'RECEIPT' ? 'badge-success' : 'badge-danger'
                            }`} style={{ fontSize: '10px' }}>
                              {entry.transactionType}
                            </span>
                          </td>
                          <td style={{ color: entry.type === 'debit' ? 'var(--success)' : 'inherit', fontWeight: entry.type === 'debit' ? '600' : 'normal' }}>
                            {entry.type === 'debit' ? `+${formatCurrency(entry.amount)}` : '-'}
                          </td>
                          <td style={{ color: entry.type === 'credit' ? 'var(--danger)' : 'inherit', fontWeight: entry.type === 'credit' ? '600' : 'normal' }}>
                            {entry.type === 'credit' ? `+${formatCurrency(entry.amount)}` : '-'}
                          </td>
                          <td style={{ fontWeight: '600' }}>{formatCurrency(entry.balanceAfter)}</td>
                          <td style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{entry.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-panel" style={styles.noSelectionCard}>
              <Users size={48} color="var(--text-muted)" style={{ marginBottom: '14px' }} />
              <h3>Select a {activeSubTab === 'customers' ? 'Customer' : 'Supplier'}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', maxWidth: '300px', marginTop: '6px' }}>
                Select profile details to view invoices, payments, historical cash receipts, and current account ledgers.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal - Add Supplier / Customer */}
      {showAddPartyModal && (
        <div style={styles.modalOverlay} onClick={() => setShowAddPartyModal(false)}>
          <div style={styles.modalContent} className="glass-panel" onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h4 style={{ fontWeight: '700', margin: 0 }}>Register {activeSubTab === 'customers' ? 'New Customer' : 'New Supplier'}</h4>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Performed by: <strong>{user?.name}</strong>
                </span>
              </div>
              <button onClick={() => setShowAddPartyModal(false)} style={styles.closeModalBtn}>
                <X size={18} color="var(--text-secondary)" />
              </button>
            </div>

            {error && (
              <div style={styles.modalError}>
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAddParty} style={styles.modalForm}>
              <div className="form-group">
                <label>Company / Contact Name *</label>
                <input
                  type="text"
                  required
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="e.g. John Doe, Apex Distributors"
                  className="form-input"
                />
              </div>

              <div style={styles.formGrid}>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    value={partyPhone}
                    onChange={(e) => setPartyPhone(e.target.value)}
                    placeholder="+919999988888"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    value={partyEmail}
                    onChange={(e) => setPartyEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Billing / Shipping Address</label>
                <input
                  type="text"
                  value={partyAddress}
                  onChange={(e) => setPartyAddress(e.target.value)}
                  placeholder="Street, City, State, ZIP"
                  className="form-input"
                />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowAddPartyModal(false)} className="btn btn-outline">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  Register Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Record Payment / Receipt */}
      {showPaymentModal && selectedParty && (
        <div style={styles.modalOverlay} onClick={() => setShowPaymentModal(false)}>
          <div style={styles.modalContent} className="glass-panel" onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h4 style={{ fontWeight: '700', margin: 0 }}>
                  {activeSubTab === 'customers' ? 'Record Customer Receipt' : 'Record Supplier Payment'}
                </h4>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Performed by: <strong>{user?.name}</strong>
                </span>
              </div>
              <button onClick={() => setShowPaymentModal(false)} style={styles.closeModalBtn}>
                <X size={18} color="var(--text-secondary)" />
              </button>
            </div>

            {error && (
              <div style={styles.modalError}>
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <div style={styles.balanceSummaryBanner} className="glass-panel">
              <span>Account Party: <b>{selectedParty.name}</b></span>
              <span>Oustanding Balance: <b>{formatCurrency(selectedParty.balance)}</b></span>
            </div>

            <form onSubmit={handleRecordPayment} style={styles.modalForm}>
              <div style={styles.formGrid}>
                <div className="form-group">
                  <label>Payment Amount ({user?.currency === 'USD' ? '$' : '₹'}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Payment Description / Reference</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder={
                    activeSubTab === 'customers' 
                      ? 'e.g. Paid cash, Check #948, Bank Transfer' 
                      : 'e.g. Cleared invoice B-201, Partial cash payment'
                  }
                  className="form-input"
                />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowPaymentModal(false)} className="btn btn-outline">
                  Cancel
                </button>
                <button type="submit" className={`btn ${activeSubTab === 'customers' ? 'btn-success' : 'btn-danger'}`} disabled={isSubmitting}>
                  Record {activeSubTab === 'customers' ? 'Receipt' : 'Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  tabRow: {
    display: 'flex',
    gap: '20px',
    borderBottom: '1px solid var(--border-color)',
    marginBottom: '20px',
  },
  subTabBtn: {
    background: 'none',
    border: 'none',
    padding: '12px 6px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  splitLayout: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 1.8fr',
    gap: '20px',
    alignItems: 'start',
  },
  directoryCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  actionHeader: {
    padding: '14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
  },
  searchBox: {
    position: 'relative',
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
  },
  partyList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  partyCard: {
    padding: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
    borderRadius: '12px',
    transition: 'all 0.2s ease',
  },
  cardInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  cardContacts: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  contactItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '11px',
    color: 'var(--text-secondary)',
  },
  cardBalanceBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '2px',
  },
  statementCol: {},
  statementCard: {
    padding: '24px',
  },
  statementHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '14px',
    marginBottom: '16px',
  },
  profileSummaryRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    paddingBottom: '16px',
    borderBottom: '1px solid var(--border-color)',
    marginBottom: '20px',
    fontSize: '13px',
    color: 'var(--text-secondary)',
  },
  summaryMetaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  ledgerSectionTitle: {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: 'var(--text-secondary)',
  },
  noSelectionCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '60px 20px',
    minHeight: '300px',
  },
  emptyState: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '13px',
  },
  loadingContainer: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-secondary)',
    fontSize: '13px',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.65)',
    backdropFilter: 'blur(5px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    padding: '16px',
  },
  modalContent: {
    width: '100%',
    maxWidth: '520px',
    padding: '24px',
    borderRadius: '16px',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '14px',
    marginBottom: '20px',
  },
  closeModalBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
  },
  modalError: {
    background: 'var(--danger-glow)',
    border: '1px solid var(--danger)',
    color: 'var(--danger)',
    padding: '10px 14px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px',
    fontSize: '13px',
  },
  balanceSummaryBanner: {
    padding: '12px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    marginBottom: '16px',
    background: 'rgba(0, 0, 0, 0.15)',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
  },
  modalFooter: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px',
    marginTop: '20px',
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
  },
};
