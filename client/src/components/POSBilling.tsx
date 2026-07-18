import React, { useState, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, ShoppingCart, ShieldAlert, Camera } from 'lucide-react';
import BarcodeCameraScanner from './BarcodeCameraScanner';
import UPIPaymentModal from './UPIPaymentModal';

interface POSBillingProps {
  items: any[];
  customers: any[];
  onRefresh: () => void;
  onShowInvoice: (invoiceTxGroup: any) => void;
  user: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

interface CartItem {
  id: string; // itemId
  sku: string;
  name: string;
  // quantity is number of units; pack quantity is derived from unitSize
    quantity: number;
  unitPrice: number;
  // availableStock is expressed in units
    availableStock: number;
  unitSize?: number;
  gstPercent?: number;
}

export default function POSBilling({
  items,
  customers,
  onRefresh,
  onShowInvoice,
  user,
  showToast
}: POSBillingProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Checkout Form States
  const [customerId, setCustomerId] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CREDIT' | 'SPLIT' | 'UPI'>('CASH');
  const [cashPaidAmount, setCashPaidAmount] = useState('');
  const [cashReceivedAmount, setCashReceivedAmount] = useState('');
  const [showUPIModal, setShowUPIModal] = useState(false);
  const [applyExtraToOutstanding, setApplyExtraToOutstanding] = useState(true);
  const [notes, setNotes] = useState('');

  // Draft States
  const [drafts, setDrafts] = useState<any[]>([]);
  const [autoSavedDraft, setAutoSavedDraft] = useState<any>(null);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [showDraftsModal, setShowDraftsModal] = useState(false);

  // Quick Customer Register States
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);

  const categories = ['All', ...Array.from(new Set(items.map(i => i.category || 'General')))];

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Filter customers by name or phone number
  const matchingCustomers = customers.filter(c => {
    const q = customerSearchQuery.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.includes(q);
  });

  // Load drafts and check for auto-saves
  const fetchDrafts = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/drafts/pos');
      const data = await response.json();
      if (response.ok && data.drafts) {
        const autoSave = data.drafts.find((d: any) => d.isAutoSaved);
        if (autoSave && autoSave.items.length > 0) {
          setAutoSavedDraft(autoSave);
        } else {
          setAutoSavedDraft(null);
        }
        setDrafts(data.drafts.filter((d: any) => !d.isAutoSaved));
      }
    } catch (err) {
      console.error('Error fetching drafts:', err);
    }
  };

  useEffect(() => {
    fetchDrafts();
  }, []);

  // Handle outside clicks to close customer search dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.customer-search-container')) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Auto-save active cart changes
  useEffect(() => {
    if (!autoSaveEnabled) return;
    // Don't auto-save if cart is empty and customer/notes are clear
    if (cart.length === 0 && !customerId && !notes) return;

    const delayDebounce = setTimeout(async () => {
      try {
        await fetch('http://localhost:5000/api/drafts/pos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: 'auto_pos_draft', // Fixed ID to overwrite previous auto-save
            partyId: customerId || null,
            paymentMethod,
            items: cart.map(c => ({
              itemId: c.id,
              name: c.name,
              sku: c.sku,
              quantity: c.quantity,
              unitPrice: c.unitPrice
            })),
            notes,
            isAutoSaved: true
          })
        });
        // Silent updates to the local state since it is background
      } catch (err) {
        console.error('Auto-save failed:', err);
      }
    }, 1500);

    return () => clearTimeout(delayDebounce);
  }, [cart, customerId, notes, paymentMethod, autoSaveEnabled]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const term = searchTerm.trim().toUpperCase();
      const exactSkuMatch = items.find(item => item.sku.toUpperCase() === term);
      if (exactSkuMatch) {
        addToCart(exactSkuMatch);
        setSearchTerm('');
        return;
      }

      if (filteredItems.length > 0) {
        const inStockMatch = filteredItems.find(item => {
          const unitSize = item.unitSize && item.unitSize > 0 ? item.unitSize : 1;
          const availablePacks = unitSize > 1 ? item.quantity / unitSize : item.quantity;
          return availablePacks > 0;
        });
        if (inStockMatch) {
          addToCart(inStockMatch);
          setSearchTerm('');
        }
      }
    }
  };

  const addToCart = (product: any) => {
    setError('');
    const existing = cart.find(c => c.id === product.id);
    // Interpret cart.quantity as number of packs. product.unitSize (e.g. 30) is number of units per pack.
    const unitSize = product.unitSize && product.unitSize > 0 ? product.unitSize : 1;
    const defaultQty = unitSize > 1 ? unitSize : 1;
    const availableStock = product.quantity;

    if (existing) {
      const targetQty = existing.quantity + defaultQty;
      if (targetQty > availableStock) {
        setError(`Cannot add more "${product.name}". Safety stock limit reached.`);
        return;
      }
      setCart(cart.map(c => 
        c.id === product.id ? { ...c, quantity: Math.min(targetQty, availableStock) } : c
      ));
    } else {
      if (availableStock <= 0) {
        setError(`"${product.name}" is out of stock.`);
        return;
      }
      setCart([...cart, {
        id: product.id,
        sku: product.sku,
        name: product.name,
        // store units in cart.quantity
        quantity: Math.min(defaultQty, availableStock),
        unitPrice: product.price,
        // store available stock in units as well
        availableStock,
        unitSize: product.unitSize,
        gstPercent: product.gstPercent
      }]);
    }
  };

  const updateQuantity = (itemId: string, val: number) => {
    setError('');
    const updated = cart.map(c => {
      if (c.id === itemId) {
        const newQty = c.quantity + val;
        if (newQty <= 0) return null;
        if (newQty > c.availableStock) {
          setError(`Insufficient stock for "${c.name}". Available: ${c.availableStock}`);
          return c;
        }
        return { ...c, quantity: newQty };
      }
      return c;
    }).filter(Boolean) as CartItem[];
    setCart(updated);
  };

  const handleQuantityInputChange = (itemId: string, val: string) => {
    setError('');
    if (val === '') {
      setCart(cart.map(c => c.id === itemId ? { ...c, quantity: 0 } : c));
      return;
    }
    const num = parseInt(val, 10);
    if (isNaN(num) || num < 1) return;
    const item = cart.find(c => c.id === itemId);
    if (item && num > item.availableStock) {
      setError(`Insufficient stock for "${item.name}". Available: ${item.availableStock}`);
      setCart(cart.map(c => c.id === itemId ? { ...c, quantity: item.availableStock } : c));
      return;
    }

    setCart(cart.map(c => 
      c.id === itemId ? { ...c, quantity: num } : c
    ));
  };

  const updateUnitPrice = (itemId: string, val: string) => {
    const num = Number(val) || 0;
    setCart(cart.map(c => 
      c.id === itemId ? { ...c, unitPrice: num } : c
    ));
  };

  const updateUnitSize = (itemId: string, val: string) => {
    const num = parseInt(val, 10) || 0;
    setCart(cart.map(c => 
      c.id === itemId ? { ...c, unitSize: num > 0 ? num : undefined } : c
    ));
  };

  const removeFromCart = (itemId: string) => {
    setCart(cart.filter(c => c.id !== itemId));
  };

  const subtotal = cart.reduce((sum, c) => {
    // c.quantity is number of units; if unitSize exists, unitPrice is price per pack
    const rowAmount = c.unitSize && c.unitSize > 1
      ? (c.quantity / c.unitSize) * c.unitPrice
      : c.quantity * c.unitPrice;
    return sum + rowAmount;
  }, 0);

  const totalGst = cart.reduce((sum, c) => {
    const rowAmount = c.unitSize && c.unitSize > 1
      ? (c.quantity / c.unitSize) * c.unitPrice
      : c.quantity * c.unitPrice;
    const gstPercent = c.gstPercent || 0;
    // Price is inclusive of GST, so GST Amount = rowAmount * (gst% / (100 + gst%))
    const gstAmount = rowAmount * (gstPercent / (100 + gstPercent));
    return sum + gstAmount;
  }, 0);

  // Trigger pre-checkout approval popup
  const handlePreCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Please add at least one item to the cart.');
      return;
    }
    if (paymentMethod === 'CREDIT' && !customerId) {
      setError('Credit checkout requires selecting a registered customer account.');
      return;
    }
    if (paymentMethod === 'SPLIT') {
      if (!customerId) {
        setError('Split payment requires selecting a registered customer account.');
        return;
      }
      const parsedCash = Number(cashPaidAmount) || 0;
      if (parsedCash <= 0 || parsedCash >= subtotal) {
        setError(`Cash paid amount must be greater than zero and less than the total invoice value of ${formatCurrency(subtotal)}. Otherwise, select Cash or Credit directly.`);
        return;
      }
    }
    if (paymentMethod === 'UPI') {
      if (!user?.upiId) {
        setError('Store UPI ID is not configured. Please configure it in Settings first.');
        return;
      }
    }
    setError('');
    
    if (paymentMethod === 'UPI') {
      setShowUPIModal(true);
    } else {
      setShowApprovalModal(true);
    }
  };

  // Perform checkout and delete auto-saved draft
  const executeCheckout = async () => {
    setError('');
    setIsSubmitting(true);

    const parsedCash = Number(cashPaidAmount) || 0;
    const creditOwed = Math.max(0, subtotal - parsedCash);

    const cashToPay = paymentMethod === 'CASH' ? subtotal : parsedCash;
    const extraCash = Math.max(0, (Number(cashReceivedAmount) || 0) - cashToPay);
    const extraPaid = (selectedCustomer && selectedCustomer.balance > 0 && applyExtraToOutstanding) ? extraCash : 0;

    try {
      const response = await fetch('http://localhost:5000/api/sales/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customerId || null,
          paymentMethod,
          notes,
          performedBy: user?.name,
          cashAmount: paymentMethod === 'SPLIT' ? parsedCash : undefined,
          creditAmount: paymentMethod === 'SPLIT' ? creditOwed : undefined,
          extraPaidAmount: extraPaid > 0 ? extraPaid : undefined,
          items: cart.map(c => ({
            itemId: c.id,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            unitSize: c.unitSize
          }))
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to complete checkout');

      // Success
      setCart([]);
      setCustomerId('');
      setSelectedCustomer(null);
      setNotes('');
      setCashPaidAmount('');
      setCashReceivedAmount('');
      setApplyExtraToOutstanding(true);
      setShowApprovalModal(false);
      
      // Clean up auto-saved draft since transaction is finished
      try {
        await fetch('http://localhost:5000/api/drafts/pos/auto_pos_draft', { method: 'DELETE' });
        setAutoSavedDraft(null);
      } catch (e) {
        console.error(e);
      }

      onRefresh();
      await fetchDrafts();
      showToast("Sales checkout completed successfully!", "success");

      if (data.transactions && data.ledgerEntry) {
        onShowInvoice({
          id: data.invoiceId,
          type: 'OUT',
          date: data.ledgerEntry.date,
          paymentMethod,
          partyId: customerId || null,
          partyName: customerId 
            ? customers.find(c => c.id === customerId)?.name 
            : 'Cash Counter / Walk-in',
          itemName: cart.map(c => `${c.quantity}x ${c.name}`).join(', '),
          quantity: cart.reduce((sum, c) => sum + c.quantity, 0),
          unitPrice: 0,
          totalPrice: subtotal,
          amount: subtotal,
          notes: notes || 'POS Checkout sales bill',
          isMultiItem: true,
          performedBy: user?.name,
          cartItems: cart
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Save manual draft
  const handleSaveDraft = async () => {
    if (cart.length === 0) {
      setError('Cannot save an empty cart as draft.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:5000/api/drafts/pos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partyId: customerId || null,
          paymentMethod,
          items: cart.map(c => ({
            itemId: c.id,
            name: c.name,
            sku: c.sku,
            quantity: c.quantity,
            unitPrice: c.unitPrice
          })),
          notes,
          isAutoSaved: false
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save draft');

      // Clear cart
      setCart([]);
      setCustomerId('');
      setSelectedCustomer(null);
      setNotes('');

      // Delete auto-saved draft
      try {
        await fetch('http://localhost:5000/api/drafts/pos/auto_pos_draft', { method: 'DELETE' });
        setAutoSavedDraft(null);
      } catch (e) {
        console.error(e);
      }

      await fetchDrafts();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Restore draft
  const handleLoadDraft = (draft: any) => {
    const restored = draft.items.map((i: any) => {
      const dbItem = items.find(p => p.id === i.itemId);
      return {
        id: i.itemId,
        name: i.name,
        sku: i.sku,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        availableStock: dbItem ? dbItem.quantity : 9999,
        unitSize: dbItem ? dbItem.unitSize : undefined,
        gstPercent: dbItem ? dbItem.gstPercent : undefined
      };
    });

    setCart(restored);
    setCustomerId(draft.partyId || '');
    if (draft.partyId) {
      const cust = customers.find(c => c.id === draft.partyId);
      if (cust) setSelectedCustomer(cust);
    } else {
      setSelectedCustomer(null);
    }
    setNotes(draft.notes || '');
    setPaymentMethod(draft.paymentMethod || 'CASH');
    
    // Close modal
    setShowDraftsModal(false);

    // Delete manual draft since it's now active
    handleDeleteDraft(draft.id);
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await fetch(`http://localhost:5000/api/drafts/pos/${draftId}`, { method: 'DELETE' });
      fetchDrafts();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRestoreAutoSave = () => {
    if (!autoSavedDraft) return;
    const restored = autoSavedDraft.items.map((i: any) => {
      const dbItem = items.find(p => p.id === i.itemId);
      return {
        id: i.itemId,
        name: i.name,
        sku: i.sku,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        availableStock: dbItem ? dbItem.quantity : 9999,
        unitSize: dbItem ? dbItem.unitSize : undefined,
        gstPercent: dbItem ? dbItem.gstPercent : undefined
      };
    });
    setCart(restored);
    setCustomerId(autoSavedDraft.partyId || '');
    if (autoSavedDraft.partyId) {
      const cust = customers.find(c => c.id === autoSavedDraft.partyId);
      if (cust) setSelectedCustomer(cust);
    }
    setNotes(autoSavedDraft.notes || '');
    setPaymentMethod(autoSavedDraft.paymentMethod || 'CASH');
    setAutoSavedDraft(null);
  };

  const handleDismissAutoSave = async () => {
    if (!autoSavedDraft) return;
    try {
      await fetch('http://localhost:5000/api/drafts/pos/auto_pos_draft', { method: 'DELETE' });
      setAutoSavedDraft(null);
    } catch (e) {
      console.error(e);
    }
  };

  // Quick register customer form submission
  const handleQuickRegisterCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName) return;
    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('http://localhost:5000/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCustName,
          phone: newCustPhone,
          email: newCustEmail,
          address: newCustAddress
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to register customer');

      // Refresh customers list
      onRefresh();

      // Select newly registered customer
      setCustomerId(data.id);
      setSelectedCustomer(data);

      // Reset fields
      setNewCustName('');
      setNewCustPhone('');
      setNewCustEmail('');
      setNewCustAddress('');
      setCustomerSearchQuery('');
      setShowAddCustomerModal(false);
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
      <div style={styles.posLayout} className="split-layout-responsive">
        
        {/* Left Side: Product Catalogue */}
        <div style={styles.catalogueCol}>
          <div style={styles.cardHeader} className="glass-panel">
            <div style={styles.searchWrapper}>
              <Search size={18} color="var(--text-secondary)" style={styles.searchIcon} />
              <input
                type="text"
                placeholder="Search catalog products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="form-input"
                style={{ paddingLeft: '38px', paddingRight: '40px' }}
              />
              <button
                type="button"
                onClick={() => setShowCameraScanner(true)}
                style={{
                  position: 'absolute',
                  right: '8px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '6px'
                }}
                title="Scan SKU using camera"
              >
                <Camera size={18} />
              </button>
            </div>
            
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="form-input"
              style={{ width: '130px', cursor: 'pointer' }}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div style={styles.catalogueGrid}>
            {filteredItems.length === 0 ? (
              <div className="glass-panel" style={styles.emptyCatalogue}>
                No items matching search criteria. Add products to the catalogue first.
              </div>
            ) : (
              filteredItems.map(item => {
                const cartQty = cart.find(c => c.id === item.id)?.quantity || 0;
                const unitSize = item.unitSize && item.unitSize > 0 ? item.unitSize : 1;
                const availablePacks = unitSize > 1 ? item.quantity / unitSize : item.quantity;
                const isOutOfStock = item.quantity <= 0;

                return (
                  <div
                    key={item.id}
                    className={`glass-panel ${isOutOfStock ? '' : 'interactive-card'}`}
                    style={{
                      ...styles.productCard,
                      border: cartQty > 0 ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
                      opacity: isOutOfStock ? 0.5 : 1,
                      cursor: isOutOfStock ? 'not-allowed' : 'pointer'
                    }}
                    onClick={() => !isOutOfStock && addToCart(item)}
                  >
                    <div style={styles.prodHeader}>
                      <span style={styles.prodCategory}>{item.category}</span>
                      <code style={styles.skuBadge}>{item.sku}</code>
                    </div>
                    <h4 style={styles.prodName}>{item.name}</h4>
                    
                    <div style={styles.prodFooter}>
                      <div style={styles.priceContainer}>
                        <span style={styles.priceLabel}>Selling Price:</span>
                        <span style={styles.priceVal}>{formatCurrency(item.price)}</span>
                      </div>
                      
                      <div style={styles.stockBadge}>
                        {isOutOfStock ? (
                          <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>OUT OF STOCK</span>
                        ) : (
                          <span style={{ color: item.quantity <= item.minStockLevel ? 'var(--warning)' : 'var(--text-secondary)', fontWeight: '600' }}>
                            {item.unitSize && item.unitSize > 1 ? (
                              <>Qty: {availablePacks % 1 === 0 ? availablePacks.toString() : availablePacks.toFixed(2)} Pack{availablePacks !== 1 ? 's' : ''} ({item.quantity} Tabs @ {item.unitSize})</>
                            ) : (
                              <>Qty: {item.quantity}</>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {cartQty > 0 && (
                      <div style={styles.cartCountBadge}>
                        <span>{cartQty} selected</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Sales Cart Console */}
        <div style={styles.cartCol}>
          <div className="glass-panel" style={styles.cartPanel}>
            <div style={styles.cartHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShoppingCart size={20} color="var(--primary)" />
                <h3 style={{ fontSize: '16px', fontWeight: '700' }}>Billing Cart</h3>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setShowDraftsModal(true)}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '12px', borderRadius: '8px' }}
                >
                  📂 Drafts ({drafts.length})
                </button>
                <span className="badge badge-primary">{cart.reduce((sum, c) => sum + c.quantity, 0)} Items</span>
              </div>
            </div>

            {/* Auto-saved draft restore notification banner */}
            {autoSavedDraft && (
              <div style={{ background: 'var(--warning-glow)', border: '1px solid var(--warning)', color: 'var(--warning)', padding: '10px 12px', borderRadius: '10px', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                <div style={{ fontWeight: 'bold' }}>⚠️ Recover Unsaved Cart Draft?</div>
                <div>We found an auto-saved active cart from {new Date(autoSavedDraft.createdAt).toLocaleTimeString()} containing {autoSavedDraft.items.length} items.</div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={handleRestoreAutoSave}
                    className="btn btn-primary"
                    style={{ padding: '4px 8px', fontSize: '11px', background: 'var(--warning)', color: '#000', fontWeight: '750' }}
                  >
                    Restore Cart
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissAutoSave}
                    className="btn btn-outline"
                    style={{ padding: '4px 8px', fontSize: '11px', borderColor: 'var(--text-muted)', color: 'var(--text-secondary)' }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div style={styles.errorAlert}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* Cart Items List */}
            <div style={{ ...styles.cartItemsList, maxHeight: '350px' }}>
              {cart.length === 0 ? (
                <div style={styles.emptyCartBox}>
                  <ShoppingCart size={40} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
                  <p style={{ fontWeight: '500', fontSize: '14px' }}>Cart is Empty</p>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '11px', textAlign: 'center', marginTop: '4px' }}>
                    Select products from catalog card options on the left to add items to this checkout cart.
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table" style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left', padding: '6px 8px', fontSize: '11px', color: 'var(--text-muted)' }}>Item</th>
                        <th style={{ textAlign: 'center', padding: '6px 8px', fontSize: '11px', color: 'var(--text-muted)' }}>Price / Unit</th>
                        <th style={{ textAlign: 'center', padding: '6px 8px', fontSize: '11px', color: 'var(--text-muted)' }}>Qty (Units)</th>
                        <th style={{ textAlign: 'center', padding: '6px 8px', fontSize: '11px', color: 'var(--text-muted)' }}>Packs</th>
                        <th style={{ textAlign: 'right', padding: '6px 8px', fontSize: '11px', color: 'var(--text-muted)' }}>Total</th>
                        <th style={{ width: '30px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map(item => {
                        const unitSize = item.unitSize && item.unitSize > 0 ? item.unitSize : 1;
                        const packQty = unitSize > 1 ? item.quantity / unitSize : item.quantity;
                        const displayPackQty = packQty % 1 === 0 ? packQty.toString() : packQty.toFixed(5).replace(/\.?0+$/, '');
                        const itemTotal = unitSize > 1 ? (item.quantity / unitSize) * item.unitPrice : item.quantity * item.unitPrice;
                        return (
                          <tr key={item.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                            <td style={{ padding: '8px 4px', verticalAlign: 'middle' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                                <span style={{ fontWeight: '600', fontSize: '13px' }}>{item.name}</span>
                                <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{item.sku}</span>
                                {unitSize > 1 && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                                    <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>Pack Size:</span>
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.unitSize || ''}
                                      onChange={(e) => updateUnitSize(item.id, e.target.value)}
                                      style={{
                                        width: '40px',
                                        height: '18px',
                                        fontSize: '9px',
                                        padding: '0 2px',
                                        background: 'rgba(0,0,0,0.15)',
                                        border: '1px solid var(--border-color)',
                                        color: 'var(--text-primary)',
                                        textAlign: 'center',
                                        borderRadius: '4px'
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '8px 4px', textAlign: 'center', verticalAlign: 'middle' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>₹</span>
                                <input
                                  type="number"
                                  value={item.unitPrice}
                                  onChange={(e) => updateUnitPrice(item.id, e.target.value)}
                                  style={{
                                    width: '55px',
                                    height: '24px',
                                    padding: '2px 4px',
                                    fontSize: '12px',
                                    textAlign: 'center',
                                    background: 'rgba(0,0,0,0.2)',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    color: 'var(--text-primary)',
                                    borderRadius: '4px'
                                  }}
                                />
                              </div>
                            </td>
                            <td style={{ padding: '8px 4px', textAlign: 'center', verticalAlign: 'middle' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid var(--primary)', borderRadius: '4px', overflow: 'hidden', height: '24px', background: 'rgba(0,0,0,0.2)' }}>
                                <button type="button" onClick={() => updateQuantity(item.id, -1)} style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                  <Minus size={10} />
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.quantity === 0 ? '' : item.quantity}
                                  onChange={(e) => handleQuantityInputChange(item.id, e.target.value)}
                                  style={{
                                    width: '35px',
                                    height: '100%',
                                    background: 'transparent',
                                    border: 'none',
                                    borderLeft: '1px solid var(--primary)',
                                    borderRight: '1px solid var(--primary)',
                                    color: 'var(--text-primary)',
                                    textAlign: 'center',
                                    fontWeight: '750',
                                    fontSize: '11px',
                                    outline: 'none',
                                    padding: '0'
                                  }}
                                />
                                <button type="button" onClick={() => updateQuantity(item.id, 1)} style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                  <Plus size={10} />
                                </button>
                              </div>
                            </td>
                            <td style={{ padding: '8px 4px', textAlign: 'center', verticalAlign: 'middle', fontWeight: '600' }}>
                              {displayPackQty}
                            </td>
                            <td style={{ padding: '8px 4px', textAlign: 'right', verticalAlign: 'middle', fontWeight: '750', color: 'var(--primary)', fontSize: '13px' }}>
                              {formatCurrency(itemTotal)}
                            </td>
                            <td style={{ padding: '8px 4px', textAlign: 'right', verticalAlign: 'middle' }}>
                              <button type="button" onClick={() => removeFromCart(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}>
                                <Trash2 size={13} color="var(--text-secondary)" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Checkout Form & Totals */}
            <form onSubmit={handlePreCheckout} style={styles.checkoutForm}>
              <div style={styles.dividerSolid}></div>

              {/* Customer Account Selector with Phone/Name Search */}
              <div className="form-group customer-search-container" style={{ position: 'relative' }}>
                <label>
                  {paymentMethod === 'CASH' 
                    ? 'Customer Account (Optional - Prints on Bill)' 
                    : 'Customer Account (Required for Credit) *'}
                </label>
                {selectedCustomer ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--primary)', borderRadius: 'var(--input-radius)' }}>
                    <div>
                      <span style={{ fontWeight: '600' }}>👤 {selectedCustomer.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '10px' }}>
                        📞 {selectedCustomer.phone || 'No Phone'}
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: '800', color: selectedCustomer.balance > 0 ? '#ef4444' : '#10b981', marginLeft: '12px' }}>
                        Outstanding: {formatCurrency(selectedCustomer.balance)}
                      </span>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => {
                        setCustomerId('');
                        setSelectedCustomer(null);
                        setCustomerSearchQuery('');
                      }} 
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
                    >
                      Clear ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Type customer name or phone number..."
                      value={customerSearchQuery}
                      onChange={(e) => {
                        setCustomerSearchQuery(e.target.value);
                        setDropdownOpen(true);
                      }}
                      onFocus={() => setDropdownOpen(true)}
                      className="form-input"
                    />
                    {dropdownOpen && (
                      <div className="glass-panel" style={styles.dropdownPopover}>
                        {matchingCustomers.length === 0 ? (
                          <div style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>No customer matches "{customerSearchQuery}"</span>
                            <button
                              type="button"
                              onClick={() => {
                                setNewCustName(customerSearchQuery);
                                setNewCustPhone(isNaN(Number(customerSearchQuery)) ? '' : customerSearchQuery);
                                setShowAddCustomerModal(true);
                                setDropdownOpen(false);
                              }}
                              className="btn btn-primary"
                              style={{ width: '100%', fontSize: '12px', padding: '6px' }}
                            >
                              ➕ Register New Customer
                            </button>
                          </div>
                        ) : (
                          <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
                            {matchingCustomers.map(c => (
                              <div
                                key={c.id}
                                onClick={() => {
                                  setCustomerId(c.id);
                                  setSelectedCustomer(c);
                                  setCustomerSearchQuery('');
                                  setDropdownOpen(false);
                                }}
                                style={styles.dropdownOption}
                              >
                                <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{c.name}</span>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                  {c.phone ? ` (${c.phone})` : ' (No Phone)'} — Outstanding: {formatCurrency(c.balance)}
                                </span>
                              </div>
                            ))}
                            <div style={{ borderTop: '1px solid var(--border-color)', padding: '6px' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddCustomerModal(true);
                                  setDropdownOpen(false);
                                }}
                                className="btn btn-outline"
                                style={{ width: '100%', fontSize: '12px', padding: '6px' }}
                              >
                                ➕ Register New Customer
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Payment Settlement Method */}
              <div className="form-group">
                <label>Billing Settlement Type</label>
                <div style={{ display: 'flex', gap: '20px', marginTop: '6px', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CASH"
                      checked={paymentMethod === 'CASH'}
                      onChange={() => {
                        setPaymentMethod('CASH');
                        setError('');
                      }}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    <span>💵 Cash Counter</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CREDIT"
                      checked={paymentMethod === 'CREDIT'}
                      onChange={() => {
                        setPaymentMethod('CREDIT');
                        setError('');
                      }}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    <span>💳 Credit Balance</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="SPLIT"
                      checked={paymentMethod === 'SPLIT'}
                      onChange={() => {
                        setPaymentMethod('SPLIT');
                        setError('');
                        setCashPaidAmount('');
                      }}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    <span>⚖️ Split (Cash + Credit)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="UPI"
                      checked={paymentMethod === 'UPI'}
                      onChange={() => {
                        setPaymentMethod('UPI');
                        setError('');
                      }}
                      style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                    />
                    <span>📱 UPI QR Code</span>
                  </label>
                </div>
              </div>

              {paymentMethod === 'SPLIT' && (
                <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', marginBottom: '14px', background: 'rgba(255,255,255,0.02)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Cash Amount Paid</label>
                      <input
                        type="number"
                        min="0"
                        max={subtotal}
                        step="0.01"
                        value={cashPaidAmount}
                        onChange={(e) => {
                          setCashPaidAmount(e.target.value);
                          setError('');
                        }}
                        className="form-input"
                        placeholder="0.00"
                        style={{ height: '32px', fontSize: '13px', padding: '4px 8px' }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Credit Portion (Outstanding)</label>
                      <div style={{ height: '32px', fontSize: '13px', padding: '6px 8px', background: 'rgba(0,0,0,0.15)', border: '1px solid var(--border-color)', borderRadius: 'var(--input-radius)', display: 'flex', alignItems: 'center', fontWeight: '600', color: 'var(--primary)' }}>
                        {formatCurrency(Math.max(0, subtotal - (Number(cashPaidAmount) || 0)))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Cash Received calculator */}
              {(paymentMethod === 'CASH' || paymentMethod === 'SPLIT') && (
                <div className="glass-panel" style={{ padding: '12px', borderRadius: '8px', marginBottom: '14px', background: 'rgba(255,255,255,0.02)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Cash Received from Customer</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={cashReceivedAmount}
                        onChange={(e) => setCashReceivedAmount(e.target.value)}
                        className="form-input"
                        placeholder="0.00"
                        style={{ height: '32px', fontSize: '13px', padding: '4px 8px' }}
                      />
                    </div>
                    {Number(cashReceivedAmount) > 0 && (
                      <div style={{ flex: 1 }}>
                        {/* Calculate extra cash */}
                        {(() => {
                          const cashToPay = paymentMethod === 'CASH' ? subtotal : (Number(cashPaidAmount) || 0);
                          const extra = Number(cashReceivedAmount) - cashToPay;
                          if (extra <= 0) {
                            return (
                              <div>
                                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Short / Change</label>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                  Short: {formatCurrency(Math.abs(extra))}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div>
                              <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                                {selectedCustomer && selectedCustomer.balance > 0 && applyExtraToOutstanding ? 'Applied to Debt' : 'Change to Return'}
                              </label>
                              <span style={{ fontSize: '14px', fontWeight: '750', color: 'var(--success)' }}>
                                {formatCurrency(extra)}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Checkbox to apply extra paid amount towards old outstanding debt */}
                  {selectedCustomer && selectedCustomer.balance > 0 && (Number(cashReceivedAmount) - (paymentMethod === 'CASH' ? subtotal : (Number(cashPaidAmount) || 0))) > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                      <input
                        id="applyExtraToDebt"
                        type="checkbox"
                        checked={applyExtraToOutstanding}
                        onChange={(e) => setApplyExtraToOutstanding(e.target.checked)}
                        style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                      />
                      <label htmlFor="applyExtraToDebt" style={{ fontSize: '11px', color: 'var(--warning)', cursor: 'pointer', userSelect: 'none', margin: '0' }}>
                        Apply extra {formatCurrency(Number(cashReceivedAmount) - (paymentMethod === 'CASH' ? subtotal : (Number(cashPaidAmount) || 0)))} to settle outstanding balance
                      </label>
                    </div>
                  )}
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Invoice Notes / Remarks</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Delivered to shipping counter, POS #1"
                  className="form-input"
                  style={{ fontSize: '13px', padding: '8px 12px' }}
                />
              </div>

              {/* Draft auto save indicator */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <input
                  id="toggleAutoSave"
                  type="checkbox"
                  checked={autoSaveEnabled}
                  onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                  style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                />
                <label htmlFor="toggleAutoSave" style={{ fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none', margin: '0' }}>
                  Enable real-time background Auto-Save Draft
                </label>
              </div>

              <div style={styles.dividerSolid}></div>

              {/* Cart Summary Block */}
              <div style={styles.summaryBlock}>
                 <div style={styles.summaryRow}>
                  <span style={{ color: 'var(--text-secondary)' }}>Taxable Value (Before GST):</span>
                  <span style={{ fontWeight: '500' }}>{formatCurrency(subtotal - totalGst)}</span>
                </div>
                <div style={styles.summaryRow}>
                  <span style={{ color: 'var(--text-secondary)' }}>CGST:</span>
                  <span>{formatCurrency(totalGst / 2)}</span>
                </div>
                <div style={styles.summaryRow}>
                  <span style={{ color: 'var(--text-secondary)' }}>SGST:</span>
                  <span>{formatCurrency(totalGst / 2)}</span>
                </div>
                <div style={styles.dividerDotted}></div>
                <div style={{ ...styles.summaryRow, fontSize: '18px', fontWeight: '700' }}>
                  <span>Invoice Total:</span>
                  <span style={{ color: 'var(--primary)' }}>{formatCurrency(subtotal)}</span>
                </div>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right', marginBottom: '10px' }}>
                Cashier: <strong style={{ color: 'var(--text-primary)' }}>{user?.name || 'Operator'}</strong>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="btn btn-outline"
                  style={{ flexGrow: 1, padding: '12px', fontWeight: '600' }}
                  disabled={isSubmitting || cart.length === 0}
                >
                  Save Draft 💾
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flexGrow: 2, padding: '12px', fontWeight: '600' }}
                  disabled={isSubmitting || cart.length === 0}
                >
                  {isSubmitting ? 'Processing...' : 'Place Order & Bill'}
                </button>
              </div>
            </form>

          </div>
        </div>

      </div>

      {/* Checkout Final Approval Modal */}
      {showApprovalModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={modalStyles.modalContent} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🔔 Final Approval Required</span>
            </h3>
            
            <p style={{ fontSize: '14px', marginBottom: '16px', color: 'var(--text-secondary)' }}>
              Please review the sales details before finalizing the transaction:
            </p>

            <div style={modalStyles.summaryBox}>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Customer Account:</span>
                <span style={{ fontWeight: '600' }}>
                  {selectedCustomer ? selectedCustomer.name : 'Anonymous Walk-in'}
                </span>
              </div>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Billing Method:</span>
                <span className={`badge ${paymentMethod === 'CASH' ? 'badge-success' : paymentMethod === 'CREDIT' ? 'badge-primary' : 'badge-warning'}`} style={{ fontSize: '11px' }}>
                  {paymentMethod === 'CASH' ? '💵 Cash' : paymentMethod === 'CREDIT' ? '💳 Credit (On Account)' : '⚖️ Split Payment'}
                </span>
              </div>
              
              {paymentMethod === 'SPLIT' && (
                <>
                  <div style={modalStyles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>Cash paid portion:</span>
                    <span style={{ fontWeight: '600' }}>
                      {formatCurrency(Number(cashPaidAmount) || 0)}
                    </span>
                  </div>
                  <div style={modalStyles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>Credit charged portion:</span>
                    <span style={{ fontWeight: '600', color: 'var(--primary)' }}>
                      {formatCurrency(Math.max(0, subtotal - (Number(cashPaidAmount) || 0)))}
                    </span>
                  </div>
                </>
              )}
              
              {selectedCustomer && (
                <>
                  <div style={modalStyles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>Previous Outstanding:</span>
                    <span style={{ fontWeight: '600', color: selectedCustomer.balance > 0 ? '#ef4444' : '#10b981' }}>
                      {formatCurrency(selectedCustomer.balance)}
                    </span>
                  </div>
                  {Number(cashReceivedAmount) > 0 && (
                    <div style={modalStyles.summaryRow}>
                      <span style={{ color: 'var(--text-secondary)' }}>Cash Received:</span>
                      <span style={{ fontWeight: '600' }}>
                        {formatCurrency(Number(cashReceivedAmount))}
                      </span>
                    </div>
                  )}
                  {(() => {
                    const cashToPay = paymentMethod === 'CASH' ? subtotal : (Number(cashPaidAmount) || 0);
                    const extraCash = Math.max(0, (Number(cashReceivedAmount) || 0) - cashToPay);
                    const appliedDebt = (applyExtraToOutstanding && extraCash > 0) ? extraCash : 0;
                    const changeToReturn = (!applyExtraToOutstanding && extraCash > 0) ? extraCash : 0;
                    
                    let newOutstanding = selectedCustomer.balance;
                    if (paymentMethod === 'CREDIT') {
                      newOutstanding += subtotal;
                    } else if (paymentMethod === 'SPLIT') {
                      newOutstanding += Math.max(0, subtotal - (Number(cashPaidAmount) || 0));
                    }
                    newOutstanding -= appliedDebt;

                    return (
                      <>
                        {appliedDebt > 0 && (
                          <div style={modalStyles.summaryRow}>
                            <span style={{ color: 'var(--text-secondary)' }}>Applied to Outstanding Debt:</span>
                            <span style={{ fontWeight: '600', color: '#10b981' }}>
                              -{formatCurrency(appliedDebt)}
                            </span>
                          </div>
                        )}
                        {changeToReturn > 0 && (
                          <div style={modalStyles.summaryRow}>
                            <span style={{ color: 'var(--text-secondary)' }}>Cash Change to Return:</span>
                            <span style={{ fontWeight: '600', color: '#10b981' }}>
                              {formatCurrency(changeToReturn)}
                            </span>
                          </div>
                        )}
                        <div style={modalStyles.summaryRow}>
                          <span style={{ color: 'var(--text-secondary)' }}>Projected Customer Balance:</span>
                          <span style={{ fontWeight: '750', color: newOutstanding > 0 ? '#ef4444' : '#10b981' }}>
                            {formatCurrency(newOutstanding)}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
              
              <div style={modalStyles.divider}></div>
              
              <div style={{ fontWeight: '700', fontSize: '13px', marginBottom: '6px', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                Items List ({cart.reduce((sum, c) => sum + c.quantity, 0)} total units)
              </div>
              
              <div style={modalStyles.itemsScrollList}>
                {cart.map(c => (
                  <div key={c.id} style={modalStyles.itemLine}>
                    <span>{c.quantity}x {c.name}</span>
                    <span style={{ fontWeight: '600' }}>
                      {formatCurrency(c.unitSize && c.unitSize > 1 ? (c.quantity / c.unitSize) * c.unitPrice : c.quantity * c.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
              
              <div style={modalStyles.divider}></div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: '800' }}>
                <span>Grand Total:</span>
                <span style={{ color: 'var(--primary)' }}>{formatCurrency(subtotal)}</span>
              </div>
            </div>

            <div style={modalStyles.actions}>
              <button 
                onClick={() => setShowApprovalModal(false)} 
                className="btn btn-secondary"
                style={{ flexGrow: 1 }}
                disabled={isSubmitting}
              >
                Go Back
              </button>
              <button 
                onClick={executeCheckout} 
                className="btn btn-primary"
                style={{ flexGrow: 1 }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Finalizing Checkout...' : 'Approve & Complete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Customer Modal */}
      {showAddCustomerModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={modalStyles.modalContent} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px' }}>
              ➕ Quick Register Customer
            </h3>
            
            <form onSubmit={handleQuickRegisterCustomer}>
              <div className="form-group">
                <label>Customer Name *</label>
                <input
                  type="text"
                  required
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="form-input"
                  placeholder="e.g. +91 9999999999"
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={newCustEmail}
                  onChange={(e) => setNewCustEmail(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Street Address</label>
                <input
                  type="text"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  className="form-input"
                />
              </div>

              <div style={modalStyles.actions}>
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="btn btn-secondary"
                  style={{ flexGrow: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flexGrow: 1 }}
                  disabled={isSubmitting}
                >
                  Register & Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Saved Drafts List Modal */}
      {showDraftsModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={{ ...modalStyles.modalContent, width: '90%', maxWidth: '500px' }} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>📂 Saved Sales Drafts</span>
              <button 
                type="button" 
                onClick={() => setShowDraftsModal(false)} 
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '18px' }}
              >
                ✕
              </button>
            </h3>

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              {drafts.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '13px' }}>
                  No manually saved sales drafts found.
                </p>
              ) : (
                drafts.map(draft => {
                  const draftCust = customers.find(c => c.id === draft.partyId);
                  const draftTotal = draft.items.reduce((sum: number, item: any) => sum + (item.quantity * item.unitPrice), 0);
                  
                  return (
                    <div key={draft.id} className="glass-panel" style={{ padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '600' }}>
                          👤 {draftCust ? draftCust.name : 'Anonymous Walk-in'}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          Saved: {new Date(draft.createdAt).toLocaleString()} | {draft.items.length} items
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)' }}>
                          {formatCurrency(draftTotal)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleLoadDraft(draft)}
                          className="btn btn-outline"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(draft.id)}
                          className="btn btn-outline"
                          style={{ padding: '6px', borderColor: 'var(--danger)', color: 'var(--danger)' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowDraftsModal(false)}
              className="btn btn-secondary"
              style={{ width: '100%' }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {showCameraScanner && (
        <BarcodeCameraScanner
          onScan={(scannedSku) => {
            const foundItem = items.find(item => item.sku.toUpperCase() === scannedSku.trim().toUpperCase());
            if (foundItem) {
              addToCart(foundItem);
              showToast(`Added ${foundItem.name} to cart.`, 'success');
            } else {
              showToast(`Item with SKU "${scannedSku}" not found.`, 'error');
            }
            setShowCameraScanner(false);
          }}
          onClose={() => setShowCameraScanner(false)}
        />
      )}
      {showUPIModal && user?.upiId && (
        <UPIPaymentModal
          upiId={user.upiId}
          storeName={user.storeName || 'ShopPulse Store'}
          amount={subtotal}
          onConfirm={() => {
            setShowUPIModal(false);
            executeCheckout();
          }}
          onClose={() => setShowUPIModal(false)}
        />
      )}
    </div>
  );
}

const modalStyles: Record<string, React.CSSProperties> = {
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  modalContent: {
    width: '90%',
    maxWidth: '460px',
    padding: '24px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-glass)'
  },
  summaryBox: {
    background: 'rgba(0, 0, 0, 0.25)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '16px',
    marginBottom: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  summaryRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    alignItems: 'center',
  },
  divider: {
    borderTop: '1px solid var(--border-color)',
    margin: '8px 0',
    height: '0px',
  },
  itemsScrollList: {
    maxHeight: '120px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    paddingRight: '4px',
  },
  itemLine: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
  },
  actions: {
    display: 'flex',
    gap: '12px',
  },
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  posLayout: {
    display: 'grid',
    gridTemplateColumns: '1.7fr 1.3fr',
    gap: '20px',
    alignItems: 'start',
  },
  catalogueCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  cardHeader: {
    padding: '12px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    gap: '16px',
    alignItems: 'center',
    borderRadius: '12px',
  },
  searchWrapper: {
    position: 'relative',
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
  },
  catalogueGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '16px',
  },
  emptyCatalogue: {
    gridColumn: '1 / -1',
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  productCard: {
    padding: '16px',
    borderRadius: '14px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '140px',
    position: 'relative',
    userSelect: 'none',
  },
  prodHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  prodCategory: {
    fontSize: '11px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  skuBadge: {
    fontSize: '10px',
    background: 'rgba(255, 255, 255, 0.05)',
    padding: '2px 6px',
    borderRadius: '4px',
    color: 'var(--text-secondary)',
  },
  prodName: {
    fontSize: '15px',
    fontWeight: '600',
    marginBottom: '16px',
  },
  prodFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 'auto',
  },
  priceContainer: {
    display: 'flex',
    flexDirection: 'column',
  },
  priceLabel: {
    fontSize: '10px',
    color: 'var(--text-muted)',
  },
  priceVal: {
    fontSize: '15px',
    fontWeight: '700',
    color: 'var(--primary)',
  },
  stockBadge: {
    fontSize: '11px',
  },
  cartCountBadge: {
    position: 'absolute',
    top: '-8px',
    right: '-8px',
    background: 'var(--primary-gradient)',
    color: 'white',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '10px',
    fontWeight: 'bold',
    boxShadow: 'var(--shadow-sm)',
  },
  cartCol: {},
  cartPanel: {
    padding: '20px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
  },
  cartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '14px',
    marginBottom: '16px',
  },
  errorAlert: {
    background: 'var(--danger-glow)',
    border: '1px solid var(--danger)',
    color: 'var(--danger)',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px',
  },
  cartItemsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: '260px',
    overflowY: 'auto',
    marginBottom: '16px',
    paddingRight: '4px',
  },
  emptyCartBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    minHeight: '180px',
    border: '1px dashed var(--border-color)',
    borderRadius: '12px',
    background: 'rgba(0, 0, 0, 0.05)',
  },
  cartItemRow: {
    padding: '12px 14px',
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  cartItemMain: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cartItemName: {
    fontSize: '13px',
    fontWeight: '600',
  },
  cartItemSku: {
    fontSize: '10px',
    color: 'var(--text-muted)',
    background: 'var(--border-color)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  cartItemControls: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    borderTop: '1px solid rgba(255, 255, 255, 0.03)',
    paddingTop: '8px',
  },
  cartPriceInput: {
    width: '65px',
    padding: '4px 6px',
    fontSize: '12px',
    textAlign: 'right',
    height: '24px',
    background: 'rgba(0,0,0,0.2)',
  },
  qtyBox: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(0, 0, 0, 0.2)',
    border: '1px solid var(--primary)',
    borderRadius: '8px',
    padding: '4px',
    height: '34px',
  },
  qtyBtn: {
    background: 'none',
    border: 'none',
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: 'var(--text-primary)',
  },
  cartItemTotal: {
    fontSize: '13px',
    fontWeight: '700',
    color: 'var(--text-primary)',
    minWidth: '60px',
    textAlign: 'right',
  },
  removeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px',
  },
  dividerSolid: {
    borderTop: '1px solid var(--border-color)',
    height: '0px',
    margin: '16px 0',
  },
  dividerDotted: {
    borderTop: '2px dashed var(--border-color)',
    height: '0px',
    margin: '12px 0',
  },
  checkoutForm: {
    display: 'flex',
    flexDirection: 'column',
  },
  summaryBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px',
    marginBottom: '20px',
  },
  summaryRow: {
    display: 'flex',
    justifyContent: 'space-between',
  },
  dropdownPopover: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    background: 'var(--bg-surface-solid)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    boxShadow: 'var(--shadow-md)',
    zIndex: 1000,
    marginTop: '4px',
    backdropFilter: 'blur(10px)'
  },
  dropdownOption: {
    padding: '10px 14px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    borderBottom: '1px solid rgba(255, 255, 255, 0.02)',
    transition: 'background 0.2s',
  }
};
// Add hover style trick
if (typeof document !== 'undefined') {
  const styleEl = document.createElement('style');
  styleEl.innerHTML = `
    .customer-search-container div:hover {
      background: rgba(255, 255, 255, 0.04);
    }
  `;
  document.head.appendChild(styleEl);
}
