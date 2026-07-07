import { useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  Search,
  Calendar
} from 'lucide-react';

interface LedgerManagerProps {
  stats: {
    totalStockValue: number;
    totalReceivables: number;
    totalPayables: number;
    cashIn: number;
    cashOut: number;
    cashBalance: number;
  };
  ledger: any[];
  onShowInvoice: (refId: string | null, entry: any) => void;
  user: any;
}

export default function LedgerManager({
  stats,
  ledger,
  onShowInvoice,
  user
}: LedgerManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMode, setPaymentMode] = useState('All');
  const [txCategory, setTxCategory] = useState('All');

  // Filter Ledger Entries
  const filteredLedger = ledger.filter(entry => {
    // Search matching
    const matchesSearch = entry.partyName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          entry.description?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Date range matching
    let matchesDate = true;
    if (entry.date) {
      const entryTime = new Date(entry.date).getTime();
      if (startDate) {
        const startVal = new Date(startDate + "T00:00:00").getTime();
        if (entryTime < startVal) matchesDate = false;
      }
      if (endDate) {
        const endVal = new Date(endDate + "T23:59:59").getTime();
        if (entryTime > endVal) matchesDate = false;
      }
    }

    // Payment Mode matching
    let matchesPayment = true;
    if (paymentMode !== 'All') {
      const isCash = entry.paymentMethod === 'CASH' || entry.transactionType === 'RECEIPT' || entry.transactionType === 'PAYMENT';
      if (paymentMode === 'Cash' && !isCash) matchesPayment = false;
      if (paymentMode === 'Credit' && isCash) matchesPayment = false;
    }

    // Transaction Category matching
    let matchesCategory = true;
    if (txCategory !== 'All') {
      if (txCategory === 'Sale' && entry.transactionType !== 'SALE' && entry.transactionType !== 'RECEIPT') matchesCategory = false;
      if (txCategory === 'Purchase' && entry.transactionType !== 'PURCHASE' && entry.transactionType !== 'PAYMENT') matchesCategory = false;
    }

    return matchesSearch && matchesDate && matchesPayment && matchesCategory;
  });

  const formatCurrency = (val: number) => {
    const isRupee = user?.currency === 'INR';
    return new Intl.NumberFormat(isRupee ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: isRupee ? 'INR' : 'USD'
    }).format(val);
  };

  const totalDebitShown = filteredLedger.reduce((sum, e) => sum + (e.type === 'debit' ? e.amount : 0), 0);
  const totalCreditShown = filteredLedger.reduce((sum, e) => sum + (e.type === 'credit' ? e.amount : 0), 0);
  const netChangeShown = totalDebitShown - totalCreditShown;

  return (
    <div style={styles.container} className="animate-fade-in">
      {/* Financial Overview Cards */}
      <div style={styles.statsStrip} className="glass-panel">
        <div style={styles.statBox}>
          <div style={styles.statMeta}>
            <DollarSign size={16} color="var(--success)" />
            <span>Total Cash In (Receipts)</span>
          </div>
          <h3 style={{ ...styles.statVal, color: 'var(--success)' }}>{formatCurrency(stats.cashIn)}</h3>
        </div>
        <div style={styles.divider} className="divider-responsive"></div>

        <div style={styles.statBox}>
          <div style={styles.statMeta}>
            <DollarSign size={16} color="var(--primary)" />
            <span>Total Cash Out (Payments)</span>
          </div>
          <h3 style={{ ...styles.statVal, color: 'var(--primary)' }}>{formatCurrency(stats.cashOut)}</h3>
        </div>
        <div style={styles.divider} className="divider-responsive"></div>

        <div style={styles.statBox}>
          <div style={styles.statMeta}>
            <TrendingUp size={16} color="var(--text-primary)" />
            <span>Net Liquid cash</span>
          </div>
          <h3 style={styles.statVal}>{formatCurrency(stats.cashBalance)}</h3>
        </div>
        <div style={styles.divider} className="divider-responsive"></div>

        <div style={styles.statBox}>
          <div style={styles.statMeta}>
            <ArrowUpRight size={16} color="var(--success)" />
            <span>Receivables (Customers)</span>
          </div>
          <h3 style={{ ...styles.statVal, color: 'var(--success)' }}>{formatCurrency(stats.totalReceivables)}</h3>
        </div>
        <div style={styles.divider} className="divider-responsive"></div>

        <div style={styles.statBox}>
          <div style={styles.statMeta}>
            <ArrowDownRight size={16} color="var(--danger)" />
            <span>Payables (Suppliers)</span>
          </div>
          <h3 style={{ ...styles.statVal, color: 'var(--danger)' }}>{formatCurrency(stats.totalPayables)}</h3>
        </div>
      </div>

      {/* Ledger Journal Log */}
      <div className="glass-panel" style={styles.journalCard}>
        {/* Filters and Actions */}
        <div style={styles.filtersBar}>
          <div style={styles.searchWrapper}>
            <Search size={16} color="var(--text-secondary)" style={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search description or party..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input"
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={styles.filterActions}>
            {/* Start Date */}
            <div style={styles.dateField}>
              <Calendar size={14} color="var(--text-secondary)" style={styles.dateIcon} />
              <input
                type="date"
                title="Start Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', width: '175px' }}
              />
            </div>

            {/* End Date */}
            <div style={styles.dateField}>
              <Calendar size={14} color="var(--text-secondary)" style={styles.dateIcon} />
              <input
                type="date"
                title="End Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', width: '175px' }}
              />
            </div>

            {/* Payment Method Filter */}
            <div style={styles.selectWrapper}>
              <Filter size={14} color="var(--text-secondary)" style={styles.filterIcon} />
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', width: '125px' }}
              >
                <option value="All">All Modes</option>
                <option value="Cash">💵 Cash</option>
                <option value="Credit">💳 Credit</option>
              </select>
            </div>

            {/* Tx Category Filter */}
            <div style={styles.selectWrapper}>
              <Filter size={14} color="var(--text-secondary)" style={styles.filterIcon} />
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', width: '125px' }}
              >
                <option value="All">All Types</option>
                <option value="Sale">🏷️ Sales</option>
                <option value="Purchase">📦 Purchases</option>
              </select>
            </div>

            {/* Reset Filters Button */}
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setPaymentMode('All');
                setTxCategory('All');
                setSearchTerm('');
              }}
              className="btn btn-outline animate-fade-in"
              style={{
                borderColor: 'rgba(239, 68, 68, 0.4)',
                color: 'var(--danger)',
                fontWeight: '600',
                fontSize: '12px',
                height: '38px',
                padding: '0 14px',
                borderRadius: 'var(--btn-radius)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(239, 68, 68, 0.03)'
              }}
            >
              ✕ Clear All Filters
            </button>
          </div>
        </div>

        {/* Live Filter Summary Banner */}
        <div style={styles.filterSummaryBanner}>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '13px', alignItems: 'center' }}>
            <div>📋 <strong>Matches:</strong> {filteredLedger.length} items</div>
            <div>🟢 <strong>Debit:</strong> {formatCurrency(totalDebitShown)}</div>
            <div>🔴 <strong>Credit:</strong> {formatCurrency(totalCreditShown)}</div>
            <div>
              ⚖️ <strong>Net:</strong>{' '}
              <span style={{ fontWeight: '800', color: netChangeShown >= 0 ? '#10b981' : '#ef4444' }}>
                {formatCurrency(netChangeShown)}
              </span>
            </div>
          </div>
          <button 
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setPaymentMode('All');
              setTxCategory('All');
              setSearchTerm('');
            }}
            className="btn btn-outline"
            style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '6px' }}
          >
            Clear Filters
          </button>
        </div>

        {/* Ledger Table */}
        <div className="table-container">
          {filteredLedger.length === 0 ? (
            <div style={styles.emptyState}>No ledger entries recorded matching the current filters.</div>
          ) : (
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Journal Ref</th>
                  <th>Party Name</th>
                  <th>Type</th>
                  <th>Method</th>
                  <th>Debit (+)</th>
                  <th>Credit (-)</th>
                  <th>Party Balance</th>
                  <th>Operator</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Bill</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.map((entry) => {
                  const isDebit = entry.type === 'debit';
                  return (
                    <tr key={entry.id}>
                      <td style={{ fontSize: '13px' }}>
                        {new Date(entry.date).toLocaleDateString()} {new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td>
                        <code style={styles.refCode}>{entry.id.substring(4, 10).toUpperCase()}</code>
                      </td>
                      <td>{entry.partyName || 'General Account'}</td>
                      <td>
                        <span className={`badge ${
                          entry.transactionType === 'SALE' || entry.transactionType === 'RECEIPT' ? 'badge-success' : 'badge-danger'
                        }`} style={{ fontSize: '11px' }}>
                          {entry.transactionType}
                        </span>
                      </td>
                      <td>
                        {entry.paymentMethod ? (
                          <span className={`badge ${entry.paymentMethod === 'CASH' ? 'badge-success' : 'badge-info'}`} style={{ fontSize: '10px' }}>
                            {entry.paymentMethod}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>-</span>
                        )}
                      </td>
                      <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>
                        {isDebit ? formatCurrency(entry.amount) : '-'}
                      </td>
                      <td style={{ color: 'var(--danger)', fontWeight: 'bold' }}>
                        {!isDebit ? formatCurrency(entry.amount) : '-'}
                      </td>
                      <td style={{ fontSize: '13px', fontWeight: '500' }}>
                        {entry.partyId ? formatCurrency(entry.balanceAfter) : '-'}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {entry.performedBy || 'System'}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={entry.description}>
                        {entry.description}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {entry.referenceId ? (
                          <button
                            onClick={() => onShowInvoice(entry.referenceId, entry)}
                            className="btn btn-outline"
                            style={{ padding: '2px 8px', fontSize: '11px', borderRadius: '4px' }}
                          >
                            View 📄
                          </button>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Direct Settle</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  statsStrip: {
    display: 'flex',
    padding: '20px',
    borderRadius: '16px',
    marginBottom: '20px',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '20px',
  },
  statBox: {
    flex: '1 1 150px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  statMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    color: 'var(--text-secondary)',
    fontWeight: '550',
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: '22px',
    fontWeight: '700',
    letterSpacing: '-0.02em',
  },
  divider: {
    width: '1px',
    height: '40px',
    background: 'var(--border-color)',
  },
  journalCard: {
    padding: '20px',
  },
  filtersBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    gap: '16px',
    flexWrap: 'wrap',
  },
  searchWrapper: {
    position: 'relative',
    flexGrow: 1,
    maxWidth: '350px',
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
  },
  filterActions: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  dateField: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  dateIcon: {
    position: 'absolute',
    left: '10px',
    pointerEvents: 'none'
  },
  selectWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  filterIcon: {
    position: 'absolute',
    left: '12px',
  },
  filterSummaryBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 16px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '12px'
  },
  refCode: {
    fontFamily: 'monospace',
    background: 'var(--border-color)',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '11px',
    color: 'var(--text-secondary)',
  },
  emptyState: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
};
