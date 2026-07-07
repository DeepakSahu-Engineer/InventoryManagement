import React from 'react';
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  PackageCheck,
  PackageOpen,
  DollarSign,
  AlertTriangle,
  RefreshCw,
  Plus
} from 'lucide-react';

interface DashboardProps {
  stats: {
    totalStockValue: number;
    totalStockRetailValue: number;
    totalReceivables: number;
    totalPayables: number;
    cashIn: number;
    cashOut: number;
    cashBalance: number;
  };
  items: any[];
  transactions: any[];
  onRefresh: () => void;
  onNavigateToTab: (tab: string) => void;
  onShowInvoice: (tx: any) => void;
  user: any;
  customers?: any[];
  ledger?: any[];
}

export default function Dashboard({
  stats,
  items,
  transactions,
  onRefresh,
  onNavigateToTab,
  onShowInvoice,
  user,
  customers = [],
  ledger = []
}: DashboardProps) {
  // Filter items that are running low
  const lowStockItems = items.filter(item => item.quantity <= item.minStockLevel);
  const recentTransactions = transactions.slice(0, 5);

  const checkBackupDue = () => {
    if (!user || !user.backupInterval || user.backupInterval === 'never') return false;
    if (!user.lastBackupDate) return true;
    
    const lastDate = new Date(user.lastBackupDate).getTime();
    const diffDays = (Date.now() - lastDate) / (1000 * 60 * 60 * 24);
    
    if (user.backupInterval === 'weekly' && diffDays >= 7) return true;
    if (user.backupInterval === 'monthly' && diffDays >= 30) return true;
    if (user.backupInterval === 'yearly' && diffDays >= 365) return true;
    
    return false;
  };

  // Aging analysis: outstanding balance older than 3 months (90 days)
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const ninetyDaysAgoTime = ninetyDaysAgo.getTime();

  const overdueCustomers = customers.filter(c => {
    if (c.balance <= 0) return false;
    
    const customerLedger = ledger.filter(e => e.partyId === c.id);
    if (customerLedger.length === 0) return false;
    
    let balanceAt90Days = c.balance;
    const newerEntries = customerLedger.filter(e => new Date(e.date).getTime() > ninetyDaysAgoTime);
    
    for (const entry of newerEntries) {
      if (entry.type === 'debit') {
        balanceAt90Days -= entry.amount;
      } else if (entry.type === 'credit') {
        balanceAt90Days += entry.amount;
      }
    }
    
    return balanceAt90Days > 0;
  });

  // SVG Chart Calculation: actual daily cash flow from ledger history
  const chartHeight = 120;
  const chartWidth = 500;
  
  const getActualChartData = () => {
    const days: Date[] = [];
    const dayLabels: string[] = [];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      days.push(d);
      dayLabels.push(d.toLocaleDateString(undefined, { weekday: 'short' }));
    }

    const pointsIn = days.map(day => {
      const start = day.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      return ledger
        .filter(e => {
          const t = new Date(e.date).getTime();
          return t >= start && t < end && (e.transactionType === 'RECEIPT' || (e.transactionType === 'SALE' && e.paymentMethod === 'CASH'));
        })
        .reduce((sum, e) => sum + e.amount, 0);
    });

    const pointsOut = days.map(day => {
      const start = day.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      return ledger
        .filter(e => {
          const t = new Date(e.date).getTime();
          return t >= start && t < end && (e.transactionType === 'PAYMENT' || (e.transactionType === 'PURCHASE' && e.paymentMethod === 'CASH'));
        })
        .reduce((sum, e) => sum + e.amount, 0);
    });

    const maxVal = Math.max(...pointsIn, ...pointsOut, 100);

    return { pointsIn, pointsOut, maxVal, dayLabels };
  };

  const renderActualChart = () => {
    const { pointsIn, pointsOut, maxVal, dayLabels } = getActualChartData();

    const makePath = (data: number[]) => {
      const step = chartWidth / (data.length - 1);
      return data.map((val, idx) => {
        const x = idx * step;
        const y = chartHeight - (val / maxVal) * (chartHeight - 20) - 10;
        return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
      }).join(' ');
    };

    const makeAreaPath = (data: number[]) => {
      const step = chartWidth / (data.length - 1);
      const points = data.map((val, idx) => {
        const x = idx * step;
        const y = chartHeight - (val / maxVal) * (chartHeight - 20) - 10;
        return `${x} ${y}`;
      });
      return `M 0 ${chartHeight} L ${points.join(' L ')} L ${chartWidth} ${chartHeight} Z`;
    };

    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
          <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
            <defs>
              <linearGradient id="gradIn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--success)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="var(--success)" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="gradOut" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {/* Grids */}
            <line x1="0" y1={chartHeight/2} x2={chartWidth} y2={chartHeight/2} stroke="var(--border-color)" strokeDasharray="4 4" />
            <line x1="0" y1={chartHeight - 1} x2={chartWidth} y2={chartHeight - 1} stroke="var(--border-color)" />

            {/* Cash In Area */}
            <path d={makeAreaPath(pointsIn)} fill="url(#gradIn)" />
            <path d={makePath(pointsIn)} fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" />

            {/* Cash Out Area */}
            <path d={makeAreaPath(pointsOut)} fill="url(#gradOut)" />
            <path d={makePath(pointsOut)} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
        {/* X-axis Labels */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '10px', color: 'var(--text-muted)', padding: '0 5px' }}>
          {dayLabels.map((lbl, idx) => (
            <span key={idx}>{lbl}</span>
          ))}
        </div>
      </div>
    );
  };

  const formatCurrency = (val: number) => {
    const isRupee = user?.currency === 'INR';
    return new Intl.NumberFormat(isRupee ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: isRupee ? 'INR' : 'USD'
    }).format(val);
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      {/* Top action row */}
      <div style={styles.actionRow}>
        <div>
          <h3 style={styles.welcomeText}>Store Overview</h3>
          <p style={styles.subtext}>Real-time tracking of ledger accounting and stock control.</p>
        </div>
        <button onClick={onRefresh} className="btn btn-outline" style={{ height: '40px' }}>
          <RefreshCw size={15} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Backup Reminder Banner */}
      {checkBackupDue() && (
        <div style={styles.backupAlert} className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle color="var(--warning)" size={20} />
            </div>
            <div>
              <strong style={{ color: 'var(--warning)', fontSize: '14.5px', fontWeight: '700' }}>Backup Due Reminder</strong>
              <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                It has been more than a {user.backupInterval === 'weekly' ? 'week' : user.backupInterval === 'monthly' ? 'month' : 'year'} since your last database backup. 
                Please backup your data to protect your records from system crashes.
              </p>
            </div>
          </div>
          <button 
            onClick={() => onNavigateToTab('settings')} 
            className="btn btn-outline" 
            style={{ borderColor: 'var(--warning)', color: 'var(--warning)', fontSize: '12px', padding: '6px 12px', background: 'transparent' }}
          >
            Go to Backup Settings
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="dashboard-grid">
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Stock Value (Purchase Cost)</span>
            <div style={{ ...styles.kpiIconBox, background: 'var(--primary-glow)' }}>
              <PackageCheck size={20} color="var(--primary)" />
            </div>
          </div>
          <h2 style={styles.kpiValue}>{formatCurrency(stats.totalStockValue)}</h2>
          <div style={styles.kpiFooter}>
            <span style={{ color: 'var(--success)', fontWeight: '600', fontSize: '12px' }}>
              Selling Retail: {formatCurrency(stats.totalStockRetailValue || 0)}
            </span>
            <span style={{ margin: '0 4px', color: 'var(--text-muted)' }}>|</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>
              {items.length} items
            </span>
          </div>
        </div>

        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Net Cash Balance</span>
            <div style={{ ...styles.kpiIconBox, background: stats.cashBalance >= 0 ? 'var(--success-glow)' : 'var(--danger-glow)' }}>
              <DollarSign size={20} color={stats.cashBalance >= 0 ? 'var(--success)' : 'var(--danger)'} />
            </div>
          </div>
          <h2 style={styles.kpiValue}>{formatCurrency(stats.cashBalance)}</h2>
          <div style={styles.kpiFooter}>
            <span style={styles.trendUp}>
              In: {formatCurrency(stats.cashIn)}
            </span>
            <span style={{ margin: '0 4px', color: 'var(--text-muted)' }}>|</span>
            <span style={styles.trendDown}>
              Out: {formatCurrency(stats.cashOut)}
            </span>
          </div>
        </div>

        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Receivables (Customers)</span>
            <div style={{ ...styles.kpiIconBox, background: 'var(--success-glow)' }}>
              <ArrowUpRight size={20} color="var(--success)" />
            </div>
          </div>
          <h2 style={{ ...styles.kpiValue, color: stats.totalReceivables > 0 ? 'var(--success)' : 'var(--text-primary)' }}>
            {formatCurrency(stats.totalReceivables)}
          </h2>
          <div style={styles.kpiFooter}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>Outstanding customer tabs</span>
          </div>
        </div>

        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiHeader}>
            <span style={styles.kpiLabel}>Payables (Suppliers)</span>
            <div style={{ ...styles.kpiIconBox, background: 'var(--danger-glow)' }}>
              <ArrowDownRight size={20} color="var(--danger)" />
            </div>
          </div>
          <h2 style={{ ...styles.kpiValue, color: stats.totalPayables > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
            {formatCurrency(stats.totalPayables)}
          </h2>
          <div style={styles.kpiFooter}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>Outstanding supplier bills</span>
          </div>
        </div>
      </div>

      {/* Main Section */}
      <div className="main-content-grid-responsive" style={styles.mainContentGrid}>
        {/* Left Column: Chart and Transactions */}
        <div style={styles.leftCol}>
          {/* Chart Card */}
          <div className="glass-panel" style={styles.sectionCard}>
            <div style={styles.cardHeader}>
              <div>
                <h4 style={styles.cardTitle}>Sales & Purchases Flow</h4>
                <p style={styles.cardSubtitle}>
                  Green: Customer payments received | Purple: Supplier payments made
                </p>
              </div>
              <TrendingUp size={18} color="var(--text-secondary)" />
            </div>
            <div style={styles.chartWrapper}>
              {renderActualChart()}
            </div>
          </div>

          {/* Recent Ledger Journal */}
          <div className="glass-panel" style={styles.sectionCard}>
            <div style={styles.cardHeader}>
              <div>
                <h4 style={styles.cardTitle}>Recent Ledger Transactions</h4>
                <p style={styles.cardSubtitle}>Direct view of cash/stock journal history</p>
              </div>
              <button onClick={() => onNavigateToTab('ledger')} style={styles.linkBtn}>
                View All Ledger
              </button>
            </div>
            <div className="table-container">
              {recentTransactions.length === 0 ? (
                <div style={styles.emptyState}>No transaction records found yet.</div>
              ) : (
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Party Name</th>
                      <th>Quantity</th>
                      <th>Amount</th>
                      <th>Operator</th>
                      <th style={{ textAlign: 'right' }}>Bill</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td style={{ fontSize: '12px' }}>{new Date(tx.date).toLocaleDateString()}</td>
                        <td>
                          <span className={`badge ${tx.type === 'IN' ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '11px' }}>
                            {tx.type === 'IN' ? 'Stock IN' : 'Stock OUT'}
                          </span>
                        </td>
                        <td>{tx.partyName || 'Direct Adjustment'}</td>
                        <td>{tx.quantity}</td>
                        <td style={{ fontWeight: '600' }}>{formatCurrency(tx.totalPrice)}</td>
                        <td>
                          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            {tx.performedBy || 'System'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            onClick={() => onShowInvoice(tx)}
                            className="btn btn-outline"
                            style={{ padding: '4px 8px', fontSize: '11px', height: '24px', borderRadius: '6px' }}
                          >
                            View Bill
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Alerts and Notifications */}
        <div style={styles.rightCol}>
          {/* Low Stock Alerts */}
          <div className="glass-panel" style={styles.sectionCard}>
            <div style={styles.cardHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="var(--warning)" />
                <h4 style={styles.cardTitle}>Low Stock Alerts</h4>
              </div>
              <span className="badge badge-warning">{lowStockItems.length} Warnings</span>
            </div>
            
            <div style={styles.alertsContainer}>
              {lowStockItems.length === 0 ? (
                <div style={styles.allSafeBox}>
                  <PackageOpen size={36} color="var(--success)" style={{ marginBottom: '10px' }} />
                  <p style={{ fontWeight: '500', color: 'var(--text-primary)', fontSize: '14px' }}>All Inventory Safe</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '12px', textAlign: 'center', marginTop: '4px' }}>
                    All products are currently stocked above their minimum safety thresholds.
                  </p>
                </div>
              ) : (
                <div style={styles.alertsList}>
                  {lowStockItems.map((item) => (
                    <div key={item.id} style={styles.alertItem} className="glass-panel">
                      <div style={styles.alertMain}>
                        <span style={styles.alertName}>{item.name}</span>
                        <span style={styles.alertSku}>{item.sku}</span>
                      </div>
                      <div style={styles.alertQtyBox}>
                        <span style={styles.alertQty}>
                          Stock: <b style={{ color: 'var(--danger)' }}>{item.quantity}</b> / {item.minStockLevel}
                        </span>
                        <button
                          onClick={() => onNavigateToTab('inventory')}
                          style={styles.restockBtn}
                          className="btn btn-outline"
                        >
                          <Plus size={12} />
                          <span>Restock</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Overdue Debt Alerts (> 3 Months) */}
          <div className="glass-panel" style={styles.sectionCard}>
            <div style={styles.cardHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="var(--danger)" />
                <h4 style={styles.cardTitle}>Overdue Debt ({">"} 3 Months)</h4>
              </div>
              <span className="badge badge-danger">{overdueCustomers.length} Overdue</span>
            </div>
            
            <div style={styles.alertsContainer}>
              {overdueCustomers.length === 0 ? (
                <div style={styles.allSafeBox}>
                  <PackageOpen size={36} color="var(--success)" style={{ marginBottom: '10px' }} />
                  <p style={{ fontWeight: '500', color: 'var(--text-primary)', fontSize: '14px' }}>All Accounts Clean</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '12px', textAlign: 'center', marginTop: '4px' }}>
                    No customer outstanding tab is older than 3 months.
                  </p>
                </div>
              ) : (
                <div style={styles.alertsList}>
                  {overdueCustomers.map((cust) => {
                    const custLedger = ledger.filter(e => e.partyId === cust.id);
                    const debits = custLedger.filter(e => e.type === 'debit');
                    const oldestDebit = debits.reduce((oldest, current) => {
                      if (!oldest) return current;
                      return new Date(current.date).getTime() < new Date(oldest.date).getTime() ? current : oldest;
                    }, null as any);

                    return (
                      <div key={cust.id} style={styles.alertItem} className="glass-panel">
                        <div style={styles.alertMain}>
                          <span style={styles.alertName}>{cust.name}</span>
                          <span style={styles.alertSku}>
                            📞 {cust.phone || 'No Phone'}
                            {oldestDebit && ` | Since: ${new Date(oldestDebit.date).toLocaleDateString()}`}
                          </span>
                        </div>
                        <div style={styles.alertQtyBox}>
                          <span style={styles.alertQty}>
                            Owed: <b style={{ color: 'var(--danger)' }}>{formatCurrency(cust.balance)}</b>
                          </span>
                          <button
                            onClick={() => onNavigateToTab('parties')}
                            style={{ ...styles.restockBtn, borderColor: 'var(--danger)', color: 'var(--danger)' }}
                            className="btn btn-outline"
                          >
                            <span>Remind</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '40px',
  },
  actionRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '28px',
  },
  welcomeText: {
    fontSize: '22px',
    fontWeight: '700',
    letterSpacing: '-0.02em',
  },
  subtext: {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    marginTop: '2px',
  },
  kpiCard: {
    padding: '24px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '130px',
  },
  kpiHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  kpiLabel: {
    fontSize: '13px',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.02em',
  },
  kpiIconBox: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: '28px',
    fontWeight: '700',
    margin: '12px 0 6px 0',
    letterSpacing: '-0.03em',
  },
  kpiFooter: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '13px',
  },
  trendUp: {
    color: 'var(--success)',
    fontWeight: '600',
  },
  trendDown: {
    color: 'var(--primary)',
    fontWeight: '600',
  },
  mainContentGrid: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '20px',
    marginTop: '8px',
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  sectionCard: {
    padding: '24px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '20px',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: '600',
  },
  cardSubtitle: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    marginTop: '2px',
  },
  chartWrapper: {
    height: '140px',
    display: 'block',
    width: '100%',
    paddingTop: '10px',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--primary)',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    textDecoration: 'underline',
  },
  emptyState: {
    padding: '30px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  alertsContainer: {
    marginTop: '10px',
  },
  allSafeBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    background: 'rgba(16, 185, 129, 0.03)',
    borderRadius: '12px',
    border: '1px dashed rgba(16, 185, 129, 0.2)',
  },
  alertsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  alertItem: {
    padding: '14px',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  alertMain: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertName: {
    fontSize: '14px',
    fontWeight: '600',
  },
  alertSku: {
    fontSize: '11px',
    color: 'var(--text-muted)',
    background: 'var(--border-color)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  alertQtyBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTop: '1px solid var(--border-color)',
    paddingTop: '8px',
  },
  alertQty: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
  },
  restockBtn: {
    padding: '4px 8px',
    fontSize: '11px',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  backupAlert: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderRadius: '12px',
    border: '1px solid var(--warning-glow)',
    background: 'var(--warning-glow)',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '12px',
    width: '100%',
  },
};
