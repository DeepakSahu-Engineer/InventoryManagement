"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DEFAULT_DB = {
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
    dbPath;
    data;
    constructor() {
        const isPackaged = typeof process !== 'undefined' && process.pkg;
        const basePath = isPackaged
            ? path_1.default.dirname(process.execPath)
            : path_1.default.resolve(__dirname, '../..');
        this.dbPath = path_1.default.resolve(basePath, 'data/db.json');
        this.data = this.load();
    }
    load() {
        try {
            const dir = path_1.default.dirname(this.dbPath);
            if (!fs_1.default.existsSync(dir)) {
                fs_1.default.mkdirSync(dir, { recursive: true });
            }
            if (!fs_1.default.existsSync(this.dbPath)) {
                fs_1.default.writeFileSync(this.dbPath, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
                return JSON.parse(JSON.stringify(DEFAULT_DB));
            }
            const content = fs_1.default.readFileSync(this.dbPath, 'utf-8');
            const loadedData = JSON.parse(content);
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
                fs_1.default.writeFileSync(this.dbPath, JSON.stringify(loadedData, null, 2), 'utf-8');
            }
            return loadedData;
        }
        catch (error) {
            console.error('Failed to load database. Using memory defaults.', error);
            return JSON.parse(JSON.stringify(DEFAULT_DB));
        }
    }
    save() {
        try {
            fs_1.default.writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
        }
        catch (error) {
            console.error('Failed to save database to disk:', error);
        }
    }
    getRawData() {
        return this.data;
    }
    restoreData(newData) {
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
    hardReset(logEntry) {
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
    getResetLog() {
        return this.data.resetLog;
    }
    // General CRUD wrappers
    getUsers() {
        return this.data.users;
    }
    getLicenseConfig() {
        if (!this.data.licenseConfig) {
            this.data.licenseConfig = {
                firstRunDate: new Date().toISOString(),
                isActivated: false
            };
            this.save();
        }
        return this.data.licenseConfig;
    }
    updateLicenseConfig(updates) {
        this.data.licenseConfig = {
            ...this.getLicenseConfig(),
            ...updates
        };
        this.save();
        return this.data.licenseConfig;
    }
    addUser(user) {
        this.data.users.push(user);
        this.save();
    }
    updateUser(id, updates) {
        const idx = this.data.users.findIndex(u => u.id === id);
        if (idx === -1)
            return null;
        this.data.users[idx] = {
            ...this.data.users[idx],
            ...updates
        };
        this.save();
        return this.data.users[idx];
    }
    getItems() {
        return this.data.items;
    }
    getItemById(id) {
        return this.data.items.find(i => i.id === id);
    }
    getItemBySku(sku) {
        return this.data.items.find(i => i.sku.toLowerCase() === sku.toLowerCase());
    }
    addItem(item) {
        this.data.items.push(item);
        this.save();
    }
    updateItem(id, updates) {
        const idx = this.data.items.findIndex(i => i.id === id);
        if (idx === -1)
            return null;
        this.data.items[idx] = {
            ...this.data.items[idx],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        this.save();
        return this.data.items[idx];
    }
    deleteItem(id) {
        const lenBefore = this.data.items.length;
        this.data.items = this.data.items.filter(i => i.id !== id);
        if (this.data.items.length !== lenBefore) {
            this.save();
            return true;
        }
        return false;
    }
    getSuppliers() {
        return this.data.suppliers;
    }
    getSupplierById(id) {
        return this.data.suppliers.find(s => s.id === id);
    }
    addSupplier(supplier) {
        this.data.suppliers.push(supplier);
        this.save();
    }
    updateSupplierBalance(id, change) {
        const supplier = this.data.suppliers.find(s => s.id === id);
        if (!supplier)
            return null;
        supplier.balance += change;
        this.save();
        return supplier.balance;
    }
    updateSupplier(id, updates) {
        const idx = this.data.suppliers.findIndex(s => s.id === id);
        if (idx === -1)
            return null;
        this.data.suppliers[idx] = {
            ...this.data.suppliers[idx],
            ...updates
        };
        this.save();
        return this.data.suppliers[idx];
    }
    getCustomers() {
        return this.data.customers;
    }
    getCustomerById(id) {
        return this.data.customers.find(c => c.id === id);
    }
    addCustomer(customer) {
        this.data.customers.push(customer);
        this.save();
    }
    updateCustomerBalance(id, change) {
        const customer = this.data.customers.find(c => c.id === id);
        if (!customer)
            return null;
        customer.balance += change;
        this.save();
        return customer.balance;
    }
    updateCustomer(id, updates) {
        const idx = this.data.customers.findIndex(c => c.id === id);
        if (idx === -1)
            return null;
        this.data.customers[idx] = {
            ...this.data.customers[idx],
            ...updates
        };
        this.save();
        return this.data.customers[idx];
    }
    getTransactions() {
        return this.data.transactions;
    }
    addTransaction(tx) {
        this.data.transactions.push(tx);
        this.save();
    }
    getLedger() {
        return this.data.ledger;
    }
    addLedgerEntry(entry) {
        this.data.ledger.push(entry);
        this.save();
    }
    deleteTransaction(id) {
        const lenBefore = this.data.transactions.length;
        this.data.transactions = this.data.transactions.filter(t => t.id !== id);
        if (this.data.transactions.length !== lenBefore) {
            this.save();
            return true;
        }
        return false;
    }
    deleteLedgerEntry(id) {
        const lenBefore = this.data.ledger.length;
        this.data.ledger = this.data.ledger.filter(e => e.id !== id);
        if (this.data.ledger.length !== lenBefore) {
            this.save();
            return true;
        }
        return false;
    }
    getPurchaseOrders() {
        if (!this.data.purchaseOrders) {
            this.data.purchaseOrders = [];
        }
        return this.data.purchaseOrders;
    }
    addPurchaseOrder(order) {
        if (!this.data.purchaseOrders) {
            this.data.purchaseOrders = [];
        }
        this.data.purchaseOrders.push(order);
        this.save();
    }
    updatePurchaseOrderStatus(id, status) {
        if (!this.data.purchaseOrders) {
            this.data.purchaseOrders = [];
        }
        const idx = this.data.purchaseOrders.findIndex(o => o.id === id);
        if (idx === -1)
            return null;
        this.data.purchaseOrders[idx].status = status;
        this.save();
        return this.data.purchaseOrders[idx];
    }
    updatePurchaseOrder(id, updates) {
        if (!this.data.purchaseOrders) {
            this.data.purchaseOrders = [];
        }
        const idx = this.data.purchaseOrders.findIndex(o => o.id === id);
        if (idx === -1)
            return null;
        this.data.purchaseOrders[idx] = {
            ...this.data.purchaseOrders[idx],
            ...updates
        };
        this.save();
        return this.data.purchaseOrders[idx];
    }
    deletePurchaseOrder(id) {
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
    getPOSDrafts() {
        if (!this.data.posDrafts) {
            this.data.posDrafts = [];
        }
        return this.data.posDrafts;
    }
    addPOSDraft(draft) {
        if (!this.data.posDrafts) {
            this.data.posDrafts = [];
        }
        if (draft.isAutoSaved) {
            this.data.posDrafts = this.data.posDrafts.filter(d => !d.isAutoSaved);
        }
        this.data.posDrafts.push(draft);
        this.save();
    }
    deletePOSDraft(id) {
        if (!this.data.posDrafts) {
            this.data.posDrafts = [];
        }
        this.data.posDrafts = this.data.posDrafts.filter(d => d.id !== id);
        this.save();
    }
    getPurchaseDrafts() {
        if (!this.data.purchaseDrafts) {
            this.data.purchaseDrafts = [];
        }
        return this.data.purchaseDrafts;
    }
    addPurchaseDraft(draft) {
        if (!this.data.purchaseDrafts) {
            this.data.purchaseDrafts = [];
        }
        if (draft.isAutoSaved) {
            this.data.purchaseDrafts = this.data.purchaseDrafts.filter(d => !d.isAutoSaved);
        }
        this.data.purchaseDrafts.push(draft);
        this.save();
    }
    deletePurchaseDraft(id) {
        if (!this.data.purchaseDrafts) {
            this.data.purchaseDrafts = [];
        }
        this.data.purchaseDrafts = this.data.purchaseDrafts.filter(d => d.id !== id);
        this.save();
    }
}
exports.db = new JSONDatabase();
