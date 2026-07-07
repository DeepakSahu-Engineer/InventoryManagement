import { useState, useEffect } from 'react';
import AuthPage from './components/AuthPage';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import InventoryManager from './components/InventoryManager';
import PartyManager from './components/PartyManager';
import LedgerManager from './components/LedgerManager';
import InvoiceModal from './components/InvoiceModal';
import POSBilling from './components/POSBilling';
import PurchaseBilling from './components/PurchaseBilling';
import Settings from './components/Settings';
import LicenseGenerator from './components/LicenseGenerator';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Licensing & Activation states
  const [licenseStatus, setLicenseStatus] = useState<any>(null);
  const [activationKey, setActivationKey] = useState('');
  const [activationError, setActivationError] = useState('');
  const [activating, setActivating] = useState(false);

  const fetchLicenseStatus = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/license/status');
      const data = await response.json();
      setLicenseStatus(data);
    } catch (err) {
      console.error('Failed to fetch license status:', err);
    }
  };

  useEffect(() => {
    fetchLicenseStatus();
  }, [token]);

  useEffect(() => {
    if (user?.phoneNumber === 'superadmin') {
      setActiveTab('licensing');
    } else if (activeTab === 'licensing') {
      setActiveTab('dashboard');
    }
  }, [user]);

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivationError('');
    if (!activationKey.trim()) {
      setActivationError('Please enter the license key.');
      return;
    }
    setActivating(true);
    try {
      const response = await fetch('http://localhost:5000/api/license/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: activationKey.trim() })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to activate license.');
      }
      await fetchLicenseStatus();
    } catch (err: any) {
      setActivationError(err.message);
    } finally {
      setActivating(false);
    }
  };

  // Core business states
  const [items, setItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalStockValue: 0,
    totalStockRetailValue: 0,
    totalReceivables: 0,
    totalPayables: 0,
    cashIn: 0,
    cashOut: 0,
    cashBalance: 0
  });

  const [loading, setLoading] = useState(false);

  // Invoice Modal states
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [selectedInvoiceTx, setSelectedInvoiceTx] = useState<any>(null);

  const handleShowInvoice = (tx: any) => {
    const isInvoiceRef = tx?.referenceId && (tx.referenceId.startsWith('inv_') || tx.referenceId.startsWith('pinv_') || (!tx.referenceId.startsWith('tx_') && !tx.referenceId.startsWith('led_') && !tx.referenceId.startsWith('usr_')));
    if (tx && tx.referenceId && isInvoiceRef) {
      const matchingTxs = transactions.filter(t => t.referenceId === tx.referenceId);
      if (matchingTxs.length > 0) {
        const isPurchase = tx.referenceId.startsWith('pinv_');
        const cartItems = matchingTxs.map(m => {
          const matchedItem = items.find(i => i.id === m.itemId);
          return {
            id: m.itemId,
            name: m.itemName || matchedItem?.name || 'Unknown Item',
            sku: matchedItem?.sku || '',
            quantity: m.quantity,
            unitPrice: m.unitPrice,
            availableStock: m.quantity,
            unitSize: matchedItem?.unitSize,
            gstPercent: matchedItem?.gstPercent
          };
        });
        
        const invoiceTotal = cartItems.reduce((sum, c) => {
          const size = c.unitSize && c.unitSize > 1 ? c.unitSize : 1;
          return sum + (size > 1 ? (c.quantity / size) * c.unitPrice : c.quantity * c.unitPrice);
        }, 0);

        setSelectedInvoiceTx({
          id: tx.referenceId,
          type: isPurchase ? 'IN' : 'OUT',
          date: tx.date,
          paymentMethod: tx.paymentMethod || 'CREDIT',
          partyId: tx.partyId,
          partyName: tx.partyName,
          itemName: cartItems.map(c => {
            const size = c.unitSize && c.unitSize > 1 ? c.unitSize : 1;
            const qty = size > 1 ? c.quantity / size : c.quantity;
            const qtyStr = qty % 1 === 0 ? qty.toString() : qty.toFixed(2);
            return `${qtyStr}x ${c.name}`;
          }).join(', '),
          quantity: cartItems.reduce((sum, c) => {
            const size = c.unitSize && c.unitSize > 1 ? c.unitSize : 1;
            return sum + (size > 1 ? c.quantity / size : c.quantity);
          }, 0),
          unitPrice: 0,
          totalPrice: invoiceTotal,
          amount: invoiceTotal,
          notes: tx.notes || (isPurchase ? 'POS Checkout purchase restock' : 'POS Checkout sales bill'),
          isMultiItem: true,
          cartItems
        });
        setIsInvoiceOpen(true);
        return;
      }
    }
    
    const matchedItem = items.find(i => i.id === tx.itemId);
    setSelectedInvoiceTx({
      ...tx,
      unitSize: matchedItem?.unitSize
    });
    setIsInvoiceOpen(true);
  };

  const handleShowInvoiceFromRef = (refId: string | null, fallbackEntry: any) => {
    if (refId) {
      const isInvoiceRef = refId.startsWith('inv_') || refId.startsWith('pinv_') || (!refId.startsWith('tx_') && !refId.startsWith('led_') && !refId.startsWith('usr_'));
      if (isInvoiceRef) {
        const matchingTxs = transactions.filter(t => t.referenceId === refId);
        if (matchingTxs.length > 0) {
          handleShowInvoice({
            referenceId: refId,
            date: fallbackEntry.date,
            paymentMethod: fallbackEntry.paymentMethod || 'CREDIT',
            partyId: fallbackEntry.partyId,
            partyName: fallbackEntry.partyName,
            notes: fallbackEntry.description
          });
          return;
        }
      } else {
        const tx = transactions.find(t => t.id === refId);
        if (tx) {
          handleShowInvoice(tx);
          return;
        }
      }
    }
    
    // Reconstruct transaction object from ledger entry
    const item = items.find(i => fallbackEntry.description.toLowerCase().includes(i.name.toLowerCase()));
    handleShowInvoice({
      id: fallbackEntry.id,
      itemId: item ? item.id : '',
      type: fallbackEntry.transactionType === 'SALE' ? 'OUT' : 'IN',
      quantity: 1,
      unitPrice: fallbackEntry.amount,
      totalPrice: fallbackEntry.amount,
      date: fallbackEntry.date,
      partyId: fallbackEntry.partyId,
      partyName: fallbackEntry.partyName,
      partyType: fallbackEntry.partyType,
      paymentMethod: fallbackEntry.paymentMethod || 'CREDIT',
      notes: fallbackEntry.description,
      itemName: item ? item.name : 'Catalog Item'
    });
  };

  const handleDiscardTransaction = async (txId: string) => {
    try {
      const response = await fetch(`http://localhost:5000/api/transactions/${txId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to discard transaction.');
      }
      showToast(data.message || 'Transaction rolled back successfully.');
      setIsInvoiceOpen(false);
      fetchAllData();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  // Restore user session
  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.clear();
        setToken(null);
      }
    }
  }, []);

  // Heartbeat to keep backend server alive when application is open
  useEffect(() => {
    const sendHeartbeat = () => {
      fetch('http://localhost:5000/api/heartbeat', { method: 'POST' }).catch(() => {});
    };
    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 2000);
    return () => clearInterval(interval);
  }, []);

  // Fetch all database information
  const fetchAllData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      // Fetch items
      const itemsRes = await fetch('http://localhost:5000/api/items', { headers });
      const itemsData = await itemsRes.json();
      if (itemsRes.ok) setItems(itemsData);

      // Fetch suppliers
      const splRes = await fetch('http://localhost:5000/api/suppliers', { headers });
      const splData = await splRes.json();
      if (splRes.ok) setSuppliers(splData);

      // Fetch customers
      const cstRes = await fetch('http://localhost:5000/api/customers', { headers });
      const cstData = await cstRes.json();
      if (cstRes.ok) setCustomers(cstData);

      // Fetch transactions
      const txRes = await fetch('http://localhost:5000/api/transactions', { headers });
      const txData = await txRes.json();
      if (txRes.ok) setTransactions(txData);

      // Fetch ledger
      const ledgerRes = await fetch('http://localhost:5000/api/ledger', { headers });
      const ledgerData = await ledgerRes.json();
      if (ledgerRes.ok) {
        setLedger(ledgerData.ledger);
        setStats(ledgerData.summary);
      }
    } catch (err) {
      console.error('Failed to load database details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAllData();
    }
  }, [token]);

  const handleLoginSuccess = (loggedInUser: any, sessionToken: string) => {
    localStorage.setItem('token', sessionToken);
    localStorage.setItem('user', JSON.stringify(loggedInUser));
    setToken(sessionToken);
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
    setActiveTab('dashboard');
  };

  // Inactivity auto-signout logic
  useEffect(() => {
    if (!token || !user) return;

    // Default to 120 minutes (2 hours) if not customized
    const timeoutMinutes = user.inactivityTimeout !== undefined ? user.inactivityTimeout : 120;
    
    // If timeout is explicitly set to 0, disable auto-signout
    if (timeoutMinutes <= 0) return;

    const timeoutMs = timeoutMinutes * 60 * 1000;

    // Check if user has already been inactive for too long before app loaded (e.g. closed tab)
    const lastActivity = localStorage.getItem('lastActivity');
    if (lastActivity) {
      const elapsed = Date.now() - Number(lastActivity);
      if (elapsed > timeoutMs) {
        handleLogout();
        return;
      }
    }

    // Set initial lastActivity timestamp
    localStorage.setItem('lastActivity', Date.now().toString());

    let timer: any;

    const resetTimer = () => {
      localStorage.setItem('lastActivity', Date.now().toString());
      clearTimeout(timer);
      timer = setTimeout(() => {
        handleLogout();
      }, timeoutMs);
    };

    // Initialize timer
    resetTimer();

    // Listen to user interaction events
    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'click', 'touchstart'];
    const handler = () => resetTimer();
    events.forEach(event => {
      window.addEventListener(event, handler);
    });

    return () => {
      clearTimeout(timer);
      events.forEach(event => {
        window.removeEventListener(event, handler);
      });
    };
  }, [token, user]);

  // Count items below safety thresholds
  const getLowStockCount = () => {
    return items.filter(item => item.quantity <= item.minStockLevel).length;
  };

  // Login Page redirection
  if (!token) {
    return <AuthPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Trial Expiration Block Overlay
  if (token && licenseStatus?.trialExpired && user?.phoneNumber !== 'superadmin') {
    return (
      <div style={styles.blockOverlay}>
        <div style={styles.blockCard} className="glass-panel animate-fade-in">
          <div style={styles.blockHeader}>
            <span style={{ fontSize: '48px' }}>⚠️</span>
            <h2 style={styles.blockTitle}>Trial Period Expired</h2>
            <p style={styles.blockText}>
              Your 2-month trial period for <strong>{user?.storeName || 'this software'}</strong> has ended. The application is now locked.
            </p>
            <p style={styles.blockSubtext}>
              Please contact your administrator or provider to purchase a product license key.
            </p>
          </div>

          <form onSubmit={handleActivateSubmit} style={styles.blockForm}>
            <div className="form-group">
              <label style={styles.blockLabel}>Product License Key</label>
              <input
                type="text"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                value={activationKey}
                onChange={(e) => setActivationKey(e.target.value)}
                style={styles.blockInput}
                className="form-input"
                disabled={activating}
                required
              />
            </div>

            {activationError && (
              <div style={styles.blockError}>
                <span>⚠️ {activationError}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={styles.blockBtn}
              disabled={activating}
            >
              {activating ? 'Activating Software...' : 'Unlock Application 🔓'}
            </button>
          </form>

          <button
            onClick={handleLogout}
            className="btn btn-outline"
            style={{ marginTop: '20px', width: '100%' }}
          >
            Log Out / Switch User 👤
          </button>
        </div>
      </div>
    );
  }

  return (
    <Layout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      user={user}
      onLogout={handleLogout}
      lowStockCount={getLowStockCount()}
    >
      {loading && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '3px',
          background: 'var(--primary-gradient)',
          zIndex: 9999,
          animation: 'pulse-glow 1.5s infinite'
        }}></div>
      )}
      {activeTab === 'dashboard' && (
        <Dashboard
          stats={stats}
          items={items}
          transactions={transactions}
          onRefresh={fetchAllData}
          onNavigateToTab={setActiveTab}
          onShowInvoice={handleShowInvoice}
          user={user}
          customers={customers}
          ledger={ledger}
        />
      )}
      {activeTab === 'pos' && (
        <POSBilling
          items={items}
          customers={customers}
          onRefresh={fetchAllData}
          onShowInvoice={handleShowInvoice}
          user={user}
          showToast={showToast}
        />
      )}
      {activeTab === 'purchase' && (
        <PurchaseBilling
          items={items}
          suppliers={suppliers}
          onRefresh={fetchAllData}
          onShowInvoice={handleShowInvoice}
          user={user}
          showToast={showToast}
        />
      )}
      {activeTab === 'inventory' && (
        <InventoryManager
          items={items}
          suppliers={suppliers}
          customers={customers}
          onRefresh={fetchAllData}
          onShowInvoice={handleShowInvoice}
          user={user}
          showToast={showToast}
        />
      )}
      {activeTab === 'parties' && (
        <PartyManager
          suppliers={suppliers}
          customers={customers}
          onRefresh={fetchAllData}
          user={user}
        />
      )}
      {activeTab === 'ledger' && (
        <LedgerManager
          stats={stats}
          ledger={ledger}
          onShowInvoice={handleShowInvoiceFromRef}
          user={user}
        />
      )}
      {activeTab === 'settings' && (
        <Settings
          user={user}
          onRefreshUser={setUser}
          onRefreshData={fetchAllData}
          licenseActivated={licenseStatus?.isActivated}
        />
      )}
      {activeTab === 'licensing' && (
        <LicenseGenerator />
      )}

      {/* Global Invoice / Bill modal print sheet */}
      <InvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        transaction={selectedInvoiceTx}
        storeName={user?.storeName}
        user={user}
        onDiscardTransaction={handleDiscardTransaction}
      />

      {/* Floating success/error toast alerts */}
      {toast && (
        <div 
          className="animate-toast"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 99999,
            background: toast.type === 'success' 
              ? 'var(--success-gradient, linear-gradient(135deg, #10b981 0%, #059669 100%))' 
              : toast.type === 'error'
                ? 'var(--danger-gradient, linear-gradient(135deg, #ef4444 0%, #dc2626 100%))'
                : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
            color: '#ffffff',
            padding: '14px 22px',
            borderRadius: '12px',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontWeight: '600',
            fontSize: '14.5px',
            border: '1px solid rgba(255, 255, 255, 0.15)',
          }}
        >
          {toast.type === 'success' && <span style={{ fontSize: '16px' }}>✅</span>}
          {toast.type === 'error' && <span style={{ fontSize: '16px' }}>❌</span>}
          {toast.type === 'info' && <span style={{ fontSize: '16px' }}>ℹ️</span>}
          <span>{toast.message}</span>
        </div>
      )}
    </Layout>
  );
}

const styles: Record<string, React.CSSProperties> = {
  blockOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'radial-gradient(circle at center, #1a1a24 0%, #0d0d12 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99999,
    padding: '20px'
  },
  blockCard: {
    width: '100%',
    maxWidth: '480px',
    padding: '40px',
    borderRadius: '16px',
    textAlign: 'center',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)'
  },
  blockHeader: {
    marginBottom: '30px'
  },
  blockTitle: {
    fontSize: '24px',
    fontWeight: '800',
    color: 'var(--danger)',
    margin: '16px 0 10px 0',
    letterSpacing: '-0.02em'
  },
  blockText: {
    fontSize: '14px',
    color: 'var(--text-primary)',
    lineHeight: '1.6',
    margin: '0 0 8px 0'
  },
  blockSubtext: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    lineHeight: '1.5',
    margin: 0
  },
  blockForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  blockLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    marginBottom: '6px',
    display: 'block',
    textAlign: 'left'
  },
  blockInput: {
    textAlign: 'center',
    fontSize: '18px',
    fontWeight: '700',
    letterSpacing: '0.05em',
    padding: '12px',
    textTransform: 'uppercase',
    fontFamily: 'monospace'
  },
  blockError: {
    padding: '10px 12px',
    background: 'var(--danger-glow)',
    border: '1px solid var(--danger)',
    color: 'var(--danger)',
    borderRadius: '6px',
    fontSize: '12px',
    textAlign: 'left'
  },
  blockBtn: {
    padding: '12px',
    fontWeight: '750',
    fontSize: '14px'
  }
};
