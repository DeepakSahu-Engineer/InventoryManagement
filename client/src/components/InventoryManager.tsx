import { useState } from 'react';
import {
  Search,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  X,
  AlertCircle,
  Edit,
  Barcode,
  Camera
} from 'lucide-react';
import BarcodeLabelModal from './BarcodeLabelModal';
import BarcodeCameraScanner from './BarcodeCameraScanner';

interface InventoryManagerProps {
  items: any[];
  suppliers: any[];
  customers: any[];
  onRefresh: () => void;
  onShowInvoice: (tx: any) => void;
  user: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export default function InventoryManager({
  items,
  suppliers,
  customers,
  onRefresh,
  onShowInvoice,
  user,
  showToast
}: InventoryManagerProps) {
  const getPackSizeMultiplier = (_packSize?: any): number => {
    return 1;
  };
  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const formatCurrency = (val: number) => {
    const isRupee = user?.currency === 'INR';
    return new Intl.NumberFormat(isRupee ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: isRupee ? 'INR' : 'USD'
    }).format(val);
  };

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTxModal, setShowTxModal] = useState(false);
  const [txType, setTxType] = useState<'IN' | 'OUT'>('IN');
  const [selectedItem, setSelectedItem] = useState<any>(null);

  // Form states - Add/Edit Item
  const [isEditing, setIsEditing] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const [itemName, setItemName] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCat, setItemCat] = useState('');
  const [itemMinStock, setItemMinStock] = useState('5');
  const [itemPrice, setItemPrice] = useState('0');
  const [itemCost, setItemCost] = useState('0');
  const [itemSupplierId, setItemSupplierId] = useState('');
  
  // Medicine Master fields
  const [itemPackSize, setItemPackSize] = useState('');
  const [itemCompany, setItemCompany] = useState('');
  const [itemFormula, setItemFormula] = useState('');
  const [itemUnitSize, setItemUnitSize] = useState('');
  const [itemShortName, setItemShortName] = useState('');
  const [itemRackNo, setItemRackNo] = useState('');
  const [itemGstPercent, setItemGstPercent] = useState('5');
  const [itemUnactive, setItemUnactive] = useState(false);
  const [itemAlert, setItemAlert] = useState(false);
  const [itemHsnCode, setItemHsnCode] = useState('3004');

  // Form states - Transaction
  const [txQty, setTxQty] = useState('');
  const [txPrice, setTxPrice] = useState('');
  const [txPartyId, setTxPartyId] = useState('');
  const [txNotes, setTxNotes] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().substring(0, 10));

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Barcode / Scanner States
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [barcodeItem, setBarcodeItem] = useState<any>(null);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'search' | 'sku'>('search');

  // Filter Categories
  const categories = ['All', ...Array.from(new Set(items.map(i => i.category || 'General')))];

  // Filter items list
  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const resetForm = () => {
    setItemName('');
    setItemSku('');
    setItemDesc('');
    setItemCat('');
    setItemMinStock('5');
    setItemPrice('0');
    setItemCost('0');
    setItemSupplierId('');
    setItemPackSize('');
    setItemCompany('');
    setItemFormula('');
    setItemUnitSize('');
    setItemShortName('');
    setItemRackNo('');
    setItemGstPercent('5');
    setItemUnactive(false);
    setItemAlert(false);
    setItemHsnCode('3004');
    setIsEditing(false);
    setEditingItemId(null);
    setError('');
  };

  const openEditModal = (item: any) => {
    setIsEditing(true);
    setEditingItemId(item.id);
    setItemName(item.name || '');
    setItemSku(item.sku || '');
    setItemDesc(item.description || '');
    setItemCat(item.category || '');
    setItemMinStock(item.minStockLevel?.toString() || '5');
    setItemPrice(item.price?.toString() || '0');
    setItemCost(item.cost?.toString() || '0');
    setItemSupplierId(item.supplierId || '');
    setItemPackSize(item.packSize || '');
    setItemCompany(item.company || '');
    setItemFormula(item.formula || '');
    setItemUnitSize(item.unitSize?.toString() || '');
    setItemShortName(item.shortName || '');
    setItemRackNo(item.rackNo || '');
    setItemGstPercent(item.gstPercent?.toString() || '5');
    setItemUnactive(!!item.unactive);
    setItemAlert(!!item.alert);
    setItemHsnCode(item.hsnCode || '3004');
    setError('');
    setShowAddModal(true);
  };

  // Core save logic shared by both submit handlers
  const saveItemPayload = async (): Promise<boolean> => {
    if (!itemName) {
      setError('Item name is required.');
      return false;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const url = isEditing
        ? `http://localhost:5000/api/items/${editingItemId}`
        : 'http://localhost:5000/api/items';
      const method = isEditing ? 'PUT' : 'POST';
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: itemName,
          sku: itemSku,
          description: itemDesc,
          category: itemCat,
          minStockLevel: itemMinStock,
          price: itemPrice,
          cost: itemCost,
          supplierId: itemSupplierId || null,
          packSize: itemPackSize,
          company: itemCompany,
          formula: itemFormula,
          unitSize: itemUnitSize ? Number(itemUnitSize) : undefined,
          shortName: itemShortName,
          rackNo: itemRackNo,
          gstPercent: itemGstPercent ? Number(itemGstPercent) : undefined,
          unactive: itemUnactive,
          alert: itemAlert,
          hsnCode: itemHsnCode
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save item');
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Add/Edit Item Submit — closes modal after save
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveItemPayload();
    if (ok) {
      resetForm();
      setShowAddModal(false);
      onRefresh();
    }
  };

  // Register current item and immediately open a blank form for next entry
  const handleAddItemAndNew = async (e: React.MouseEvent) => {
    e.preventDefault();
    const ok = await saveItemPayload();
    if (ok) {
      showToast(`"${itemName}" registered! Enter next item.`, 'success');
      onRefresh();
      resetForm();          // clear all fields — modal stays open
    }
  };

  const [txPaymentMethod, setTxPaymentMethod] = useState<'CASH' | 'CREDIT'>('CASH');

  // Open transaction modal (Stock IN / OUT)
  const openTxModal = (type: 'IN' | 'OUT', item: any) => {
    setTxType(type);
    setSelectedItem(item);
    setTxQty('');
    setTxPrice(type === 'IN' ? item.cost.toString() : item.price.toString());
    setTxPartyId(type === 'IN' ? (item.supplierId || '') : '');
    setTxPaymentMethod('CASH');
    setTxNotes('');
    setError('');
    setShowTxModal(true);
  };

  // Handle Stock IN / OUT Transaction Submit
  const handleRecordTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txQty || Number(txQty) <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (txPaymentMethod === 'CREDIT' && !txPartyId) {
      setError('Credit transactions require selecting a registered customer or supplier.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const packSizeMult = getPackSizeMultiplier(selectedItem.packSize);
      const unitSizeMult = selectedItem.unitSize && selectedItem.unitSize > 0 ? selectedItem.unitSize : 1;
      const finalQuantity = Number(txQty) * unitSizeMult * packSizeMult;

      const response = await fetch('http://localhost:5000/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selectedItem.id,
          type: txType,
          quantity: finalQuantity,
          unitPrice: txPrice,
          partyId: txPartyId || null,
          notes: txNotes,
          paymentMethod: txPaymentMethod,
          date: new Date(txDate).toISOString(),
          performedBy: user?.name
        })
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Failed to process transaction');

      showToast(`Stock ${txType === 'IN' ? 'IN (Purchase)' : 'OUT (Sale)'} processed successfully!`, 'success');
      setShowTxModal(false);
      onRefresh();

      // Trigger the invoice receipt popup!
      if (data.transaction) {
        onShowInvoice({
          ...data.transaction,
          performedBy: user?.name,
          itemName: selectedItem.name,
          partyName: txPartyId 
            ? (txType === 'IN' 
                ? suppliers.find(s => s.id === txPartyId)?.name 
                : customers.find(c => c.id === txPartyId)?.name)
            : 'Cash Counter / Walk-in'
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this item? This does not alter historical ledger statements but deletes the item record.')) return;
    try {
      const res = await fetch(`http://localhost:5000/api/items/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to delete item');
      }
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div style={styles.container}>
      {/* Search & Actions Bar */}
      <div style={styles.filtersBar} className="glass-panel">
        <div style={styles.searchWrapper}>
          <Search size={18} color="var(--text-secondary)" style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by Name or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-input"
            style={{ ...styles.searchInput, paddingRight: '40px' }}
          />
          <button
            onClick={() => { setScannerTarget('search'); setShowCameraScanner(true); }}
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

        <div style={styles.filterActions}>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="form-input"
            style={styles.selectFilter}
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <button onClick={() => { resetForm(); setShowAddModal(true); }} className="btn btn-primary">
            <Plus size={16} />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Items Table */}
      <div className="glass-panel" style={{ padding: '4px' }}>
        <div className="table-container">
          {filteredItems.length === 0 ? (
            <div style={styles.emptyState}>No items match the current search filters.</div>
          ) : (
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th style={{ textAlign: 'center' }}>Quantity</th>
                  <th style={{ textAlign: 'center' }}>unit size</th>
                  <th>purchase price/ quantity</th>
                  <th>Selling Price / quantity</th>
                  <th style={{ textAlign: 'center' }}>Stock Actions</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const isLow = item.quantity <= item.minStockLevel;
                  const unitSize = item.unitSize && item.unitSize > 0 ? item.unitSize : 1;
                  const packQty = unitSize > 1 ? item.quantity / unitSize : item.quantity;
                  const displayPackQty = packQty % 1 === 0 ? packQty.toString() : packQty.toFixed(2);
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={styles.itemNameCol}>
                          <span style={styles.itemNameText}>{item.name}</span>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginTop: '2px' }}>
                            <code style={styles.skuBadge}>{item.sku}</code>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>| {item.category || 'General'}</span>
                          </div>
                          {item.description && (
                            <span style={styles.itemDescText}>{item.description}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={styles.qtyCol}>
                          <span style={{
                            fontWeight: '700',
                            color: isLow ? 'var(--danger)' : 'var(--text-primary)'
                          }}>
                            {displayPackQty} {isLow && '⚠️'}
                          </span>
                          {isLow && (
                            <span style={styles.lowStockLabel}>
                              Min: {item.unitSize && item.unitSize > 1 ? `${item.minStockLevel / item.unitSize} Pack(s)` : `${item.minStockLevel} Qty`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: '600' }}>
                        {item.unitSize || 1}
                      </td>
                      <td style={{ fontWeight: '600' }}>{formatCurrency(item.cost)}</td>
                      <td style={{ fontWeight: '600' }}>{formatCurrency(item.price)}</td>
                      <td>
                        <div style={styles.actionBtns}>
                          <button
                            onClick={() => openTxModal('IN', item)}
                            className="btn btn-success"
                            style={styles.txBtn}
                            title="Stock In"
                          >
                            <ArrowDownRight size={14} />
                            <span>IN</span>
                          </button>
                          <button
                            onClick={() => openTxModal('OUT', item)}
                            className="btn btn-danger"
                            style={styles.txBtn}
                            title="Stock Out"
                          >
                            <ArrowUpRight size={14} />
                            <span>OUT</span>
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            onClick={() => { setBarcodeItem(item); setShowLabelModal(true); }}
                            style={{ ...styles.deleteIconButton, color: '#38bdf8' }}
                            title="Generate Barcode Label"
                          >
                            <Barcode size={16} />
                          </button>
                          <button
                            onClick={() => openEditModal(item)}
                            style={{ ...styles.deleteIconButton, color: 'var(--primary)' }}
                            title="Edit Item"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            style={styles.deleteIconButton}
                            title="Delete Item"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal - Add New Item */}
      {showAddModal && (
        <div style={styles.modalOverlay} onClick={() => setShowAddModal(false)}>
          <div style={styles.modalContent} className="glass-panel" onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h4 style={{ fontWeight: '700', margin: 0 }}>
                  {isEditing ? 'Edit Catalog Product Details' : 'Register New Catalog Product'}
                </h4>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Performed by: <strong>{user?.name}</strong>
                </span>
              </div>
              <button onClick={() => setShowAddModal(false)} style={styles.closeModalBtn}>
                <X size={18} color="var(--text-secondary)" />
              </button>
            </div>

            {error && (
              <div style={styles.modalError}>
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAddItem} style={styles.modalForm}>
              <div style={styles.formGrid}>
                <div className="form-group">
                  <label>Product Name *</label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. PANTOP 40 TAB"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>SKU (Auto-Generated if blank)</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={itemSku}
                      onChange={(e) => setItemSku(e.target.value)}
                      placeholder="e.g. PAN40"
                      className="form-input"
                      style={{ paddingRight: '40px', width: '100%' }}
                    />
                    <button
                      type="button"
                      onClick={() => { setScannerTarget('sku'); setShowCameraScanner(true); }}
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
                        padding: '6px',
                        zIndex: 10
                      }}
                      title="Scan barcode for SKU"
                    >
                      <Camera size={18} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Pack/Size, Unit Size, Company */}
              <div style={styles.formGrid3}>
                <div className="form-group">
                  <label>Pack/Size (e.g. 15'S)</label>
                  <input
                    type="text"
                    value={itemPackSize}
                    onChange={(e) => setItemPackSize(e.target.value)}
                    placeholder="e.g. 15'S, 10'S"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Unit Size (Units/Pack)</label>
                  <input
                    type="number"
                    min="1"
                    value={itemUnitSize}
                    onChange={(e) => setItemUnitSize(e.target.value)}
                    placeholder="e.g. 15"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Company (Manufacturer)</label>
                  <input
                    type="text"
                    value={itemCompany}
                    onChange={(e) => setItemCompany(e.target.value)}
                    placeholder="e.g. ARISTO PHARMACEUTICALS LTD."
                    className="form-input"
                  />
                </div>
              </div>

              {/* Formula, Short Name, Rack No */}
              <div style={styles.formGrid3}>
                <div className="form-group">
                  <label>Formula (Chemical / Salt)</label>
                  <input
                    type="text"
                    value={itemFormula}
                    onChange={(e) => setItemFormula(e.target.value)}
                    placeholder="e.g. PANTOPROZOLE"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Short Name (Abbreviation)</label>
                  <input
                    type="text"
                    value={itemShortName}
                    onChange={(e) => setItemShortName(e.target.value)}
                    placeholder="e.g. ARI"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Rack No (Storage Location)</label>
                  <input
                    type="text"
                    value={itemRackNo}
                    onChange={(e) => setItemRackNo(e.target.value)}
                    placeholder="e.g. Rack A-3"
                    className="form-input"
                  />
                </div>
              </div>

              {/* Category, GST %, HSN Code */}
              <div style={styles.formGrid3}>
                <div className="form-group">
                  <label>Category</label>
                  <input
                    type="text"
                    value={itemCat}
                    onChange={(e) => setItemCat(e.target.value)}
                    placeholder="e.g. Tablets"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>GST %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={itemGstPercent}
                    onChange={(e) => setItemGstPercent(e.target.value)}
                    placeholder="e.g. 5"
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>HSN Code</label>
                  <input
                    type="text"
                    value={itemHsnCode}
                    onChange={(e) => setItemHsnCode(e.target.value)}
                    placeholder="e.g. 3004"
                    className="form-input"
                  />
                </div>
              </div>

              {/* Safety Stock level, cost, price */}
              <div style={styles.formGrid3}>
                <div className="form-group">
                  <label>Min Safety Stock Alert Level</label>
                  <input
                    type="number"
                    min="0"
                    value={itemMinStock}
                    onChange={(e) => setItemMinStock(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Standard Purchase Cost ({user?.currency === 'USD' ? '$' : '₹'}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={itemCost}
                    onChange={(e) => setItemCost(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Standard Selling Price ({user?.currency === 'USD' ? '$' : '₹'}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="Additional specs or details..."
                  className="form-input"
                  style={{ minHeight: '50px', resize: 'vertical' }}
                />
              </div>

              <div className="form-group">
                <label>Default Supplier</label>
                <select
                  value={itemSupplierId}
                  onChange={(e) => setItemSupplierId(e.target.value)}
                  className="form-input"
                >
                  <option value="">No Default Supplier</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.phone})</option>
                  ))}
                </select>
              </div>

              {/* Active & Alert checkbox flags */}
              <div style={{ display: 'flex', gap: '24px', margin: '10px 0', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>
                  <input
                    type="checkbox"
                    checked={itemUnactive}
                    onChange={(e) => setItemUnactive(e.target.checked)}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <span>⚠️ Unactive (Deactivate item)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>
                  <input
                    type="checkbox"
                    checked={itemAlert}
                    onChange={(e) => setItemAlert(e.target.checked)}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <span>🔔 Highlight Warning / Notification Alert</span>
                </label>
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-outline">
                  Cancel
                </button>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleAddItemAndNew}
                    className="btn btn-outline"
                    disabled={isSubmitting}
                    style={styles.registerAndNewBtn}
                    title="Save this item and immediately enter the next one"
                  >
                    <Plus size={15} />
                    <span>{isSubmitting ? 'Saving…' : 'Register & New Item'}</span>
                  </button>
                )}
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isEditing ? 'Save Changes' : 'Register Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Stock Transaction (IN/OUT) */}
      {showTxModal && selectedItem && (
        <div style={styles.modalOverlay} onClick={() => setShowTxModal(false)}>
          <div style={styles.modalContent} className="glass-panel" onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className={`badge ${txType === 'IN' ? 'badge-success' : 'badge-danger'}`} style={{ padding: '6px 12px' }}>
                  {txType === 'IN' ? 'STOCK IN (Purchase)' : 'STOCK OUT (Sale)'}
                </span>
                <div>
                  <h4 style={{ fontWeight: '700', margin: 0 }}>{selectedItem.name}</h4>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    Performed by: <strong>{user?.name}</strong>
                  </span>
                </div>
              </div>
              <button onClick={() => setShowTxModal(false)} style={styles.closeModalBtn}>
                <X size={18} color="var(--text-secondary)" />
              </button>
            </div>

            {error && (
              <div style={styles.modalError}>
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleRecordTransaction} style={styles.modalForm}>
              <div style={styles.formGrid}>
                <div className="form-group">
                  <label>{(selectedItem.unitSize && selectedItem.unitSize > 0) || selectedItem.packSize ? 'Quantity (Bulk/Packs) *' : 'Quantity *'}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={txQty}
                    onChange={(e) => setTxQty(e.target.value)}
                    placeholder={(selectedItem.unitSize && selectedItem.unitSize > 0) || selectedItem.packSize ? "Enter purchase/sale quantity..." : "Enter quantity amount..."}
                    className="form-input"
                  />
                  {((selectedItem.unitSize && selectedItem.unitSize > 0) || selectedItem.packSize) && (
                    <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                      Transacting: <b>{txQty && !isNaN(Number(txQty)) ? (Number(txQty) * (selectedItem.unitSize || 1) * getPackSizeMultiplier(selectedItem.packSize)).toFixed(0) : 0} units</b> ({selectedItem.unitSize || 1} units/pack, pack size: {selectedItem.packSize || '1'})
                    </small>
                  )}
                  {txType === 'OUT' && (
                    <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                      Available stock: <b>{(() => {
                        const uSize = (selectedItem.unitSize && selectedItem.unitSize > 0) ? selectedItem.unitSize : 1;
                        const pSize = getPackSizeMultiplier(selectedItem.packSize);
                        const multiplier = uSize * pSize;
                        if (multiplier > 1) {
                          const packs = selectedItem.quantity / multiplier;
                          return `${packs % 1 === 0 ? packs : packs.toFixed(2)} Pack(s) (${selectedItem.quantity} units)`;
                        }
                        return `${selectedItem.quantity} units`;
                      })()}</b>
                    </small>
                  )}
                </div>

                <div className="form-group">
                  <label>Unit Price ({user?.currency === 'USD' ? '$' : '₹'}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={txPrice}
                    onChange={(e) => setTxPrice(e.target.value)}
                    placeholder="Unit transaction price..."
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label>Billing Settlement Type</label>
                <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)' }}>
                    <input
                      type="radio"
                      name="txPaymentMethod"
                      value="CASH"
                      checked={txPaymentMethod === 'CASH'}
                      onChange={() => {
                        setTxPaymentMethod('CASH');
                        setError('');
                      }}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--success)' }}
                    />
                    <span>💵 Cash Bill</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', color: 'var(--text-primary)' }}>
                    <input
                      type="radio"
                      name="txPaymentMethod"
                      value="CREDIT"
                      checked={txPaymentMethod === 'CREDIT'}
                      onChange={() => {
                        setTxPaymentMethod('CREDIT');
                        setError('');
                      }}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                    />
                    <span>💳 Credit (On Account)</span>
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label>
                  {txType === 'IN' 
                    ? (txPaymentMethod === 'CASH' ? 'Select Supplier (Optional - Prints on Bill)' : 'Select Supplier (Required for Credit) *')
                    : (txPaymentMethod === 'CASH' ? 'Select Customer (Optional - Prints on Bill)' : 'Select Customer (Required for Credit) *')
                  }
                </label>
                <select
                  value={txPartyId}
                  onChange={(e) => setTxPartyId(e.target.value)}
                  className="form-input"
                >
                  <option value="">
                    {txPaymentMethod === 'CASH' 
                      ? 'Anonymous Walk-in (No Account Registered)' 
                      : '-- Select Party Account (Required) --'
                    }
                  </option>
                  {txType === 'IN' ? (
                    suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} (Credit Balance: {formatCurrency(s.balance)})</option>
                    ))
                  ) : (
                    customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} (Receivable Balance: {formatCurrency(c.balance)})</option>
                    ))
                  )}
                </select>
              </div>

              <div style={styles.formGrid}>
                <div className="form-group">
                  <label>Transaction Date</label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label>Total Ledger Transaction Value</label>
                  <div style={styles.dummyReadOnlyVal} className="form-input">
                    {formatCurrency(Number(txQty || 0) * Number(txPrice || 0))}
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label>Ledger Notes / Reference</label>
                <input
                  type="text"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="e.g. Order #B-4039, Invoice code..."
                  className="form-input"
                />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowTxModal(false)} className="btn btn-outline">
                  Cancel
                </button>
                <button type="submit" className={`btn ${txType === 'IN' ? 'btn-success' : 'btn-danger'}`} disabled={isSubmitting}>
                  Confirm Stock {txType}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLabelModal && barcodeItem && (
        <BarcodeLabelModal
          item={barcodeItem}
          storeName={user?.storeName || 'ShopPulse'}
          onClose={() => {
            setShowLabelModal(false);
            setBarcodeItem(null);
          }}
        />
      )}

      {showCameraScanner && (
        <BarcodeCameraScanner
          onScan={(scannedSku) => {
            if (scannerTarget === 'search') {
              setSearchTerm(scannedSku);
            } else {
              setItemSku(scannedSku);
            }
            setShowCameraScanner(false);
          }}
          onClose={() => setShowCameraScanner(false)}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  filtersBar: {
    padding: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  searchWrapper: {
    position: 'relative',
    flexGrow: 1,
    maxWidth: '400px',
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
  },
  searchInput: {
    paddingLeft: '38px',
  },
  filterActions: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
  },
  selectFilter: {
    width: '150px',
    cursor: 'pointer',
  },
  emptyState: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  itemNameCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  itemNameText: {
    fontWeight: '600',
  },
  itemDescText: {
    fontSize: '11px',
    color: 'var(--text-secondary)',
  },
  skuBadge: {
    fontSize: '11px',
    background: 'rgba(99, 102, 241, 0.1)',
    color: 'var(--primary)',
    padding: '3px 8px',
    borderRadius: '4px',
    fontWeight: '600',
  },
  qtyCol: {
    display: 'flex',
    flexDirection: 'column',
  },
  lowStockLabel: {
    fontSize: '10px',
    color: 'var(--danger)',
    fontWeight: 'bold',
  },
  actionBtns: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'center',
  },
  txBtn: {
    padding: '6px 12px',
    fontSize: '12px',
    borderRadius: '8px',
    height: '30px',
  },
  deleteIconButton: {
    background: 'none',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: '6px',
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
    maxWidth: '850px',
    padding: '24px',
    borderRadius: '16px',
    maxHeight: '90vh',
    overflowY: 'auto',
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
  formGrid3: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '16px',
  },
  dummyReadOnlyVal: {
    background: 'rgba(0, 0, 0, 0.25)',
    border: '1px solid var(--border-color)',
    display: 'flex',
    alignItems: 'center',
    color: 'var(--text-secondary)',
    fontWeight: 'bold',
  },
  modalFooter: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px',
    marginTop: '20px',
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },
  registerAndNewBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    borderColor: 'var(--primary)',
    color: 'var(--primary)',
  },
};
