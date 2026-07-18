import React, { useState, useEffect } from 'react';
import { Search, Trash2, ShoppingBag, ShieldAlert, Camera } from 'lucide-react';
import BarcodeCameraScanner from './BarcodeCameraScanner';

interface PurchaseBillingProps {
  items: any[];
  suppliers: any[];
  onRefresh: () => void;
  onShowInvoice: (invoiceTxGroup: any) => void;
  user: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

interface CartItem {
  id: string; // itemId
  sku: string;
  name: string;
  quantity: number;
  unitCost: number | string; // RATE (Purchase price)
  batchNumber: string;
  expiryDate: string;
  hsn: string;
  discountPercent: number | string;
  gstPercent: number | string;
  sellingPrice: number | string; // M.R.P. (Selling price)
  schemePercent: number | string;
  freeQty: number | string;
}

export default function PurchaseBilling({
  items,
  suppliers,
  onRefresh,
  onShowInvoice,
  user,
  showToast
}: PurchaseBillingProps) {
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

  const [activeSubTab, setActiveSubTab] = useState<'new' | 'pending'>('new');
  
  // Catalogue & Cart States
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Purchase Request Form States
  const [supplierId, setSupplierId] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CREDIT'>('CASH');
  const [notes, setNotes] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().substring(0, 10));

  // Pending Orders States
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Edit Order Modal States
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [editCartItems, setEditCartItems] = useState<any[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSearchTerm, setEditSearchTerm] = useState('');

  // Draft States
  const [drafts, setDrafts] = useState<any[]>([]);
  const [autoSavedDraft, setAutoSavedDraft] = useState<any>(null);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [showDraftsModal, setShowDraftsModal] = useState(false);

  // Quick Supplier Register States
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [newSuppName, setNewSuppName] = useState('');
  const [newSuppPhone, setNewSuppPhone] = useState('');
  const [newSuppEmail, setNewSuppEmail] = useState('');
  const [newSuppAddress, setNewSuppAddress] = useState('');

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);

  // Custom discard-confirmation dialog state
  const [discardTarget, setDiscardTarget] = useState<any>(null);

  const categories = ['All', ...Array.from(new Set(items.map(i => i.category || 'General')))];

  const handleInputFocus = (e: React.FocusEvent<any> | React.MouseEvent<any>) => {
    const target = e.target as HTMLInputElement;
    if (!target || target.type === 'checkbox' || target.type === 'radio' || target.type === 'date') return;

    window.requestAnimationFrame(() => {
      const value = target.value ?? '';
      const length = String(value).length;
      if (typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(length, length);
      }
    });
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const matchingSuppliers = suppliers.filter(s => {
    const q = supplierSearchQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.phone.includes(q);
  });

  const fetchPendingOrders = async () => {
    setLoadingOrders(true);
    try {
      const response = await fetch('http://localhost:5000/api/purchases/orders');
      const data = await response.json();
      if (response.ok) {
        const filtered = data.orders.filter((o: any) => o.status === 'PENDING');
        setPendingOrders(filtered);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchDrafts = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/drafts/purchase');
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
      console.error('Error fetching purchase drafts:', err);
    }
  };

  useEffect(() => {
    fetchPendingOrders();
    fetchDrafts();
  }, []);

  // Handle outside clicks to close supplier dropdown popover
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.supplier-search-container')) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Auto-save active purchase cart changes
  useEffect(() => {
    if (!autoSaveEnabled) return;
    if (cart.length === 0 && !supplierId && !notes) return;

    const delayDebounce = setTimeout(async () => {
      try {
        await fetch('http://localhost:5000/api/drafts/purchase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: 'auto_purchase_draft', // Fixed ID to overwrite
            partyId: supplierId || null,
            paymentMethod,
            items: cart.map(c => ({
              itemId: c.id,
              name: c.name,
              sku: c.sku,
              quantity: c.quantity,
              unitPrice: c.unitCost, // Map cost to unitPrice property inside CartDraftItem interface
              batchNumber: c.batchNumber,
              expiryDate: c.expiryDate,
              hsn: c.hsn,
              discountPercent: c.discountPercent,
              gstPercent: c.gstPercent,
              sellingPrice: c.sellingPrice,
              schemePercent: c.schemePercent,
              freeQty: c.freeQty
            })),
            notes,
            isAutoSaved: true
          })
        });
      } catch (err) {
        console.error('Auto-save purchase failed:', err);
      }
    }, 1500);

    return () => clearTimeout(delayDebounce);
  }, [cart, supplierId, notes, paymentMethod, autoSaveEnabled]);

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
        addToCart(filteredItems[0]);
        setSearchTerm('');
      }
    }
  };

  const addToCart = (product: any) => {
    setError('');
    const existing = cart.find(c => c.id === product.id);
    if (existing) {
      setCart(cart.map(c => 
        c.id === product.id ? { ...c, quantity: c.quantity + 1 } : c
      ));
    } else {
      setCart([...cart, {
        id: product.id,
        sku: product.sku,
        name: product.name,
        quantity: 1,
        unitCost: product.cost,
        batchNumber: '',
        expiryDate: '',
        hsn: product.hsn || '300490',
        discountPercent: 0,
        gstPercent: 5,
        sellingPrice: product.price,
        schemePercent: 0,
        freeQty: 0
      }]);
    }
  };

  const updateCartField = (itemId: string, field: keyof CartItem, val: any) => {
    setCart(cart.map(c => {
      if (c.id === itemId) {
        return { ...c, [field]: val };
      }
      return c;
    }));
  };

  const removeFromCart = (itemId: string) => {
    setCart(cart.filter(c => c.id !== itemId));
  };

  // Math Calculations (Jain Agencies Billing specifications)
  const getTaxableValue = (item: CartItem) => {
    const quantity = Number(item.quantity) || 0;
    const unitCost = parseFloat(item.unitCost as string) || 0;
    const discountPercent = parseFloat(item.discountPercent as string) || 0;
    const schemePercent = parseFloat(item.schemePercent as string) || 0;
    
    const base = quantity * unitCost;
    const discounted = base * (1 - discountPercent / 100);
    return discounted * (1 - schemePercent / 100);
  };

  const getGstAmount = (item: CartItem) => {
    const gstPercent = parseFloat(item.gstPercent as string) || 0;
    return getTaxableValue(item) * (gstPercent / 100);
  };

  const getRowNetAmount = (item: CartItem) => {
    return getTaxableValue(item) + getGstAmount(item);
  };

  const totalTaxable = cart.reduce((sum, c) => sum + getTaxableValue(c), 0);
  const totalGst = cart.reduce((sum, c) => sum + getGstAmount(c), 0);
  const grandTotal = cart.reduce((sum, c) => sum + getRowNetAmount(c), 0);

  // Trigger pre-checkout approval popup
  const handlePreCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Please add at least one item to the cart.');
      return;
    }
    if (paymentMethod === 'CREDIT' && !supplierId) {
      setError('Credit purchase entry requires selecting a supplier account.');
      return;
    }
    setError('');
    setShowApprovalModal(true);
  };

  // Submit Purchase Order as PENDING
  const executePurchaseRequest = async () => {
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:5000/api/purchases/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: supplierId || null,
          paymentMethod,
          notes,
          performedBy: user?.name,
          date: purchaseDate ? new Date(purchaseDate).toISOString() : undefined,
          items: cart.map(c => ({
            itemId: c.id,
            quantity: c.quantity,
            unitCost: c.unitCost,
            batchNumber: c.batchNumber,
            expiryDate: c.expiryDate,
            hsn: c.hsn,
            discountPercent: c.discountPercent,
            gstPercent: c.gstPercent,
            sellingPrice: c.sellingPrice,
            schemePercent: c.schemePercent,
            freeQty: c.freeQty
          }))
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to submit purchase request');

      // Reset states
      setCart([]);
      setSupplierId('');
      setSelectedSupplier(null);
      setNotes('');
      setPurchaseDate(new Date().toISOString().substring(0, 10));
      setShowApprovalModal(false);
      
      // Delete auto-save draft
      try {
        await fetch('http://localhost:5000/api/drafts/purchase/auto_purchase_draft', { method: 'DELETE' });
        setAutoSavedDraft(null);
      } catch (e) {
        console.error(e);
      }

      onRefresh();
      await fetchPendingOrders();
      await fetchDrafts();
      setActiveSubTab('pending');
      showToast("Purchase request submitted successfully!", "success");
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
      const response = await fetch('http://localhost:5000/api/drafts/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partyId: supplierId || null,
          paymentMethod,
          items: cart.map(c => ({
            itemId: c.id,
            name: c.name,
            sku: c.sku,
            quantity: c.quantity,
            unitPrice: c.unitCost, // Map cost as unitPrice
            batchNumber: c.batchNumber,
            expiryDate: c.expiryDate,
            hsn: c.hsn,
            discountPercent: c.discountPercent,
            gstPercent: c.gstPercent,
            sellingPrice: c.sellingPrice,
            schemePercent: c.schemePercent,
            freeQty: c.freeQty
          })),
          notes,
          isAutoSaved: false
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save draft');

      setCart([]);
      setSupplierId('');
      setSelectedSupplier(null);
      setNotes('');
      setPurchaseDate(new Date().toISOString().substring(0, 10));

      // Delete auto-save
      try {
        await fetch('http://localhost:5000/api/drafts/purchase/auto_purchase_draft', { method: 'DELETE' });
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

  // Load draft
  const handleLoadDraft = (draft: any) => {
    const restored = draft.items.map((i: any) => ({
      id: i.itemId,
      sku: i.sku,
      name: i.name,
      quantity: i.quantity,
      unitCost: i.unitPrice,
      batchNumber: i.batchNumber || '',
      expiryDate: i.expiryDate || '',
      hsn: i.hsn || '300490',
      discountPercent: i.discountPercent || 0,
      gstPercent: i.gstPercent || 5,
      sellingPrice: i.sellingPrice || 0,
      schemePercent: i.schemePercent || 0,
      freeQty: i.freeQty || 0
    }));

    setCart(restored);
    setSupplierId(draft.partyId || '');
    if (draft.partyId) {
      const spl = suppliers.find(s => s.id === draft.partyId);
      if (spl) setSelectedSupplier(spl);
    } else {
      setSelectedSupplier(null);
    }
    setNotes(draft.notes || '');
    setPaymentMethod(draft.paymentMethod || 'CASH');

    setShowDraftsModal(false);

    // Delete manual draft
    handleDeleteDraft(draft.id);
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await fetch(`http://localhost:5000/api/drafts/purchase/${draftId}`, { method: 'DELETE' });
      fetchDrafts();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRestoreAutoSave = () => {
    if (!autoSavedDraft) return;
    const restored = autoSavedDraft.items.map((i: any) => ({
      id: i.itemId,
      sku: i.sku,
      name: i.name,
      quantity: i.quantity,
      unitCost: i.unitPrice,
      batchNumber: i.batchNumber || '',
      expiryDate: i.expiryDate || '',
      hsn: i.hsn || '300490',
      discountPercent: i.discountPercent || 0,
      gstPercent: i.gstPercent || 5,
      sellingPrice: i.sellingPrice || 0,
      schemePercent: i.schemePercent || 0,
      freeQty: i.freeQty || 0
    }));
    setCart(restored);
    setSupplierId(autoSavedDraft.partyId || '');
    if (autoSavedDraft.partyId) {
      const spl = suppliers.find(s => s.id === autoSavedDraft.partyId);
      if (spl) setSelectedSupplier(spl);
    }
    setNotes(autoSavedDraft.notes || '');
    setPaymentMethod(autoSavedDraft.paymentMethod || 'CASH');
    setAutoSavedDraft(null);
  };

  const handleDismissAutoSave = async () => {
    if (!autoSavedDraft) return;
    try {
      await fetch('http://localhost:5000/api/drafts/purchase/auto_purchase_draft', { method: 'DELETE' });
      setAutoSavedDraft(null);
    } catch (e) {
      console.error(e);
    }
  };

  // Quick register supplier form submission
  const handleQuickRegisterSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSuppName) return;
    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('http://localhost:5000/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSuppName,
          phone: newSuppPhone,
          email: newSuppEmail,
          address: newSuppAddress
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to register supplier');

      onRefresh();
      setSupplierId(data.id);
      setSelectedSupplier(data);

      setNewSuppName('');
      setNewSuppPhone('');
      setNewSuppEmail('');
      setNewSuppAddress('');
      setSupplierSearchQuery('');
      setShowAddSupplierModal(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Trigger pending order edit modal view
  const handleEditOrderClick = (order: any) => {
    setEditingOrder(order);
    setEditCartItems(order.items.map((i: any) => ({
      itemId: i.itemId,
      name: i.name,
      sku: i.sku,
      quantity: i.quantity,
      unitCost: i.unitCost,
      batchNumber: i.batchNumber || '',
      expiryDate: i.expiryDate || '',
      hsn: i.hsn || '300490',
      discountPercent: i.discountPercent || 0,
      gstPercent: i.gstPercent || 5,
      sellingPrice: i.sellingPrice || 0,
      schemePercent: i.schemePercent || 0,
      freeQty: i.freeQty || 0
    })));
    setEditNotes(order.notes || '');
    setEditDate(order.date ? order.date.substring(0, 10) : new Date().toISOString().substring(0, 10));
    setError('');
    setShowEditModal(true);
  };

  // Edit Cart field updates
  const handleEditFieldChange = (itemId: string, field: string, val: any) => {
    setEditCartItems(editCartItems.map(c => {
      if (c.itemId === itemId) {
        return { ...c, [field]: val };
      }
      return c;
    }));
  };

  const handleRemoveEditItem = (itemId: string) => {
    setEditCartItems(editCartItems.filter(c => c.itemId !== itemId));
  };

  // Save Pending Order modifications
  const executeSaveOrderEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validItems = editCartItems.filter(c => c.quantity > 0);
    if (validItems.length === 0) {
      setError('Please retain at least one item with a quantity greater than zero.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`http://localhost:5000/api/purchases/orders/${editingOrder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: validItems,
          notes: editNotes,
          date: editDate ? new Date(editDate).toISOString() : undefined
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save order updates');

      setShowEditModal(false);
      setEditingOrder(null);
      setEditCartItems([]);
      setEditNotes('');
      setEditDate('');

      onRefresh();
      await fetchPendingOrders();
      showToast("Order changes saved successfully!", "success");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Mark pending order as RECEIVED
  const handleReceiveOrder = async (order: any) => {
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:5000/api/purchases/receive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, performedBy: user?.name })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to receive stock');

      onRefresh();
      await fetchPendingOrders();
      showToast("Purchase order stock received successfully!", "success");

      // Show completed printable invoice sheet
      if (data.ledgerEntry) {
        onShowInvoice({
          id: order.id,
          type: 'IN',
          date: order.date || data.ledgerEntry.date,
          paymentMethod: order.paymentMethod,
          partyId: order.supplierId,
          partyName: order.supplierName || 'Direct Purchase / Walk-in Supplier',
          itemName: order.items.map((i: any) => `${i.quantity}x ${i.name}`).join(', '),
          quantity: order.items.reduce((sum: number, i: any) => sum + i.quantity, 0),
          unitPrice: 0,
          totalPrice: order.totalAmount,
          amount: order.totalAmount,
          notes: order.notes || 'POS Purchase restocking bill',
          isMultiItem: true,
          performedBy: user?.name,
          cartItems: order.items.map((i: any) => ({
            id: i.itemId,
            name: i.name,
            sku: i.sku,
            quantity: i.quantity,
            unitPrice: i.unitCost,
            batchNumber: i.batchNumber,
            expiryDate: i.expiryDate,
            hsn: i.hsn,
            discountPercent: i.discountPercent,
            gstPercent: i.gstPercent,
            sellingPrice: i.sellingPrice,
            schemePercent: i.schemePercent,
            freeQty: i.freeQty
          }))
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Purely discard pending purchase order
  const handleDiscardOrder = async (order: any) => {
    setDiscardTarget(order);   // open custom confirm dialog
  };

  const confirmDiscard = async () => {
    if (!discardTarget) return;
    const order = discardTarget;
    setDiscardTarget(null);
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch(`http://localhost:5000/api/purchases/orders/${order.id}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to discard order');

      showToast("Purchase order discarded successfully.", "success");
      onRefresh();
      await fetchPendingOrders();
    } catch (err: any) {
      showToast(err.message, "error");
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

  const editTaxableTotal = editCartItems.reduce((sum, c) => {
    const quantity = Number(c.quantity) || 0;
    const unitCost = parseFloat(c.unitCost) || 0;
    const discountPercent = parseFloat(c.discountPercent) || 0;
    const schemePercent = parseFloat(c.schemePercent) || 0;

    const base = quantity * unitCost;
    const discounted = base * (1 - discountPercent / 100);
    return sum + (discounted * (1 - schemePercent / 100));
  }, 0);

  const editGstTotal = editCartItems.reduce((sum, c) => {
    const quantity = Number(c.quantity) || 0;
    const unitCost = parseFloat(c.unitCost) || 0;
    const discountPercent = parseFloat(c.discountPercent) || 0;
    const schemePercent = parseFloat(c.schemePercent) || 0;
    const gstPercent = parseFloat(c.gstPercent) || 0;

    const base = quantity * unitCost;
    const discounted = base * (1 - discountPercent / 100);
    const taxable = discounted * (1 - schemePercent / 100);
    return sum + (taxable * (gstPercent / 100));
  }, 0);

  const editSubtotal = editTaxableTotal + editGstTotal;

  return (
    <div style={styles.container} className="animate-fade-in" onFocusCapture={handleInputFocus} onClickCapture={handleInputFocus}>
      
      {/* Sub Tabs Selection (New Request vs Pending List) */}
      <div style={styles.tabRow}>
        <button
          onClick={() => setActiveSubTab('new')}
          style={{
            ...styles.subTabBtn,
            borderBottom: activeSubTab === 'new' ? '3px solid var(--success)' : '3px solid transparent',
            color: activeSubTab === 'new' ? 'var(--success)' : 'var(--text-secondary)'
          }}
        >
          📝 New Purchase Request
        </button>
        <button
          onClick={() => {
            setActiveSubTab('pending');
            fetchPendingOrders();
          }}
          style={{
            ...styles.subTabBtn,
            borderBottom: activeSubTab === 'pending' ? '3px solid var(--success)' : '3px solid transparent',
            color: activeSubTab === 'pending' ? 'var(--success)' : 'var(--text-secondary)'
          }}
        >
          📦 Pending Orders ({pendingOrders.length})
        </button>
      </div>

      {activeSubTab === 'new' ? (
        <div style={styles.posLayout} className="split-layout-responsive">
          
          {/* Left Side: Product Catalogue */}
          <div style={styles.catalogueCol}>
            <div style={styles.cardHeader} className="glass-panel">
              <div style={styles.searchWrapper}>
                <Search size={18} color="var(--text-secondary)" style={styles.searchIcon} />
                <input
                  type="text"
                  placeholder="Search products to purchase..."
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

                  return (
                    <div
                      key={item.id}
                      className="glass-panel interactive-card"
                      style={{
                        ...styles.productCard,
                        border: cartQty > 0 ? '1px solid var(--success)' : '1px solid var(--glass-border)'
                      }}
                      onClick={() => addToCart(item)}
                    >
                      <div style={styles.prodHeader}>
                        <span style={styles.prodCategory}>{item.category}</span>
                        <code style={styles.skuBadge}>{item.sku}</code>
                      </div>
                      <h4 style={styles.prodName}>{item.name}</h4>
                      
                      <div style={styles.prodFooter}>
                        <div style={styles.priceContainer}>
                          <span style={styles.priceLabel}>Standard Cost:</span>
                          <span style={styles.priceVal}>{formatCurrency(item.cost)}</span>
                        </div>
                        
                        <div style={styles.stockBadge}>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: '600' }}>
                            Stock: {item.quantity}
                          </span>
                        </div>
                      </div>

                      {cartQty > 0 && (
                        <div style={{ ...styles.cartCountBadge, background: 'var(--success-gradient)' }}>
                          <span>+{cartQty} restock</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Side: Restocking Cart Panel */}
          <div style={styles.cartCol}>
            <div className="glass-panel" style={styles.cartPanel}>
              <div style={styles.cartHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShoppingBag size={20} color="var(--success)" />
                  <h3 style={{ fontSize: '16px', fontWeight: '700' }}>Purchase Entry Cart</h3>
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
                  <span className="badge badge-success">{cart.reduce((sum, c) => sum + Number(c.quantity), 0)} Items</span>
                </div>
              </div>

              {/* Auto-saved draft restore notification banner */}
              {autoSavedDraft && (
                <div style={{ background: 'var(--warning-glow)', border: '1px solid var(--warning)', color: 'var(--warning)', padding: '10px 12px', borderRadius: '10px', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                  <div style={{ fontWeight: 'bold' }}>⚠️ Recover Unsaved Restocking Cart?</div>
                  <div>We found an auto-saved purchase cart from {new Date(autoSavedDraft.createdAt).toLocaleTimeString()} containing {autoSavedDraft.items.length} items.</div>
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

              {/* Cart Items Scrollable Table Layout (Jain Agencies Bill) */}
              <div style={{ overflowX: 'auto', marginBottom: '16px', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
                {cart.length === 0 ? (
                  <div style={styles.emptyCartBox}>
                    <ShoppingBag size={40} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
                    <p style={{ fontWeight: '500', fontSize: '14px' }}>Purchase Cart is Empty</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '11px', textAlign: 'center', marginTop: '4px' }}>
                      Select items from the catalog on the left to build your restocking bill.
                    </p>
                  </div>
                ) : (
                  <table className="custom-table" style={{ minWidth: '860px', margin: 0 }}>
                    <thead>
                      <tr>
                        <th style={{ width: '100px' }}>Item Description</th>
                        <th style={{ width: '58px', textAlign: 'center' }}>Qty</th>
                        <th style={{ width: '64px', textAlign: 'center' }}>Free Qty</th>
                        <th style={{ width: '92px', textAlign: 'center' }}>Batch</th>
                        <th style={{ width: '92px', textAlign: 'center' }}>Exp</th>
                        <th style={{ width: '84px', textAlign: 'center' }}>Rate</th>
                        <th style={{ width: '80px', textAlign: 'center' }}>Dis%</th>
                        <th style={{ width: '80px', textAlign: 'center' }}>Scheme%</th>
                        <th style={{ width: '80px', textAlign: 'center' }}>GST%</th>
                        <th style={{ width: '84px', textAlign: 'center' }}>MRP</th>
                        <th style={{ width: '90px', textAlign: 'right' }}>Amt</th>
                        <th style={{ width: '34px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map(item => {
                        // Locate matching item in DB to show catalog price as old MRP hint
                        const dbPrice = items.find(p => p.id === item.id)?.price || 0;
                        
                        return (
                          <tr key={item.id}>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontWeight: '600', fontSize: '13px' }}>{item.name}</span>
                                <code style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{item.sku}</code>
                              </div>
                            </td>
                            <td>
                              <input
                                type="text"
                                value={item.quantity === 0 ? '' : item.quantity}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^0-9]/g, '');
                                  updateCartField(item.id, 'quantity', parseInt(val, 10) || 0);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, fontSize: '13px', fontWeight: 'bold', borderColor: 'var(--success)' }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={item.freeQty === 0 ? '' : item.freeQty}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^0-9]/g, '');
                                  updateCartField(item.id, 'freeQty', parseInt(val, 10) || 0);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, fontSize: '13px', fontWeight: 'bold', borderColor: 'var(--success)' }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="BATCH"
                                value={item.batchNumber}
                                onChange={(e) => updateCartField(item.id, 'batchNumber', e.target.value)}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.batchInput }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="MM/YY"
                                maxLength={5}
                                value={item.expiryDate}
                                onChange={(e) => {
                                  // Auto append slash if typing MMYY -> MM/YY
                                  let val = e.target.value;
                                  if (val.length === 2 && !val.includes('/')) {
                                    val = val + '/';
                                  }
                                  updateCartField(item.id, 'expiryDate', val);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.expiryInput }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.unitCost}
                                onChange={(e) => {
                                  const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                  updateCartField(item.id, 'unitCost', sanitized);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.amountInput }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.discountPercent}
                                onChange={(e) => {
                                  const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                  updateCartField(item.id, 'discountPercent', sanitized);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.taxInput }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.schemePercent}
                                onChange={(e) => {
                                  const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                  updateCartField(item.id, 'schemePercent', sanitized);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.taxInput }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.gstPercent}
                                onChange={(e) => {
                                  const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                  updateCartField(item.id, 'gstPercent', sanitized);
                                }}
                                className="form-input"
                                style={{ ...styles.tableInput, ...styles.taxInput }}
                              />
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={item.sellingPrice}
                                  onChange={(e) => {
                                    const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                    updateCartField(item.id, 'sellingPrice', sanitized);
                                  }}
                                  className="form-input"
                                  style={{ ...styles.tableInput, ...styles.amountInput }}
                                />
                                <span style={{ fontSize: '9px', color: 'var(--text-muted)', textAlign: 'center' }}>
                                  Old: {formatCurrency(dbPrice)}
                                </span>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '13px', color: 'var(--text-primary)' }}>
                              {formatCurrency(getRowNetAmount(item))}
                            </td>
                            <td>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                              >
                                <Trash2 size={14} color="var(--text-muted)" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Checkout Form & Totals */}
              <form onSubmit={handlePreCheckout} style={styles.checkoutForm}>
                
                {/* Supplier Selector with Phone/Name Search */}
                <div className="form-group supplier-search-container" style={{ position: 'relative' }}>
                  <label>
                    {paymentMethod === 'CASH' 
                      ? 'Supplier Account (Optional - Prints on Bill)' 
                      : 'Supplier Account (Required for Credit) *'}
                  </label>
                  {selectedSupplier ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--success)', borderRadius: 'var(--input-radius)' }}>
                      <div>
                        <span style={{ fontWeight: '600' }}>👤 {selectedSupplier.name}</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '10px' }}>
                          📞 {selectedSupplier.phone || 'No Phone'} | Owed: {formatCurrency(selectedSupplier.balance)}
                        </span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => {
                          setSupplierId('');
                          setSelectedSupplier(null);
                          setSupplierSearchQuery('');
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
                        placeholder="Type supplier name or phone number..."
                        value={supplierSearchQuery}
                        onChange={(e) => {
                          setSupplierSearchQuery(e.target.value);
                          setDropdownOpen(true);
                        }}
                        onFocus={() => setDropdownOpen(true)}
                        className="form-input"
                      />
                      {dropdownOpen && (
                        <div className="glass-panel" style={styles.dropdownPopover}>
                          {matchingSuppliers.length === 0 ? (
                            <div style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>No supplier matches "{supplierSearchQuery}"</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setNewSuppName(supplierSearchQuery);
                                  setNewSuppPhone(isNaN(Number(supplierSearchQuery)) ? '' : supplierSearchQuery);
                                  setShowAddSupplierModal(true);
                                  setDropdownOpen(false);
                                }}
                                className="btn btn-primary"
                                style={{ width: '100%', fontSize: '12px', padding: '6px' }}
                              >
                                ➕ Register New Supplier
                              </button>
                            </div>
                          ) : (
                            <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
                              {matchingSuppliers.map(s => (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    setSupplierId(s.id);
                                    setSelectedSupplier(s);
                                    setSupplierSearchQuery('');
                                    setDropdownOpen(false);
                                  }}
                                  style={styles.dropdownOption}
                                >
                                  <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{s.name}</span>
                                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                    {s.phone ? ` (${s.phone})` : ' (No Phone)'} — Outstanding: {formatCurrency(s.balance)}
                                  </span>
                                </div>
                              ))}
                              <div style={{ borderTop: '1px solid var(--border-color)', padding: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowAddSupplierModal(true);
                                    setDropdownOpen(false);
                                  }}
                                  className="btn btn-outline"
                                  style={{ width: '100%', fontSize: '12px', padding: '6px' }}
                                >
                                  ➕ Register New Supplier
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
                  <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                      <input
                        type="radio"
                        name="purchasePaymentMethod"
                        value="CASH"
                        checked={paymentMethod === 'CASH'}
                        onChange={() => {
                          setPaymentMethod('CASH');
                          setError('');
                        }}
                        style={{ width: '15px', height: '15px', accentColor: 'var(--success)' }}
                      />
                      <span>💵 Cash Bill</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)', fontSize: '13px' }}>
                      <input
                        type="radio"
                        name="purchasePaymentMethod"
                        value="CREDIT"
                        checked={paymentMethod === 'CREDIT'}
                        onChange={() => {
                          setPaymentMethod('CREDIT');
                          setError('');
                        }}
                        style={{ width: '15px', height: '15px', accentColor: 'var(--primary)' }}
                      />
                      <span>💳 Credit Account</span>
                    </label>
                  </div>
                </div>

                {/* Purchase Bill Date Field */}
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label>Purchase Bill Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="form-input"
                    style={{ fontSize: '13px', padding: '8px 12px' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label>Ledger Notes / Remarks</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Restocking batch invoice #7549"
                    className="form-input"
                    style={{ fontSize: '13px', padding: '8px 12px' }}
                  />
                </div>

                {/* Draft auto save indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                  <input
                    id="togglePurAutoSave"
                    type="checkbox"
                    checked={autoSaveEnabled}
                    onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                    style={{ cursor: 'pointer', accentColor: 'var(--success)' }}
                  />
                  <label htmlFor="togglePurAutoSave" style={{ fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none', margin: '0' }}>
                    Enable real-time background Auto-Save Draft
                  </label>
                </div>

                <div style={styles.dividerSolid}></div>

                {/* Tax Breakdown Summary Block (Jain Agencies style) */}
                <div style={styles.summaryBlock}>
                  <div style={styles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>Taxable Value (Before GST):</span>
                    <span style={{ fontWeight: '600' }}>{formatCurrency(totalTaxable)}</span>
                  </div>
                  <div style={styles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>CGST Amount ({(totalGst > 0 ? (totalGst / totalTaxable * 100 / 2).toFixed(1) : '2.5')}%):</span>
                    <span>{formatCurrency(totalGst / 2)}</span>
                  </div>
                  <div style={styles.summaryRow}>
                    <span style={{ color: 'var(--text-secondary)' }}>SGST Amount ({(totalGst > 0 ? (totalGst / totalTaxable * 100 / 2).toFixed(1) : '2.5')}%):</span>
                    <span>{formatCurrency(totalGst / 2)}</span>
                  </div>
                  <div style={styles.dividerDotted}></div>
                  <div style={{ ...styles.summaryRow, fontSize: '18px', fontWeight: '700' }}>
                    <span>Grand Total Cost:</span>
                    <span style={{ color: 'var(--success)' }}>{formatCurrency(grandTotal)}</span>
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right', marginBottom: '10px' }}>
                  Purchaser: <strong style={{ color: 'var(--text-primary)' }}>{user?.name || 'Operator'}</strong>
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
                    className="btn btn-success"
                    style={{ flexGrow: 2, padding: '12px', fontWeight: '600', background: 'var(--success-gradient)' }}
                    disabled={isSubmitting || cart.length === 0}
                  >
                    {isSubmitting ? 'Recording...' : 'Confirm Request'}
                  </button>
                </div>
              </form>

            </div>
          </div>

        </div>
      ) : (
        /* Tab 2: Pending Orders List view */
        <div style={pendingOrdersStyles.pendingContainer}>
          {loadingOrders && pendingOrders.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', textAlign: 'center', padding: '40px' }}>
              Loading pending purchase orders...
            </p>
          ) : pendingOrders.length === 0 ? (
            <div className="glass-panel" style={{ padding: '60px 40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <ShoppingBag size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
              <h4 style={{ fontWeight: '700', fontSize: '16px', marginBottom: '6px' }}>No Pending Purchase Orders</h4>
              <p style={{ fontSize: '13px' }}>All restock requests have been processed and stock has been received.</p>
            </div>
          ) : (
            <div style={pendingOrdersStyles.ordersGrid}>
              {pendingOrders.map(order => (
                <div key={order.id} className="glass-panel" style={pendingOrdersStyles.orderCard}>
                  <div style={pendingOrdersStyles.cardHeader}>
                    <div>
                      <h4 style={{ fontWeight: '700', fontSize: '15px' }}>Order: {order.id}</h4>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        Requested: {new Date(order.date).toLocaleDateString()}
                      </span>
                    </div>
                    <span className={`badge ${order.paymentMethod === 'CASH' ? 'badge-success' : 'badge-primary'}`} style={{ fontSize: '10px' }}>
                      {order.paymentMethod === 'CASH' ? '💵 Cash' : '💳 Credit'}
                    </span>
                  </div>

                  <div style={pendingOrdersStyles.divider}></div>

                  <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Supplier:</span>
                      <span style={{ fontWeight: '600' }}>{order.supplierName}</span>
                    </div>
                    {order.notes && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Notes:</span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{order.notes}</span>
                      </div>
                    )}
                  </div>

                  <div style={pendingOrdersStyles.divider}></div>

                  <h5 style={{ fontWeight: '700', fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    Ordered Items List
                  </h5>

                  <div style={pendingOrdersStyles.itemsBox}>
                    {order.items.map((item: any, idx: number) => {
                      const base = item.quantity * item.unitCost;
                      const disc = base * ((item.discountPercent || 0) / 100);
                      const taxable = (base - disc) * (1 - (item.schemePercent || 0) / 100);
                      const net = taxable * (1 + (item.gstPercent || 0) / 100);
                      
                      return (
                        <div key={idx} style={pendingOrdersStyles.itemRow}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span>
                              {item.quantity}
                              {item.freeQty > 0 ? ` (+${item.freeQty} Free)` : ''}x {item.name}{' '}
                              <code style={{ fontSize: '9px', color: 'var(--text-muted)' }}>({item.sku})</code>
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                              Batch: {item.batchNumber || 'N/A'} | Exp: {item.expiryDate || 'N/A'} | GST: {item.gstPercent || 0}% | Scheme: {item.schemePercent || 0}%
                            </span>
                          </div>
                          <span style={{ fontWeight: '600' }}>{formatCurrency(net)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div style={pendingOrdersStyles.divider}></div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Order Value:</span>
                      <span style={{ fontSize: '16px', fontWeight: '800', color: 'var(--success)' }}>
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {hasPermission(user, 'deleteBill') && (
                        <button
                          onClick={() => handleDiscardOrder(order)}
                          className="btn btn-outline"
                          style={{ padding: '6px 10px', fontSize: '11px', fontWeight: '600', borderColor: 'var(--danger)', color: 'var(--danger)' }}
                          disabled={isSubmitting}
                        >
                          Discard 🗑️
                        </button>
                      )}
                      <button
                        onClick={() => handleEditOrderClick(order)}
                        className="btn btn-outline"
                        style={{ padding: '6px 10px', fontSize: '11px', fontWeight: '600' }}
                        disabled={isSubmitting}
                      >
                        Edit ✏️
                      </button>
                      <button
                        onClick={() => handleReceiveOrder(order)}
                        className="btn btn-success"
                        style={{ padding: '6px 12px', fontSize: '11px', fontWeight: '700' }}
                        disabled={isSubmitting}
                      >
                        Receive 📦
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Purchase Request Approval Modal */}
      {showApprovalModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={{ ...modalStyles.modalContent, width: '90%', maxWidth: '520px' }} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🔔 Confirm Purchase Request</span>
            </h3>
            
            <p style={{ fontSize: '14px', marginBottom: '16px', color: 'var(--text-secondary)' }}>
              Are you sure you want to submit this purchase order request? It will sit in pending state until received.
            </p>

            <div style={modalStyles.summaryBox}>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Supplier Account:</span>
                <span style={{ fontWeight: '600' }}>
                  {selectedSupplier ? selectedSupplier.name : 'Direct Purchase / Walk-in'}
                </span>
              </div>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Billing Method:</span>
                <span className={`badge ${paymentMethod === 'CASH' ? 'badge-success' : 'badge-primary'}`} style={{ fontSize: '11px' }}>
                  {paymentMethod === 'CASH' ? '💵 Cash' : '💳 Credit (On Account)'}
                </span>
              </div>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Bill Date:</span>
                <span style={{ fontWeight: '600' }}>
                  {new Date(purchaseDate).toLocaleDateString()}
                </span>
              </div>
              
              <div style={modalStyles.divider}></div>
              
              <div style={{ fontWeight: '700', fontSize: '13px', marginBottom: '6px', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                Requested Items ({cart.reduce((sum, c) => sum + Number(c.quantity), 0)} total units)
              </div>
              
              <div style={modalStyles.itemsScrollList}>
                {cart.map(c => {
                  const free = Number(c.freeQty) || 0;
                  return (
                    <div key={c.id} style={modalStyles.itemLine}>
                      <span>{c.quantity}{free > 0 ? ` (+${free} Free)` : ''}x {c.name}</span>
                      <span style={{ fontWeight: '600' }}>{formatCurrency(getRowNetAmount(c))}</span>
                    </div>
                  );
                })}
              </div>
              
              <div style={modalStyles.divider}></div>

              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>Taxable Value:</span>
                <span>{formatCurrency(totalTaxable)}</span>
              </div>
              <div style={modalStyles.summaryRow}>
                <span style={{ color: 'var(--text-secondary)' }}>GST (CGST+SGST):</span>
                <span>{formatCurrency(totalGst)}</span>
              </div>

              <div style={modalStyles.divider}></div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: '800' }}>
                <span>Estimated Cost:</span>
                <span style={{ color: 'var(--success)' }}>{formatCurrency(grandTotal)}</span>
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
                onClick={executePurchaseRequest} 
                className="btn btn-primary"
                style={{ flexGrow: 1 }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Requesting...' : 'Approve & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Pending Purchase Order Modal */}
      {showEditModal && editingOrder && (
        <div style={modalStyles.modalOverlay}>
          <div style={{ ...modalStyles.modalContent, width: '95%', maxWidth: '980px' }} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>✏️ Edit Pending Order: {editingOrder.id}</span>
            </h3>

            {error && (
              <div style={{ ...styles.errorAlert, marginBottom: '14px', padding: '8px 12px' }}>
                <ShieldAlert size={14} />
                <span>{error}</span>
              </div>
            )}

            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
              Modify order quantities, rates, batch numbers, discounts, and GST components:
            </p>

            <form onSubmit={executeSaveOrderEdits} style={{ display: 'flex', flexDirection: 'column' }}>
              
              {/* Product search box inside order edit modal to support adding/removing items */}
              <div className="form-group" style={{ marginBottom: '16px', position: 'relative' }}>
                <label style={{ fontWeight: '600', fontSize: '13px', color: 'var(--text-primary)' }}>Add Catalog Item to Order</label>
                <input
                  type="text"
                  placeholder="Type product name or SKU to add..."
                  value={editSearchTerm}
                  onChange={(e) => setEditSearchTerm(e.target.value)}
                  className="form-input"
                  style={{ width: '100%', padding: '10px 14px' }}
                />
                {editSearchTerm && (
                  <div className="glass-panel" style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 10000,
                    maxHeight: '200px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface-solid)',
                    boxShadow: 'var(--shadow-lg)',
                    borderRadius: '8px',
                    marginTop: '4px'
                  }}>
                    {items.filter(item => 
                      item.name.toLowerCase().includes(editSearchTerm.toLowerCase()) ||
                      item.sku.toLowerCase().includes(editSearchTerm.toLowerCase())
                    ).map(item => (
                      <div
                        key={item.id}
                        onClick={() => {
                          const exists = editCartItems.find(c => c.itemId === item.id);
                          if (exists) {
                            setEditCartItems(editCartItems.map(c => 
                              c.itemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
                            ));
                          } else {
                            setEditCartItems([...editCartItems, {
                              itemId: item.id,
                              name: item.name,
                              sku: item.sku,
                              quantity: 1,
                              unitCost: item.cost,
                              batchNumber: '',
                              expiryDate: '',
                              hsn: item.hsn || '300490',
                              discountPercent: 0,
                              gstPercent: 5,
                              sellingPrice: item.price,
                              schemePercent: 0,
                              freeQty: 0
                            }]);
                          }
                          setEditSearchTerm('');
                          showToast(`Added ${item.name} to editing cart`, 'info');
                        }}
                        style={{
                          padding: '10px 12px',
                          cursor: 'pointer',
                          borderBottom: '1px solid var(--border-color)',
                          fontSize: '13px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(99, 102, 241, 0.08)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                      >
                        <div>
                          <strong style={{ color: 'var(--text-primary)' }}>{item.name}</strong>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '8px' }}>({item.sku})</span>
                        </div>
                        <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '600' }}>Add +</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '10px', maxHeight: '280px', marginBottom: '14px' }}>
                <table className="custom-table" style={{ minWidth: '980px', margin: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ width: '180px' }}>Item Description</th>
                      <th style={{ width: '58px', textAlign: 'center' }}>Qty</th>
                      <th style={{ width: '64px', textAlign: 'center' }}>Free Qty</th>
                      <th style={{ width: '120px', textAlign: 'center' }}>Batch</th>
                      <th style={{ width: '120px', textAlign: 'center' }}>Exp</th>
                      <th style={{ width: '84px', textAlign: 'center' }}>Rate</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>Dis%</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>Scheme%</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>GST%</th>
                      <th style={{ width: '84px', textAlign: 'center' }}>MRP</th>
                      <th style={{ width: '90px', textAlign: 'right' }}>Amt</th>
                      <th style={{ width: '34px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {editCartItems.map((item, idx) => {
                      const quantity = Number(item.quantity) || 0;
                      const unitCost = parseFloat(item.unitCost) || 0;
                      const discountPercent = parseFloat(item.discountPercent) || 0;
                      const schemePercent = parseFloat(item.schemePercent) || 0;
                      const gstPercent = parseFloat(item.gstPercent) || 0;

                      const base = quantity * unitCost;
                      const discounted = base * (1 - discountPercent / 100);
                      const taxable = discounted * (1 - schemePercent / 100);
                      const net = taxable * (1 + gstPercent / 100);
                      
                      return (
                        <tr key={idx}>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              <span style={{ fontWeight: '600' }}>{item.name}</span>
                              <code style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{item.sku}</code>
                            </div>
                          </td>
                          <td>
                            <input
                              type="text"
                              value={item.quantity === 0 ? '' : item.quantity}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                handleEditFieldChange(item.itemId, 'quantity', parseInt(val, 10) || 0);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, fontSize: '13px', fontWeight: 'bold', borderColor: 'var(--success)' }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              value={item.freeQty === 0 ? '' : item.freeQty}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                handleEditFieldChange(item.itemId, 'freeQty', parseInt(val, 10) || 0);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, fontSize: '13px', fontWeight: 'bold', borderColor: 'var(--success)' }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              value={item.batchNumber}
                              onChange={(e) => handleEditFieldChange(item.itemId, 'batchNumber', e.target.value)}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.batchInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              maxLength={5}
                              value={item.expiryDate}
                              onChange={(e) => {
                                let val = e.target.value;
                                if (val.length === 2 && !val.includes('/')) {
                                  val = val + '/';
                                }
                                handleEditFieldChange(item.itemId, 'expiryDate', val);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.expiryInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.unitCost}
                              onChange={(e) => {
                                const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                handleEditFieldChange(item.itemId, 'unitCost', sanitized);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.amountInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.discountPercent}
                              onChange={(e) => {
                                const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                handleEditFieldChange(item.itemId, 'discountPercent', sanitized);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.taxInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.schemePercent}
                              onChange={(e) => {
                                const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                handleEditFieldChange(item.itemId, 'schemePercent', sanitized);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.taxInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.gstPercent}
                              onChange={(e) => {
                                const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                handleEditFieldChange(item.itemId, 'gstPercent', sanitized);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.taxInput }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.sellingPrice}
                              onChange={(e) => {
                                const sanitized = e.target.value.replace(/[^0-9.]/g, '');
                                handleEditFieldChange(item.itemId, 'sellingPrice', sanitized);
                              }}
                              className="form-input"
                              style={{ ...styles.tableInput, ...styles.amountInput }}
                            />
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: '700', fontSize: '13px' }}>
                            {formatCurrency(net)}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleRemoveEditItem(item.itemId)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                            >
                              <Trash2 size={14} color="var(--danger)" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Editable Purchase Date inside order edit modal */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Purchase Bill Date</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="form-input"
                    style={{ fontSize: '13px', padding: '8px 12px' }}
                  />
                </div>
                <div className="form-group">
                  <label>Order Notes / Remarks</label>
                  <input
                    type="text"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="form-input"
                    style={{ fontSize: '13px', padding: '8px 12px' }}
                  />
                </div>
              </div>

              <div style={{ ...pendingOrdersStyles.divider, margin: '8px 0 14px' }}></div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Adjusted Total Value (Tax Included):</span>
                <span style={{ fontSize: '18px', fontWeight: '800', color: 'var(--success)' }}>
                  {formatCurrency(editSubtotal)}
                </span>
              </div>

              <div style={modalStyles.actions}>
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setEditingOrder(null); }}
                  className="btn btn-secondary"
                  style={{ flexGrow: 1 }}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flexGrow: 1 }}
                  disabled={isSubmitting || editCartItems.length === 0}
                >
                  {isSubmitting ? 'Saving Edits...' : 'Save Order Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Supplier Modal */}
      {showAddSupplierModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={modalStyles.modalContent} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px' }}>
              ➕ Quick Register Supplier
            </h3>
            
            <form onSubmit={handleQuickRegisterSupplier}>
              <div className="form-group">
                <label>Supplier Name *</label>
                <input
                  type="text"
                  required
                  value={newSuppName}
                  onChange={(e) => setNewSuppName(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  value={newSuppPhone}
                  onChange={(e) => setNewSuppPhone(e.target.value)}
                  className="form-input"
                  placeholder="e.g. +91 9999999999"
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={newSuppEmail}
                  onChange={(e) => setNewSuppEmail(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Street Address</label>
                <input
                  type="text"
                  value={newSuppAddress}
                  onChange={(e) => setNewSuppAddress(e.target.value)}
                  className="form-input"
                />
              </div>

              <div style={modalStyles.actions}>
                <button
                  type="button"
                  onClick={() => setShowAddSupplierModal(false)}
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

      {/* Saved Purchase Drafts List Modal */}
      {showDraftsModal && (
        <div style={modalStyles.modalOverlay}>
          <div style={{ ...modalStyles.modalContent, width: '90%', maxWidth: '500px' }} className="glass-panel glass-shadow animate-fade-in">
            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>📂 Saved Purchase Drafts</span>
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
                  No manually saved purchase drafts found.
                </p>
              ) : (
                drafts.map(draft => {
                  const draftSpl = suppliers.find(s => s.id === draft.partyId);
                  const draftTotal = draft.items.reduce((sum: number, item: any) => {
                    const base = item.quantity * item.unitPrice;
                    const disc = base * ((item.discountPercent || 0) / 100);
                    return sum + (base - disc) * (1 + (item.gstPercent || 0) / 100);
                  }, 0);
                  
                  return (
                    <div key={draft.id} className="glass-panel" style={{ padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '600' }}>
                          👤 {draftSpl ? draftSpl.name : 'Anonymous / Walk-in'}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          Saved: {new Date(draft.createdAt).toLocaleString()} | {draft.items.length} items
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--success)' }}>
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

      {/* Custom Discard Confirmation Dialog */}
      {discardTarget && (
        <div style={modalStyles.modalOverlay} onClick={() => setDiscardTarget(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel animate-fade-in"
            style={{
              width: '100%',
              maxWidth: '420px',
              padding: '28px 28px 24px',
              borderRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Icon + Title */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div style={{
                width: '44px', height: '44px', borderRadius: '12px',
                background: 'rgba(239,68,68,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Trash2 size={22} color="var(--danger)" />
              </div>
              <div>
                <h4 style={{ fontWeight: '700', fontSize: '16px', margin: '0 0 6px', color: 'var(--text-primary)' }}>
                  Discard Purchase Order?
                </h4>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: '1.5' }}>
                  You are about to permanently discard pending purchase entry&nbsp;
                  <strong style={{ color: 'var(--danger)' }}>{discardTarget.id}</strong>.
                  This action <strong>cannot be undone</strong>.
                </p>
              </div>
            </div>

            {/* Divider */}
            <div style={{ borderTop: '1px solid var(--border-color)' }} />

            {/* Actions */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                className="btn btn-outline"
                style={{ minWidth: '90px' }}
                onClick={() => setDiscardTarget(null)}
                disabled={isSubmitting}
              >
                No, Keep It
              </button>
              <button
                className="btn btn-danger"
                style={{ minWidth: '120px' }}
                onClick={confirmDiscard}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Discarding…' : '🗑️ Yes, Discard'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showCameraScanner && (
        <BarcodeCameraScanner
          onScan={(scannedSku) => {
            const foundItem = items.find(item => item.sku.toUpperCase() === scannedSku.trim().toUpperCase());
            if (foundItem) {
              addToCart(foundItem);
              showToast(`Added ${foundItem.name} to purchase list.`, 'success');
            } else {
              showToast(`Item with SKU "${scannedSku}" not found.`, 'error');
            }
            setShowCameraScanner(false);
          }}
          onClose={() => setShowCameraScanner(false)}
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

const pendingOrdersStyles: Record<string, React.CSSProperties> = {
  pendingContainer: {
    paddingBottom: '20px',
  },
  ordersGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
    gap: '20px',
  },
  orderCard: {
    padding: '18px',
    borderRadius: '14px',
    display: 'flex',
    flexDirection: 'column',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'start',
  },
  divider: {
    borderTop: '1px solid var(--border-color)',
    margin: '12px 0',
    height: '0px',
  },
  itemsBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    maxHeight: '120px',
    overflowY: 'auto',
    background: 'rgba(0,0,0,0.15)',
    borderRadius: '8px',
    padding: '8px 12px',
  },
  itemRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
  },
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  tabRow: {
    display: 'flex',
    gap: '24px',
    borderBottom: '1px solid var(--border-color)',
    marginBottom: '20px',
    paddingBottom: '4px',
  },
  subTabBtn: {
    background: 'none',
    border: 'none',
    padding: '8px 12px',
    fontSize: '14px',
    fontWeight: '700',
    cursor: 'pointer',
    transition: 'all 0.2s',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  posLayout: {
    display: 'grid',
    gridTemplateColumns: '1fr 2fr', // Swivel layout ratio slightly to favor wide table container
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
    gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
    gap: '12px',
  },
  emptyCatalogue: {
    gridColumn: '1 / -1',
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  productCard: {
    padding: '12px',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '125px',
    position: 'relative',
    userSelect: 'none',
  },
  prodHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px',
  },
  prodCategory: {
    fontSize: '10px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  skuBadge: {
    fontSize: '9px',
    background: 'rgba(255, 255, 255, 0.05)',
    padding: '1px 4px',
    borderRadius: '3px',
    color: 'var(--text-secondary)',
  },
  prodName: {
    fontSize: '13px',
    fontWeight: '600',
    marginBottom: '10px',
    lineHeight: '1.2'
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
    fontSize: '9px',
    color: 'var(--text-muted)',
  },
  priceVal: {
    fontSize: '13px',
    fontWeight: '700',
    color: 'var(--success)',
  },
  stockBadge: {
    fontSize: '10px',
  },
  cartCountBadge: {
    position: 'absolute',
    top: '-6px',
    right: '-6px',
    color: 'white',
    padding: '1px 6px',
    borderRadius: '8px',
    fontSize: '9px',
    fontWeight: 'bold',
    boxShadow: 'var(--shadow-sm)',
  },
  cartCol: {},
  cartPanel: {
    padding: '18px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
  },
  cartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '12px',
    marginBottom: '14px',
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
  emptyCartBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '30px 15px',
    minHeight: '160px',
    background: 'transparent',
  },
  tableInput: {
    width: '100%',
    height: '32px',
    padding: '4px 6px',
    fontSize: '12px',
    textAlign: 'center' as const,
    borderRadius: '8px',
    background: 'rgba(0, 0, 0, 0.18)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    color: '#ffffff',
    outline: 'none',
    fontWeight: '600'
  },
  taxInput: {
    height: '32px',
    padding: '4px 6px',
    fontSize: '12px',
    fontWeight: '700',
    minWidth: '68px',
    width: '100%'
  },
  batchInput: {
    minWidth: '82px',
    width: '100%'
  },
  expiryInput: {
    minWidth: '82px',
    width: '100%'
  },
  amountInput: {
    minWidth: '76px',
    width: '100%',
    fontSize: '12px'
  },
  dividerSolid: {
    borderTop: '1px solid var(--border-color)',
    height: '0px',
    margin: '14px 0',
  },
  dividerDotted: {
    borderTop: '2px dashed var(--border-color)',
    height: '0px',
    margin: '10px 0',
  },
  checkoutForm: {
    display: 'flex',
    flexDirection: 'column',
  },
  summaryBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
    fontSize: '13px',
    marginBottom: '16px',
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
