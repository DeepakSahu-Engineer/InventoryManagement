import fs from 'fs';
import path from 'path';

export interface User {
  id: string;
  phoneNumber: string;
  name: string;
  storeName: string;
  password?: string;
  currency?: string; // 'INR' | 'USD'
  upiId?: string;
  inactivityTimeout?: number;
  backupInterval?: 'never' | 'weekly' | 'monthly' | 'yearly';
  lastBackupDate?: string;
  createdAt: string;
  permissions?: {
    hardReset: boolean;
    deleteBill: boolean;
    addUser: boolean;
  };
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  quantity: number;
  minStockLevel: number;
  price: number;
  cost: number;
  supplierId: string | null;
  packSize?: string;
  company?: string;
  formula?: string;
  unitSize?: number;
  shortName?: string;
  rackNo?: string;
  gstPercent?: number;
  unactive?: boolean;
  alert?: boolean;
  hsnCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  balance: number; // positive = we owe them (payable), negative = advance
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  balance: number; // positive = they owe us (receivable), negative = advance
  createdAt: string;
}

export interface StockTransaction {
  id: string;
  itemId: string;
  itemName?: string; // Denormalized for quick frontend views
  type: 'IN' | 'OUT';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  date: string;
  partyId: string | null; // customerId or supplierId or null
  partyType: 'customer' | 'supplier' | 'direct';
  paymentMethod: 'CASH' | 'CREDIT' | 'UPI';
  notes: string;
  performedBy?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  partyId: string | null;
  partyName?: string; // Denormalized for display
  partyType: 'customer' | 'supplier' | 'general';
  transactionType: 'SALE' | 'PURCHASE' | 'PAYMENT' | 'RECEIPT' | 'ADJUSTMENT';
  type: 'debit' | 'credit'; // debit = increases receivables / reduces payables, credit = decreases receivables / increases payables
  amount: number;
  balanceAfter: number;
  description: string;
  referenceId: string | null; // references stock transaction or payment receipt id
  paymentMethod?: 'CASH' | 'CREDIT' | 'UPI';
  performedBy?: string;
  createdAt: string;
}

export interface PurchaseOrderItem {
  itemId: string;
  name: string;
  sku: string;
  quantity: number;
  unitCost: number;
  batchNumber?: string;
  expiryDate?: string;
  hsn?: string;
  discountPercent?: number;
  gstPercent?: number;
  sellingPrice?: number;
  schemePercent?: number;
  freeQty?: number;
}

export interface PurchaseOrder {
  id: string; // pinv_xxxx
  supplierId: string | null;
  paymentMethod: 'CASH' | 'CREDIT';
  items: PurchaseOrderItem[];
  totalAmount: number;
  notes: string;
  status: 'PENDING' | 'RECEIVED';
  date: string;
  performedBy?: string;
  createdAt: string;
}

export interface CartDraftItem {
  itemId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number; // Represents price or cost depending on context
  batchNumber?: string;
  expiryDate?: string;
  hsn?: string;
  discountPercent?: number;
  gstPercent?: number;
  sellingPrice?: number;
  schemePercent?: number;
  freeQty?: number;
}

export interface CartDraft {
  id: string;
  partyId: string | null; // customerId or supplierId
  paymentMethod: 'CASH' | 'CREDIT';
  items: CartDraftItem[];
  notes: string;
  isAutoSaved: boolean;
  createdAt: string;
}

export interface LicenseConfig {
  firstRunDate: string;
  isActivated: boolean;
  licenseKey?: string;
  activatedStoreName?: string;
}

export interface ResetLog {
  performedBy: string;
  phoneNumber: string;
  date: string;
}

interface DatabaseSchema {
  users: User[];
  items: Item[];
  suppliers: Supplier[];
  customers: Customer[];
  transactions: StockTransaction[];
  ledger: LedgerEntry[];
  purchaseOrders: PurchaseOrder[];
  posDrafts?: CartDraft[];
  purchaseDrafts?: CartDraft[];
  licenseConfig?: LicenseConfig;
  resetLog?: ResetLog;
}

const DEFAULT_DB: DatabaseSchema = {
  users: [
    {
      id: 'usr_admin',
      phoneNumber: '+919999999999',
      name: 'Store Manager',
      storeName: 'ShopPulse',
      password: 'admin',
      currency: 'INR',
      inactivityTimeout: 120,
      backupInterval: 'weekly',
      lastBackupDate: new Date().toISOString(),
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr_superadmin',
      phoneNumber: 'superadmin',
      name: 'Super Admin',
      storeName: 'Licensing Admin',
      password: '1015P@ssw0rd',
      currency: 'INR',
      inactivityTimeout: 120,
      backupInterval: 'weekly',
      lastBackupDate: new Date().toISOString(),
      createdAt: new Date().toISOString()
    }
  ],
  items: [],
  suppliers: [],
  customers: [],
  transactions: [],
  ledger: [],
  purchaseOrders: [],
  posDrafts: [],
  purchaseDrafts: [],
  licenseConfig: {
    firstRunDate: new Date().toISOString(),
    isActivated: false
  }
};

class JSONDatabase {
  private dbPath: string;
  private data: DatabaseSchema;

  constructor() {
    const isPackaged = typeof process !== 'undefined' && (process as any).pkg;
    const basePath = isPackaged
      ? path.dirname(process.execPath)
      : path.resolve(__dirname, '../..');
    this.dbPath = path.resolve(basePath, 'data/db.json');
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      if (!fs.existsSync(this.dbPath)) {
        fs.writeFileSync(this.dbPath, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
        return JSON.parse(JSON.stringify(DEFAULT_DB));
      }

      const content = fs.readFileSync(this.dbPath, 'utf-8');
      const loadedData: DatabaseSchema = JSON.parse(content);
      
      let changed = false;
      
      // Ensure superadmin user exists
      if (!loadedData.users) {
        loadedData.users = [];
      }
      if (!loadedData.users.some(u => u.phoneNumber === 'superadmin')) {
        loadedData.users.push({
          id: 'usr_superadmin',
          phoneNumber: 'superadmin',
          name: 'Super Admin',
          storeName: 'Licensing Admin',
          password: '1015P@ssw0rd',
          currency: 'INR',
          createdAt: new Date().toISOString()
        });
        changed = true;
      }
      
      // Ensure license config exists
      if (!loadedData.licenseConfig) {
        loadedData.licenseConfig = {
          firstRunDate: new Date().toISOString(),
          isActivated: false
        };
        changed = true;
      }

      // Ensure all users have backupInterval and lastBackupDate
      if (loadedData.users) {
        loadedData.users.forEach(u => {
          if (!u.backupInterval) {
            u.backupInterval = 'weekly';
            changed = true;
          }
          if (!u.lastBackupDate) {
            u.lastBackupDate = new Date().toISOString();
            changed = true;
          }
        });
      }
      
      if (changed) {
        fs.writeFileSync(this.dbPath, JSON.stringify(loadedData, null, 2), 'utf-8');
      }
      
      return loadedData;
    } catch (error) {
      console.error('Failed to load database. Using memory defaults.', error);
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
  }

  private save(): void {
    try {
      fs.writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save database to disk:', error);
    }
  }

  public getRawData(): DatabaseSchema {
    return this.data;
  }

  public restoreData(newData: any): void {
    if (!newData || typeof newData !== 'object') {
      throw new Error('Invalid backup data format.');
    }
    const requiredKeys = ['users', 'items', 'suppliers', 'customers', 'transactions', 'ledger', 'purchaseOrders'];
    for (const key of requiredKeys) {
      if (!Array.isArray(newData[key])) {
        throw new Error(`Invalid backup data: missing or invalid '${key}' array.`);
      }
    }
    this.data = {
      ...DEFAULT_DB,
      ...newData
    };
    this.save();
  }

  public hardReset(logEntry?: ResetLog): void {
    this.data.items = [];
    this.data.suppliers = [];
    this.data.customers = [];
    this.data.transactions = [];
    this.data.ledger = [];
    this.data.purchaseOrders = [];
    this.data.posDrafts = [];
    this.data.purchaseDrafts = [];
    if (logEntry) {
      this.data.resetLog = logEntry;
    }
    this.save();
  }

  public getResetLog(): ResetLog | undefined {
    return this.data.resetLog;
  }

  // General CRUD wrappers
  public getUsers(): User[] {
    return this.data.users;
  }

  public getLicenseConfig(): LicenseConfig {
    if (!this.data.licenseConfig) {
      this.data.licenseConfig = {
        firstRunDate: new Date().toISOString(),
        isActivated: false
      };
      this.save();
    }
    return this.data.licenseConfig;
  }

  public updateLicenseConfig(updates: Partial<LicenseConfig>): LicenseConfig {
    this.data.licenseConfig = {
      ...this.getLicenseConfig(),
      ...updates
    };
    this.save();
    return this.data.licenseConfig;
  }

  public addUser(user: User): void {
    this.data.users.push(user);
    this.save();
  }

  public updateUser(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>): User | null {
    const idx = this.data.users.findIndex(u => u.id === id);
    if (idx === -1) return null;
    this.data.users[idx] = {
      ...this.data.users[idx],
      ...updates
    };
    this.save();
    return this.data.users[idx];
  }

  public getItems(): Item[] {
    return this.data.items;
  }

  public getItemById(id: string): Item | undefined {
    return this.data.items.find(i => i.id === id);
  }

  public getItemBySku(sku: string): Item | undefined {
    return this.data.items.find(i => i.sku.toLowerCase() === sku.toLowerCase());
  }

  public addItem(item: Item): void {
    this.data.items.push(item);
    this.save();
  }

  public updateItem(id: string, updates: Partial<Omit<Item, 'id' | 'createdAt'>>): Item | null {
    const idx = this.data.items.findIndex(i => i.id === id);
    if (idx === -1) return null;

    this.data.items[idx] = {
      ...this.data.items[idx],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.data.items[idx];
  }

  public deleteItem(id: string): boolean {
    const lenBefore = this.data.items.length;
    this.data.items = this.data.items.filter(i => i.id !== id);
    if (this.data.items.length !== lenBefore) {
      this.save();
      return true;
    }
    return false;
  }

  public getSuppliers(): Supplier[] {
    return this.data.suppliers;
  }

  public getSupplierById(id: string): Supplier | undefined {
    return this.data.suppliers.find(s => s.id === id);
  }

  public addSupplier(supplier: Supplier): void {
    this.data.suppliers.push(supplier);
    this.save();
  }

  public updateSupplierBalance(id: string, change: number): number | null {
    const supplier = this.data.suppliers.find(s => s.id === id);
    if (!supplier) return null;
    supplier.balance += change;
    this.save();
    return supplier.balance;
  }

  public updateSupplier(id: string, updates: Partial<Omit<Supplier, 'id' | 'balance' | 'createdAt'>>): Supplier | null {
    const idx = this.data.suppliers.findIndex(s => s.id === id);
    if (idx === -1) return null;
    this.data.suppliers[idx] = {
      ...this.data.suppliers[idx],
      ...updates
    };
    this.save();
    return this.data.suppliers[idx];
  }

  public getCustomers(): Customer[] {
    return this.data.customers;
  }

  public getCustomerById(id: string): Customer | undefined {
    return this.data.customers.find(c => c.id === id);
  }

  public addCustomer(customer: Customer): void {
    this.data.customers.push(customer);
    this.save();
  }

  public updateCustomerBalance(id: string, change: number): number | null {
    const customer = this.data.customers.find(c => c.id === id);
    if (!customer) return null;
    customer.balance += change;
    this.save();
    return customer.balance;
  }

  public updateCustomer(id: string, updates: Partial<Omit<Customer, 'id' | 'balance' | 'createdAt'>>): Customer | null {
    const idx = this.data.customers.findIndex(c => c.id === id);
    if (idx === -1) return null;
    this.data.customers[idx] = {
      ...this.data.customers[idx],
      ...updates
    };
    this.save();
    return this.data.customers[idx];
  }

  public getTransactions(): StockTransaction[] {
    return this.data.transactions;
  }

  public addTransaction(tx: StockTransaction): void {
    this.data.transactions.push(tx);
    this.save();
  }

  public getLedger(): LedgerEntry[] {
    return this.data.ledger;
  }

  public addLedgerEntry(entry: LedgerEntry): void {
    this.data.ledger.push(entry);
    this.save();
  }

  public deleteTransaction(id: string): boolean {
    const lenBefore = this.data.transactions.length;
    this.data.transactions = this.data.transactions.filter(t => t.id !== id);
    if (this.data.transactions.length !== lenBefore) {
      this.save();
      return true;
    }
    return false;
  }

  public deleteLedgerEntry(id: string): boolean {
    const lenBefore = this.data.ledger.length;
    this.data.ledger = this.data.ledger.filter(e => e.id !== id);
    if (this.data.ledger.length !== lenBefore) {
      this.save();
      return true;
    }
    return false;
  }

  public getPurchaseOrders(): PurchaseOrder[] {
    if (!this.data.purchaseOrders) {
      this.data.purchaseOrders = [];
    }
    return this.data.purchaseOrders;
  }

  public addPurchaseOrder(order: PurchaseOrder): void {
    if (!this.data.purchaseOrders) {
      this.data.purchaseOrders = [];
    }
    this.data.purchaseOrders.push(order);
    this.save();
  }

  public updatePurchaseOrderStatus(id: string, status: 'PENDING' | 'RECEIVED'): PurchaseOrder | null {
    if (!this.data.purchaseOrders) {
      this.data.purchaseOrders = [];
    }
    const idx = this.data.purchaseOrders.findIndex(o => o.id === id);
    if (idx === -1) return null;
    this.data.purchaseOrders[idx].status = status;
    this.save();
    return this.data.purchaseOrders[idx];
  }

  public updatePurchaseOrder(id: string, updates: Partial<Omit<PurchaseOrder, 'id' | 'createdAt'>>): PurchaseOrder | null {
    if (!this.data.purchaseOrders) {
      this.data.purchaseOrders = [];
    }
    const idx = this.data.purchaseOrders.findIndex(o => o.id === id);
    if (idx === -1) return null;
    this.data.purchaseOrders[idx] = {
      ...this.data.purchaseOrders[idx],
      ...updates
    };
    this.save();
    return this.data.purchaseOrders[idx];
  }

  public deletePurchaseOrder(id: string): boolean {
    if (!this.data.purchaseOrders) {
      this.data.purchaseOrders = [];
      return false;
    }
    const lenBefore = this.data.purchaseOrders.length;
    this.data.purchaseOrders = this.data.purchaseOrders.filter(o => o.id !== id);
    if (this.data.purchaseOrders.length !== lenBefore) {
      this.save();
      return true;
    }
    return false;
  }

  public getPOSDrafts(): CartDraft[] {
    if (!this.data.posDrafts) {
      this.data.posDrafts = [];
    }
    return this.data.posDrafts;
  }

  public addPOSDraft(draft: CartDraft): void {
    if (!this.data.posDrafts) {
      this.data.posDrafts = [];
    }
    if (draft.isAutoSaved) {
      this.data.posDrafts = this.data.posDrafts.filter(d => !d.isAutoSaved);
    }
    this.data.posDrafts.push(draft);
    this.save();
  }

  public deletePOSDraft(id: string): void {
    if (!this.data.posDrafts) {
      this.data.posDrafts = [];
    }
    this.data.posDrafts = this.data.posDrafts.filter(d => d.id !== id);
    this.save();
  }

  public getPurchaseDrafts(): CartDraft[] {
    if (!this.data.purchaseDrafts) {
      this.data.purchaseDrafts = [];
    }
    return this.data.purchaseDrafts;
  }

  public addPurchaseDraft(draft: CartDraft): void {
    if (!this.data.purchaseDrafts) {
      this.data.purchaseDrafts = [];
    }
    if (draft.isAutoSaved) {
      this.data.purchaseDrafts = this.data.purchaseDrafts.filter(d => !d.isAutoSaved);
    }
    this.data.purchaseDrafts.push(draft);
    this.save();
  }

  public deletePurchaseDraft(id: string): void {
    if (!this.data.purchaseDrafts) {
      this.data.purchaseDrafts = [];
    }
    this.data.purchaseDrafts = this.data.purchaseDrafts.filter(d => d.id !== id);
    this.save();
  }
}

export const db = new JSONDatabase();
