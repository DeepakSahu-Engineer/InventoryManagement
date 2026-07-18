"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const child_process_1 = require("child_process");
const database_1 = require("./database");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
// Enable CORS and JSON parsing
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// ----------------- Helper Functions & Licensing -----------------
const SECRET_SALT = 'super_secret_anti_gravity_salt_2026';
const generateLicenseKey = (storeName) => {
    const hash = crypto_1.default.createHash('sha256').update(storeName + SECRET_SALT).digest('hex').toUpperCase();
    return `${hash.substring(0, 4)}-${hash.substring(4, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}`;
};
// Trial Checking Middleware
app.use((req, res, next) => {
    const publicPaths = [
        '/api/auth/login',
        '/api/auth/register',
        '/api/auth/send-otp',
        '/api/auth/verify-otp',
        '/api/license/status',
        '/api/license/activate'
    ];
    if (!req.path.startsWith('/api') || publicPaths.includes(req.path)) {
        return next();
    }
    const licenseConfig = database_1.db.getLicenseConfig();
    const firstRun = new Date(licenseConfig.firstRunDate);
    const msElapsed = Date.now() - firstRun.getTime();
    const daysElapsed = msElapsed / (1000 * 60 * 60 * 24);
    const trialExpired = !licenseConfig.isActivated && daysElapsed > 60;
    if (trialExpired) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            const userId = token.replace('mock-jwt-token-for-', '');
            const user = database_1.db.getUsers().find(u => u.id === userId);
            if (user && user.phoneNumber === 'superadmin') {
                return next();
            }
        }
        return res.status(403).json({ error: 'Trial expired. Please enter a valid license key.' });
    }
    next();
});
// Licensing Endpoints
app.get('/api/license/status', (req, res) => {
    const licenseConfig = database_1.db.getLicenseConfig();
    const firstRun = new Date(licenseConfig.firstRunDate);
    const msElapsed = Date.now() - firstRun.getTime();
    const daysElapsed = msElapsed / (1000 * 60 * 60 * 24);
    const trialExpired = !licenseConfig.isActivated && daysElapsed > 60;
    return res.json({
        isActivated: licenseConfig.isActivated,
        trialExpired,
        daysRemaining: Math.max(0, 60 - Math.floor(daysElapsed)),
        firstRunDate: licenseConfig.firstRunDate,
        activatedStoreName: licenseConfig.activatedStoreName
    });
});
app.post('/api/license/activate', (req, res) => {
    const { licenseKey } = req.body;
    if (!licenseKey) {
        return res.status(400).json({ error: 'License key is required.' });
    }
    const managerUser = database_1.db.getUsers().find(u => u.phoneNumber !== 'superadmin' && u.storeName);
    const storeName = managerUser?.storeName || 'ShopPulse';
    const expectedKey = generateLicenseKey(storeName);
    const sanitizedInput = licenseKey.trim().toUpperCase();
    if (sanitizedInput !== expectedKey) {
        return res.status(400).json({ error: 'Invalid license key. Please check and try again.' });
    }
    database_1.db.updateLicenseConfig({
        isActivated: true,
        licenseKey: expectedKey,
        activatedStoreName: storeName
    });
    return res.json({ success: true, message: 'Application activated successfully!' });
});
app.post('/api/license/generate', (req, res) => {
    const { storeName } = req.body;
    if (!storeName) {
        return res.status(400).json({ error: 'Store name is required to generate license key.' });
    }
    const authHeader = req.headers.authorization;
    let isSuper = false;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const userId = token.replace('mock-jwt-token-for-', '');
        const user = database_1.db.getUsers().find(u => u.id === userId);
        if (user && user.phoneNumber === 'superadmin') {
            isSuper = true;
        }
    }
    if (!isSuper) {
        return res.status(403).json({ error: 'Unauthorized. Only Superadmin can generate license keys.' });
    }
    const generatedKey = generateLicenseKey(storeName);
    return res.json({ success: true, storeName, licenseKey: generatedKey });
});
// Database Backup & Restore Endpoints
app.get('/api/backup/export', (req, res) => {
    try {
        const { userId } = req.query;
        if (userId && typeof userId === 'string') {
            const user = database_1.db.getUsers().find(u => u.id === userId);
            if (user) {
                database_1.db.updateUser(userId, { lastBackupDate: new Date().toISOString() });
            }
        }
        const rawData = database_1.db.getRawData();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="inventory_backup_${new Date().toISOString().split('T')[0]}.json"`);
        return res.json(rawData);
    }
    catch (err) {
        console.error('Backup export failed:', err);
        return res.status(500).json({ error: 'Failed to generate backup.' });
    }
});
app.post('/api/backup/import', (req, res) => {
    try {
        const newData = req.body;
        database_1.db.restoreData(newData);
        return res.json({ success: true, message: 'Database restored successfully!' });
    }
    catch (err) {
        console.error('Backup import failed:', err);
        return res.status(400).json({ error: err.message || 'Failed to restore database.' });
    }
});
app.post('/api/system/reset', (req, res) => {
    try {
        const { password } = req.body;
        if (!password) {
            return res.status(400).json({ error: 'Password is required to perform hard reset.' });
        }
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized. Authentication token is missing.' });
        }
        const token = authHeader.substring(7);
        const userId = token.replace('mock-jwt-token-for-', '');
        const user = database_1.db.getUsers().find(u => u.id === userId);
        if (!user) {
            return res.status(404).json({ error: 'Authenticated user not found.' });
        }
        if (!isStoreOwner(user.id, user.storeName) && !user.permissions?.hardReset) {
            return res.status(403).json({ error: 'Unauthorized. You do not have permission to perform a database hard reset.' });
        }
        if (user.password !== password) {
            return res.status(403).json({ error: 'Incorrect password. Hard reset aborted.' });
        }
        database_1.db.hardReset({
            performedBy: user.name,
            phoneNumber: user.phoneNumber,
            date: new Date().toISOString()
        });
        return res.json({ success: true, message: 'Database reset successfully! All store transactions, items, customers, and suppliers have been cleared.' });
    }
    catch (err) {
        console.error('Database reset failed:', err);
        return res.status(500).json({ error: 'Failed to reset database.' });
    }
});
app.get('/api/system/reset-log', (req, res) => {
    try {
        const log = database_1.db.getResetLog();
        return res.json({ success: true, log });
    }
    catch (err) {
        console.error('Failed to get reset log:', err);
        return res.status(500).json({ error: 'Failed to fetch reset log.' });
    }
});
// Heartbeat endpoint to track active application sessions
let lastHeartbeatTime = Date.now() + 15000; // 15s grace period on startup
app.post('/api/heartbeat', (req, res) => {
    lastHeartbeatTime = Date.now();
    return res.json({ success: true });
});
// Periodic check: exit server if frontend is closed (no heartbeats)
const checkHeartbeatInterval = setInterval(() => {
    const isPackaged = typeof process !== 'undefined' && process.pkg;
    const isProd = process.env.NODE_ENV === 'production' || isPackaged;
    if (!isProd)
        return; // Keep running in development mode
    const elapsed = Date.now() - lastHeartbeatTime;
    if (elapsed > 7000) { // 7s without heartbeat -> exit
        console.log('[SERVER] No heartbeat received for 7 seconds. Shutting down background process...');
        clearInterval(checkHeartbeatInterval);
        process.exit(0);
    }
}, 5000);
// Serving frontend build files in production
const frontendBuildPath = path_1.default.resolve(__dirname, '../../client/dist');
if (require('fs').existsSync(frontendBuildPath)) {
    app.use(express_1.default.static(frontendBuildPath));
}
// ----------------- Helper Functions -----------------
const generateId = (prefix) => {
    return `${prefix}_${Math.random().toString(36).substr(2, 9)}`;
};
const getAuthenticatedUser = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const userId = token.replace('mock-jwt-token-for-', '');
        const user = database_1.db.getUsers().find(u => u.id === userId);
        return user || null;
    }
    return null;
};
const isStoreOwner = (userId, storeName) => {
    const storeUsers = database_1.db.getUsers().filter(u => u.storeName === storeName);
    if (storeUsers.length <= 1)
        return true;
    const sorted = [...storeUsers].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return sorted[0]?.id === userId;
};
const enrichUserResponse = (user) => {
    const isOwner = isStoreOwner(user.id, user.storeName);
    return {
        ...user,
        isOwner,
        permissions: isOwner ? { hardReset: true, deleteBill: true, addUser: true } : (user.permissions || { hardReset: false, deleteBill: false, addUser: false })
    };
};
const getPackSizeMultiplier = (_packSize) => {
    return 1;
};
// ----------------- Authentication Routes -----------------
// In-memory verification codes store
const verificationCodes = {};
app.post('/api/auth/send-otp', (req, res) => {
    const { phoneNumber } = req.body;
    if (!phoneNumber || typeof phoneNumber !== 'string') {
        return res.status(400).json({ error: 'Valid phone number is required.' });
    }
    // Simulate OTP sending - code is 123456 for convenience, but generated dynamically in console
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    // Store OTP expiring in 5 minutes
    verificationCodes[phoneNumber] = {
        code: '123456', // Hardcoded for demo/easy testing
        expires: Date.now() + 5 * 60 * 1000
    };
    console.log(`[SMS OTP] Code for ${phoneNumber} is 123456 (simulated)`);
    return res.json({ success: true, message: 'OTP sent successfully (Simulated: 123456).' });
});
app.post('/api/auth/verify-otp', (req, res) => {
    const { phoneNumber, code } = req.body;
    if (!phoneNumber || !code) {
        return res.status(400).json({ error: 'Phone number and verification code are required.' });
    }
    const record = verificationCodes[phoneNumber];
    if (!record || record.expires < Date.now()) {
        return res.status(400).json({ error: 'OTP has expired or does not exist.' });
    }
    if (record.code !== code) {
        return res.status(400).json({ error: 'Invalid verification code.' });
    }
    // Clear OTP code
    delete verificationCodes[phoneNumber];
    // Retrieve User
    const user = database_1.db.getUsers().find(u => u.phoneNumber === phoneNumber);
    if (!user) {
        return res.json({
            success: true,
            isNewUser: true
        });
    }
    return res.json({
        success: true,
        isNewUser: false,
        user: enrichUserResponse(user),
        token: `mock-jwt-token-for-${user.id}`
    });
});
app.post('/api/auth/register', (req, res) => {
    const { phoneNumber, name, storeName, currency, password } = req.body;
    if (!phoneNumber || !name || !storeName || !password) {
        return res.status(400).json({ error: 'Phone number, name, store name, and password are required.' });
    }
    // Double check if user already exists
    const existing = database_1.db.getUsers().find(u => u.phoneNumber === phoneNumber);
    if (existing) {
        return res.status(400).json({ error: 'A user with this phone number already exists.' });
    }
    const newUser = {
        id: generateId('usr'),
        phoneNumber,
        name,
        storeName,
        password,
        currency: currency || 'INR',
        createdAt: new Date().toISOString()
    };
    database_1.db.addUser(newUser);
    return res.json({
        success: true,
        user: enrichUserResponse(newUser),
        token: `mock-jwt-token-for-${newUser.id}`
    });
});
app.post('/api/auth/login', (req, res) => {
    const { phoneNumber, password } = req.body;
    if (!phoneNumber || !password) {
        return res.status(400).json({ error: 'Phone number and password are required.' });
    }
    const user = database_1.db.getUsers().find(u => u.phoneNumber === phoneNumber);
    if (!user) {
        return res.status(401).json({ error: 'A user with this phone number does not exist.' });
    }
    if (user.password !== password) {
        return res.status(401).json({ error: 'Incorrect password.' });
    }
    return res.json({
        success: true,
        user: enrichUserResponse(user),
        token: `mock-jwt-token-for-${user.id}`
    });
});
app.put('/api/auth/profile', (req, res) => {
    const { userId, name, storeName, currency, password, inactivityTimeout, backupInterval, lastBackupDate, upiId } = req.body;
    if (!userId) {
        return res.status(400).json({ error: 'User ID is required.' });
    }
    const user = database_1.db.getUsers().find(u => u.id === userId);
    if (!user) {
        return res.status(404).json({ error: 'User not found.' });
    }
    const oldStoreName = user.storeName;
    // Update active user profile
    const updates = {};
    if (name)
        updates.name = name;
    if (storeName)
        updates.storeName = storeName;
    if (currency)
        updates.currency = currency;
    if (password)
        updates.password = password;
    if (inactivityTimeout !== undefined)
        updates.inactivityTimeout = Number(inactivityTimeout);
    if (backupInterval)
        updates.backupInterval = backupInterval;
    if (lastBackupDate)
        updates.lastBackupDate = lastBackupDate;
    if (upiId !== undefined)
        updates.upiId = upiId;
    const updatedUser = database_1.db.updateUser(userId, updates);
    // If storeName was updated, update all other users' storeName to keep them grouped
    if (storeName && storeName !== oldStoreName) {
        database_1.db.getUsers().forEach(u => {
            if (u.id !== userId) {
                database_1.db.updateUser(u.id, { storeName });
            }
        });
    }
    if (!updatedUser) {
        return res.status(500).json({ error: 'Failed to update user profile.' });
    }
    return res.json({
        success: true,
        user: enrichUserResponse(updatedUser)
    });
});
app.post('/api/auth/users', (req, res) => {
    const { userId, name, phoneNumber, password } = req.body;
    if (!userId || !name || !phoneNumber || !password) {
        return res.status(400).json({ error: 'All fields (creator userId, employee name, phone number, and password) are required.' });
    }
    const creator = database_1.db.getUsers().find(u => u.id === userId);
    if (!creator) {
        return res.status(404).json({ error: 'Store manager/creator user not found.' });
    }
    if (!isStoreOwner(creator.id, creator.storeName) && !creator.permissions?.addUser) {
        return res.status(403).json({ error: 'Unauthorized. You do not have permission to register new users/staff.' });
    }
    // Double check if user already exists
    const existing = database_1.db.getUsers().find(u => u.phoneNumber === phoneNumber);
    if (existing) {
        return res.status(400).json({ error: 'A user with this phone number already exists.' });
    }
    const newEmployee = {
        id: generateId('usr'),
        phoneNumber,
        name,
        storeName: creator.storeName,
        password,
        currency: creator.currency || 'INR',
        createdAt: new Date().toISOString()
    };
    database_1.db.addUser(newEmployee);
    return res.status(201).json({
        success: true,
        user: newEmployee
    });
});
app.get('/api/auth/users', (req, res) => {
    return res.json({
        users: database_1.db.getUsers().map(enrichUserResponse)
    });
});
app.put('/api/auth/users/:id/permissions', (req, res) => {
    const { id } = req.params;
    const { permissions } = req.body;
    const requester = getAuthenticatedUser(req);
    if (!requester || !isStoreOwner(requester.id, requester.storeName)) {
        return res.status(403).json({ error: 'Unauthorized. Only the shop owner can manage user permissions.' });
    }
    const userToUpdate = database_1.db.getUsers().find(u => u.id === id);
    if (!userToUpdate) {
        return res.status(404).json({ error: 'User not found.' });
    }
    database_1.db.updateUser(id, { permissions });
    return res.json({ success: true, user: database_1.db.getUsers().find(u => u.id === id) });
});
// ----------------- Inventory Items Routes -----------------
app.get('/api/items', (req, res) => {
    const items = database_1.db.getItems();
    const suppliers = database_1.db.getSuppliers();
    // Denormalize supplier name
    const itemsWithSupplier = items.map(item => {
        const supplier = suppliers.find(s => s.id === item.supplierId);
        return {
            ...item,
            supplierName: supplier ? supplier.name : null
        };
    });
    return res.json(itemsWithSupplier);
});
app.post('/api/items', (req, res) => {
    const { name, sku, description, category, minStockLevel, price, cost, supplierId, packSize, company, formula, unitSize, shortName, rackNo, gstPercent, unactive, alert, hsnCode } = req.body;
    if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Item name is required.' });
    }
    const cleanSku = (sku && typeof sku === 'string')
        ? sku.trim().toUpperCase()
        : `SKU-${Date.now().toString().slice(-6)}`;
    if (database_1.db.getItemBySku(cleanSku)) {
        return res.status(400).json({ error: `An item with SKU "${cleanSku}" already exists.` });
    }
    const newItem = {
        id: generateId('item'),
        sku: cleanSku,
        name,
        description: description || '',
        category: category || 'General',
        quantity: 0, // Must be updated through stock transactions (IN/OUT)
        minStockLevel: Number(minStockLevel) || 0,
        price: Number(price) || 0,
        cost: Number(cost) || 0,
        supplierId: supplierId || null,
        packSize: packSize || '',
        company: company || '',
        formula: formula || '',
        unitSize: unitSize !== undefined ? Number(unitSize) : undefined,
        shortName: shortName || '',
        rackNo: rackNo || '',
        gstPercent: gstPercent !== undefined ? Number(gstPercent) : undefined,
        unactive: !!unactive,
        alert: !!alert,
        hsnCode: hsnCode || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    database_1.db.addItem(newItem);
    return res.status(201).json(newItem);
});
app.put('/api/items/:id', (req, res) => {
    const { id } = req.params;
    const { name, sku, description, category, minStockLevel, price, cost, supplierId, packSize, company, formula, unitSize, shortName, rackNo, gstPercent, unactive, alert, hsnCode } = req.body;
    const item = database_1.db.getItemById(id);
    if (!item) {
        return res.status(404).json({ error: 'Item not found.' });
    }
    if (sku && sku.toUpperCase() !== item.sku) {
        const existing = database_1.db.getItemBySku(sku);
        if (existing && existing.id !== id) {
            return res.status(400).json({ error: `SKU "${sku}" is already in use by another item.` });
        }
    }
    const updated = database_1.db.updateItem(id, {
        name: name !== undefined ? name : item.name,
        sku: sku !== undefined ? sku.toUpperCase() : item.sku,
        description: description !== undefined ? description : item.description,
        category: category !== undefined ? category : item.category,
        minStockLevel: minStockLevel !== undefined ? Number(minStockLevel) : item.minStockLevel,
        price: price !== undefined ? Number(price) : item.price,
        cost: cost !== undefined ? Number(cost) : item.cost,
        supplierId: supplierId !== undefined ? supplierId || null : item.supplierId,
        packSize: packSize !== undefined ? packSize : item.packSize,
        company: company !== undefined ? company : item.company,
        formula: formula !== undefined ? formula : item.formula,
        unitSize: unitSize !== undefined ? Number(unitSize) : item.unitSize,
        shortName: shortName !== undefined ? shortName : item.shortName,
        rackNo: rackNo !== undefined ? rackNo : item.rackNo,
        gstPercent: gstPercent !== undefined ? Number(gstPercent) : item.gstPercent,
        unactive: unactive !== undefined ? !!unactive : item.unactive,
        alert: alert !== undefined ? !!alert : item.alert,
        hsnCode: hsnCode !== undefined ? hsnCode : item.hsnCode
    });
    return res.json(updated);
});
app.delete('/api/items/:id', (req, res) => {
    const { id } = req.params;
    const deleted = database_1.db.deleteItem(id);
    if (!deleted) {
        return res.status(404).json({ error: 'Item not found.' });
    }
    return res.json({ success: true, message: 'Item deleted successfully.' });
});
// ----------------- Supplier Routes -----------------
app.get('/api/suppliers', (req, res) => {
    return res.json(database_1.db.getSuppliers());
});
app.post('/api/suppliers', (req, res) => {
    const { name, phone, email, address } = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Supplier name is required.' });
    }
    const newSupplier = {
        id: generateId('spl'),
        name,
        phone: phone || '',
        email: email || '',
        address: address || '',
        balance: 0,
        createdAt: new Date().toISOString()
    };
    database_1.db.addSupplier(newSupplier);
    return res.status(201).json(newSupplier);
});
app.put('/api/suppliers/:id', (req, res) => {
    const { id } = req.params;
    const { name, phone, email, address } = req.body;
    const supplier = database_1.db.getSupplierById(id);
    if (!supplier) {
        return res.status(404).json({ error: 'Supplier not found.' });
    }
    const updated = database_1.db.updateSupplier(id, {
        name: name !== undefined ? name : supplier.name,
        phone: phone !== undefined ? phone : supplier.phone,
        email: email !== undefined ? email : supplier.email,
        address: address !== undefined ? address : supplier.address
    });
    return res.json(updated);
});
// ----------------- Customer Routes -----------------
app.get('/api/customers', (req, res) => {
    return res.json(database_1.db.getCustomers());
});
app.post('/api/customers', (req, res) => {
    const { name, phone, email, address } = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Customer name is required.' });
    }
    const newCustomer = {
        id: generateId('cst'),
        name,
        phone: phone || '',
        email: email || '',
        address: address || '',
        balance: 0,
        createdAt: new Date().toISOString()
    };
    database_1.db.addCustomer(newCustomer);
    return res.status(201).json(newCustomer);
});
app.put('/api/customers/:id', (req, res) => {
    const { id } = req.params;
    const { name, phone, email, address } = req.body;
    const customer = database_1.db.getCustomerById(id);
    if (!customer) {
        return res.status(404).json({ error: 'Customer not found.' });
    }
    const updated = database_1.db.updateCustomer(id, {
        name: name !== undefined ? name : customer.name,
        phone: phone !== undefined ? phone : customer.phone,
        email: email !== undefined ? email : customer.email,
        address: address !== undefined ? address : customer.address
    });
    return res.json(updated);
});
// ----------------- Inventory Stock Movements & Ledger Transactions -----------------
app.get('/api/transactions', (req, res) => {
    const txs = database_1.db.getTransactions();
    const items = database_1.db.getItems();
    const suppliers = database_1.db.getSuppliers();
    const customers = database_1.db.getCustomers();
    // Enrich transactions with Item name and party name
    const enriched = txs.map(t => {
        const item = items.find(i => i.id === t.itemId);
        let partyName = '';
        if (t.partyType === 'supplier' && t.partyId) {
            partyName = suppliers.find(s => s.id === t.partyId)?.name || 'Unknown Supplier';
        }
        else if (t.partyType === 'customer' && t.partyId) {
            partyName = customers.find(c => c.id === t.partyId)?.name || 'Unknown Customer';
        }
        else {
            partyName = 'Direct Adjustment';
        }
        return {
            ...t,
            itemName: item ? item.name : 'Unknown Item',
            partyName
        };
    });
    // Return sorted by date descending
    return res.json(enriched.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
});
app.post('/api/transactions', (req, res) => {
    const { itemId, type, quantity, unitPrice, partyId, notes, date, paymentMethod, performedBy } = req.body;
    if (!itemId || !type || !quantity || quantity <= 0) {
        return res.status(400).json({ error: 'Item ID, type (IN/OUT), and quantity (>0) are required.' });
    }
    const item = database_1.db.getItemById(itemId);
    if (!item) {
        return res.status(404).json({ error: 'Inventory Item not found.' });
    }
    const qtyNum = Number(quantity);
    const priceNum = Number(unitPrice) || 0;
    const unitSize = item.unitSize && item.unitSize > 0 ? item.unitSize : 1;
    const packSizeMult = getPackSizeMultiplier(item.packSize);
    const totalPrice = (qtyNum / (unitSize * packSizeMult)) * priceNum;
    const transactionDate = date || new Date().toISOString();
    const payMethod = paymentMethod === 'CASH' ? 'CASH' : 'CREDIT';
    // Perform stock validation
    if (type === 'OUT' && item.quantity < qtyNum) {
        return res.status(400).json({
            error: `Insufficient stock. Available: ${item.quantity}, Requested: ${qtyNum}`
        });
    }
    // 1. Create Stock Transaction record
    const txId = generateId('tx');
    let partyType = 'direct';
    if (partyId) {
        partyType = type === 'IN' ? 'supplier' : 'customer';
    }
    const newTx = {
        id: txId,
        itemId,
        type,
        quantity: qtyNum,
        unitPrice: priceNum,
        totalPrice,
        date: transactionDate,
        partyId: partyId || null,
        partyType,
        paymentMethod: payMethod,
        notes: notes || '',
        performedBy,
        createdAt: new Date().toISOString()
    };
    // 2. Update stock count
    const newQty = type === 'IN' ? item.quantity + qtyNum : item.quantity - qtyNum;
    const itemUpdates = { quantity: newQty };
    if (type === 'IN') {
        itemUpdates.cost = priceNum; // Update latest cost
    }
    database_1.db.updateItem(itemId, itemUpdates);
    // Save Transaction
    database_1.db.addTransaction(newTx);
    // 3. Process Accounting Ledger implications
    // We record ledger entries for CASH transactions (with or without party) and CREDIT transactions (with party)
    if (partyId || payMethod === 'CASH') {
        const ledgerId = generateId('led');
        if (type === 'IN') {
            // Purchase: updates supplier payable balance if CREDIT
            let currentBalance = 0;
            if (partyId) {
                const supplier = database_1.db.getSupplierById(partyId);
                if (payMethod === 'CREDIT') {
                    currentBalance = database_1.db.updateSupplierBalance(partyId, totalPrice) || 0;
                }
                else {
                    currentBalance = supplier?.balance || 0;
                }
            }
            const activeUser = database_1.db.getUsers()[0];
            const currencySymbol = activeUser?.currency === 'USD' ? '$' : '₹';
            const ledgerEntry = {
                id: ledgerId,
                date: transactionDate,
                partyId: partyId || null,
                partyType: partyId ? 'supplier' : 'general',
                transactionType: 'PURCHASE',
                type: 'credit', // Credit increases liabilities or cash out
                amount: totalPrice,
                balanceAfter: currentBalance,
                description: `${payMethod} Purchase: Bought ${qtyNum}x ${item.name} @ ${currencySymbol}${priceNum.toFixed(2)}`,
                referenceId: txId,
                paymentMethod: payMethod,
                performedBy,
                createdAt: new Date().toISOString()
            };
            database_1.db.addLedgerEntry(ledgerEntry);
        }
        else if (type === 'OUT') {
            // Sale: updates customer receivable balance if CREDIT
            let currentBalance = 0;
            if (partyId) {
                const customer = database_1.db.getCustomerById(partyId);
                if (payMethod === 'CREDIT') {
                    currentBalance = database_1.db.updateCustomerBalance(partyId, totalPrice) || 0;
                }
                else {
                    currentBalance = customer?.balance || 0;
                }
            }
            const activeUser = database_1.db.getUsers()[0];
            const currencySymbol = activeUser?.currency === 'USD' ? '$' : '₹';
            const ledgerEntry = {
                id: ledgerId,
                date: transactionDate,
                partyId: partyId || null,
                partyType: partyId ? 'customer' : 'general',
                transactionType: 'SALE',
                type: 'debit', // Debit increases assets or cash in
                amount: totalPrice,
                balanceAfter: currentBalance,
                description: `${payMethod} Sale: Sold ${qtyNum}x ${item.name} @ ${currencySymbol}${priceNum.toFixed(2)}`,
                referenceId: txId,
                paymentMethod: payMethod,
                performedBy,
                createdAt: new Date().toISOString()
            };
            database_1.db.addLedgerEntry(ledgerEntry);
        }
    }
    return res.status(201).json({ success: true, transaction: newTx });
});
app.delete('/api/transactions/:id', (req, res) => {
    const { id } = req.params;
    const user = getAuthenticatedUser(req);
    if (!user) {
        return res.status(401).json({ error: 'Authentication required to delete transactions.' });
    }
    if (!isStoreOwner(user.id, user.storeName) && !user.permissions?.deleteBill) {
        return res.status(403).json({ error: 'Unauthorized. You do not have permission to delete transactions/bills.' });
    }
    // 1. Locate the stock transaction
    const txs = database_1.db.getTransactions();
    const tx = txs.find(t => t.id === id);
    if (!tx) {
        // If not found as a single stock transaction, check if it's referenced by a POS invoice reference id
        const matchingTxs = txs.filter(t => t.notes?.includes(id) || t.id === id);
        if (matchingTxs.length === 0) {
            // Also check ledger entries
            const ledger = database_1.db.getLedger();
            const ledgerEntry = ledger.find(e => e.id === id || e.referenceId === id);
            if (ledgerEntry && ledgerEntry.referenceId) {
                const refId = ledgerEntry.referenceId;
                const refTxs = txs.filter(t => t.id === refId || (t.notes && t.notes.includes(refId)));
                if (refTxs.length > 0) {
                    // Fall through to delete those transactions
                    matchingTxs.push(...refTxs);
                }
                else {
                    // Pure payment ledger entry deletion
                    if (ledgerEntry.partyId) {
                        const amt = ledgerEntry.amount;
                        if (ledgerEntry.partyType === 'customer') {
                            // Revert balance change
                            const reverseAmt = ledgerEntry.type === 'debit' ? -amt : amt;
                            database_1.db.updateCustomerBalance(ledgerEntry.partyId, reverseAmt);
                        }
                        else if (ledgerEntry.partyType === 'supplier') {
                            const reverseAmt = ledgerEntry.type === 'credit' ? -amt : amt;
                            database_1.db.updateSupplierBalance(ledgerEntry.partyId, reverseAmt);
                        }
                    }
                    database_1.db.deleteLedgerEntry(ledgerEntry.id);
                    return res.json({ success: true, message: 'Ledger entry discarded successfully.' });
                }
            }
            else {
                return res.status(404).json({ error: 'Transaction or invoice reference not found.' });
            }
        }
        // We are discarding an invoice containing multiple transaction records
        try {
            // Revert each stock transaction item
            for (const itemTx of matchingTxs) {
                const item = database_1.db.getItemById(itemTx.itemId);
                if (item) {
                    const nextQty = itemTx.type === 'IN' ? item.quantity - itemTx.quantity : item.quantity + itemTx.quantity;
                    database_1.db.updateItem(itemTx.itemId, { quantity: nextQty });
                }
                database_1.db.deleteTransaction(itemTx.id);
            }
            // Revert Ledger entry and Party balances
            const ledger = database_1.db.getLedger();
            const invoiceLedgerEntries = ledger.filter(e => e.referenceId === id || matchingTxs.some(t => t.id === e.referenceId));
            for (const entry of invoiceLedgerEntries) {
                if (entry.partyId) {
                    const amt = entry.amount;
                    if (entry.partyType === 'customer') {
                        const reverseAmt = entry.type === 'debit' ? -amt : amt;
                        database_1.db.updateCustomerBalance(entry.partyId, reverseAmt);
                    }
                    else if (entry.partyType === 'supplier') {
                        const reverseAmt = entry.type === 'credit' ? -amt : amt;
                        database_1.db.updateSupplierBalance(entry.partyId, reverseAmt);
                    }
                }
                database_1.db.deleteLedgerEntry(entry.id);
            }
            return res.json({ success: true, message: 'Invoice and associated transactions rolled back successfully.' });
        }
        catch (err) {
            console.error(err);
            return res.status(500).json({ error: 'Failed to discard invoice transactions.' });
        }
    }
    // Single transaction rollback
    try {
        const item = database_1.db.getItemById(tx.itemId);
        if (item) {
            const nextQty = tx.type === 'IN' ? item.quantity - tx.quantity : item.quantity + tx.quantity;
            database_1.db.updateItem(tx.itemId, { quantity: nextQty });
        }
        // Revert balance changes if CREDIT
        if (tx.partyId) {
            const amt = tx.totalPrice;
            if (tx.partyType === 'customer') {
                const reverseAmt = tx.type === 'OUT' ? -amt : amt;
                database_1.db.updateCustomerBalance(tx.partyId, reverseAmt);
            }
            else if (tx.partyType === 'supplier') {
                const reverseAmt = tx.type === 'IN' ? -amt : amt;
                database_1.db.updateSupplierBalance(tx.partyId, reverseAmt);
            }
        }
        // Delete corresponding ledger entry
        const ledger = database_1.db.getLedger();
        const entry = ledger.find(e => e.referenceId === tx.id);
        if (entry) {
            database_1.db.deleteLedgerEntry(entry.id);
        }
        database_1.db.deleteTransaction(tx.id);
        return res.json({ success: true, message: 'Transaction rolled back successfully.' });
    }
    catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Failed to discard transaction.' });
    }
});
// ----------------- Payments / Cash Ledger Routes -----------------
app.post('/api/payments', (req, res) => {
    const { partyId, partyType, amount, type, notes, date, performedBy } = req.body;
    if (!partyId || !partyType || !amount || amount <= 0 || !type) {
        return res.status(400).json({ error: 'Party ID, Party Type, Amount (>0), and Payment Type (PAYMENT/RECEIPT) are required.' });
    }
    const amtNum = Number(amount);
    const paymentDate = date || new Date().toISOString();
    const paymentNotes = notes || '';
    const ledgerId = generateId('led');
    if (partyType === 'supplier') {
        const supplier = database_1.db.getSupplierById(partyId);
        if (!supplier)
            return res.status(404).json({ error: 'Supplier not found.' });
        // When we make a PAYMENT to a supplier:
        // Supplier balance (payable) decreases. e.g. We pay $1000 of our $5000 debt. Balance becomes $4000.
        // In accounting, we Debit Supplier (reducing liability).
        const newBalance = database_1.db.updateSupplierBalance(partyId, -amtNum) || 0;
        const ledgerEntry = {
            id: ledgerId,
            date: paymentDate,
            partyId,
            partyType: 'supplier',
            transactionType: 'PAYMENT',
            type: 'debit', // Debit decreases liability
            amount: amtNum,
            balanceAfter: newBalance,
            description: paymentNotes || `Paid to supplier: ${supplier.name}`,
            referenceId: null,
            performedBy,
            createdAt: new Date().toISOString()
        };
        database_1.db.addLedgerEntry(ledgerEntry);
        return res.json({ success: true, ledgerEntry });
    }
    else if (partyType === 'customer') {
        const customer = database_1.db.getCustomerById(partyId);
        if (!customer)
            return res.status(404).json({ error: 'Customer not found.' });
        // When we receive a RECEIPT from a customer:
        // Customer balance (receivable) decreases. e.g., John Doe owes $1600, pays $1000. Balance becomes $600.
        // In accounting, we Credit Customer (reducing asset).
        const newBalance = database_1.db.updateCustomerBalance(partyId, -amtNum) || 0;
        const ledgerEntry = {
            id: ledgerId,
            date: paymentDate,
            partyId,
            partyType: 'customer',
            transactionType: 'RECEIPT',
            type: 'credit', // Credit decreases asset
            amount: amtNum,
            balanceAfter: newBalance,
            description: paymentNotes || `Received payment from customer: ${customer.name}`,
            referenceId: null,
            performedBy,
            createdAt: new Date().toISOString()
        };
        database_1.db.addLedgerEntry(ledgerEntry);
        return res.json({ success: true, ledgerEntry });
    }
    return res.status(400).json({ error: 'Invalid party type. Must be customer or supplier.' });
});
app.post('/api/sales/checkout', (req, res) => {
    const { customerId, paymentMethod, items, notes, date, cashAmount, creditAmount, extraPaidAmount, performedBy } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'At least one catalog item is required for checkout.' });
    }
    const transactionDate = date || new Date().toISOString();
    const payMethod = paymentMethod === 'CASH' ? 'CASH' : paymentMethod === 'CREDIT' ? 'CREDIT' : paymentMethod === 'UPI' ? 'UPI' : 'SPLIT';
    // 1. First Pass: Validate inventory and retrieve items
    const itemsToProcess = [];
    for (const cartItem of items) {
        const dbItem = database_1.db.getItemById(cartItem.itemId);
        if (!dbItem) {
            return res.status(404).json({ error: `Item with ID "${cartItem.itemId}" not found.` });
        }
        const qty = Number(cartItem.quantity);
        if (qty <= 0) {
            return res.status(400).json({ error: `Invalid quantity for item "${dbItem.name}".` });
        }
        if (dbItem.quantity < qty) {
            return res.status(400).json({
                error: `Insufficient stock for "${dbItem.name}". Available: ${dbItem.quantity}, Requested: ${qty}`
            });
        }
        itemsToProcess.push({
            item: dbItem,
            quantity: qty,
            unitPrice: Number(cartItem.unitPrice) || dbItem.price,
            unitSize: cartItem.unitSize ? Number(cartItem.unitSize) : undefined
        });
    }
    // 2. Second Pass: Apply changes (Atomicity in JS event loop)
    const managerUser = database_1.db.getUsers().find(u => u.phoneNumber !== 'superadmin' && u.storeName);
    const storeName = managerUser?.storeName || 'ShopPulse';
    // Abbreviate Store Name
    const cleanStore = storeName.replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase().trim();
    const words = cleanStore.split(/\s+/).filter(Boolean);
    let storePrefix = 'STORE';
    if (words.length >= 2) {
        const w1 = words[0];
        const w2 = words[1];
        const p1 = w1.substring(0, Math.min(2, w1.length));
        const p2 = w2.substring(0, Math.min(2, w2.length));
        storePrefix = p1 + p2;
    }
    else if (cleanStore.length > 0) {
        storePrefix = cleanStore.substring(0, 4).padEnd(4, 'X');
    }
    // Find next incrementing invoice number for this prefix
    const prefixWithUnderscore = `${storePrefix}_`;
    let nextNum = 1;
    const ledger = database_1.db.getLedger();
    const existingSaleEntries = ledger.filter(e => e.transactionType === 'SALE' && e.referenceId && e.referenceId.startsWith(prefixWithUnderscore));
    if (existingSaleEntries.length > 0) {
        let maxNum = 0;
        for (const entry of existingSaleEntries) {
            if (entry.referenceId) {
                const suffix = entry.referenceId.substring(prefixWithUnderscore.length);
                const parsed = parseInt(suffix, 10);
                if (!isNaN(parsed) && parsed > maxNum) {
                    maxNum = parsed;
                }
            }
        }
        nextNum = maxNum + 1;
    }
    const invoiceId = `${storePrefix}_${String(nextNum).padStart(4, '0')}`;
    const generatedTxs = [];
    let totalInvoiceAmount = 0;
    for (const processItem of itemsToProcess) {
        const { item, quantity, unitPrice, unitSize } = processItem;
        const txId = generateId('tx');
        const totalPrice = unitSize && unitSize > 1 ? (quantity / unitSize) * unitPrice : quantity * unitPrice;
        totalInvoiceAmount += totalPrice;
        // Decrement stock
        database_1.db.updateItem(item.id, { quantity: item.quantity - quantity });
        // Record Stock Transaction
        const newTx = {
            id: txId,
            itemId: item.id,
            type: 'OUT',
            quantity,
            unitPrice,
            totalPrice,
            date: transactionDate,
            partyId: customerId || null,
            partyType: customerId ? 'customer' : 'direct',
            paymentMethod: payMethod === 'SPLIT' ? 'CREDIT' : payMethod,
            notes: notes || 'POS Cart Checkout',
            performedBy,
            createdAt: new Date().toISOString()
        };
        database_1.db.addTransaction(newTx);
        // Add enriched field for return payload
        generatedTxs.push({
            ...newTx,
            itemName: item.name
        });
    }
    // Validate Split Payment parts
    const cashPaid = Number(cashAmount) || 0;
    const creditOwed = Number(creditAmount) || 0;
    if (payMethod === 'SPLIT') {
        if (!customerId) {
            return res.status(400).json({ error: 'Split payment requires selecting a customer account.' });
        }
        const totalParts = cashPaid + creditOwed;
        if (Math.abs(totalParts - totalInvoiceAmount) > 0.05) {
            return res.status(400).json({
                error: `Split payments total (${totalParts}) does not match total invoice amount (${totalInvoiceAmount}).`
            });
        }
    }
    // 3. Process General Ledger entry
    let customerBalance = 0;
    const extraPaid = Number(extraPaidAmount) || 0;
    if (customerId) {
        const customer = database_1.db.getCustomerById(customerId);
        if (payMethod === 'CREDIT') {
            customerBalance = database_1.db.updateCustomerBalance(customerId, totalInvoiceAmount) || 0;
        }
        else if (payMethod === 'SPLIT') {
            customerBalance = database_1.db.updateCustomerBalance(customerId, creditOwed) || 0;
        }
        else {
            customerBalance = customer?.balance || 0;
        }
    }
    const ledgerId = generateId('led');
    const itemDescriptions = itemsToProcess.map(p => `${p.quantity}x ${p.item.name}`).join(', ');
    let ledgerDesc = `POS Checkout (${payMethod}): ${itemDescriptions}`;
    if (payMethod === 'SPLIT') {
        ledgerDesc = `POS Checkout (Split Payment - Cash: ${cashPaid.toFixed(2)}, Credit: ${creditOwed.toFixed(2)}): ${itemDescriptions}`;
    }
    if (extraPaid > 0) {
        ledgerDesc += ` | Extra Cash Paid: ${extraPaid.toFixed(2)} (applied to outstanding balance)`;
    }
    const ledgerEntry = {
        id: ledgerId,
        date: transactionDate,
        partyId: customerId || null,
        partyType: customerId ? 'customer' : 'general',
        transactionType: 'SALE',
        type: 'debit', // Debit increases cash/receivable
        amount: totalInvoiceAmount,
        balanceAfter: customerBalance,
        description: ledgerDesc,
        referenceId: invoiceId,
        paymentMethod: payMethod === 'SPLIT' ? 'CREDIT' : payMethod,
        performedBy,
        createdAt: new Date().toISOString()
    };
    database_1.db.addLedgerEntry(ledgerEntry);
    // Apply extra paid to outstanding debt
    if (extraPaid > 0 && customerId) {
        const finalBalance = database_1.db.updateCustomerBalance(customerId, -extraPaid) || 0;
        const receiptLedgerId = generateId('led');
        const receiptLedgerEntry = {
            id: receiptLedgerId,
            date: transactionDate,
            partyId: customerId,
            partyType: 'customer',
            transactionType: 'RECEIPT',
            type: 'credit', // Credit decreases asset balance
            amount: extraPaid,
            balanceAfter: finalBalance,
            description: `Applied extra payment from Invoice ${invoiceId} to previous outstanding balance`,
            referenceId: invoiceId,
            performedBy,
            createdAt: new Date().toISOString()
        };
        database_1.db.addLedgerEntry(receiptLedgerEntry);
    }
    return res.status(201).json({
        success: true,
        invoiceId,
        ledgerEntry,
        transactions: generatedTxs
    });
});
app.get('/api/purchases/orders', (req, res) => {
    const orders = database_1.db.getPurchaseOrders();
    const suppliers = database_1.db.getSuppliers();
    // Enrich supplier name for display
    const enriched = orders.map(o => {
        const supplier = suppliers.find(s => s.id === o.supplierId);
        return {
            ...o,
            supplierName: supplier ? supplier.name : 'Direct Purchase / Walk-in Supplier'
        };
    });
    return res.json({ orders: enriched });
});
app.post('/api/purchases/request', (req, res) => {
    const { supplierId, paymentMethod, items, notes, date, performedBy } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'At least one catalog item is required for purchase request.' });
    }
    const transactionDate = date || new Date().toISOString();
    const payMethod = paymentMethod === 'CASH' ? 'CASH' : 'CREDIT';
    // Validate items
    const orderItems = [];
    let totalAmount = 0;
    for (const cartItem of items) {
        const dbItem = database_1.db.getItemById(cartItem.itemId);
        if (!dbItem) {
            return res.status(404).json({ error: `Item with ID "${cartItem.itemId}" not found.` });
        }
        const qty = Number(cartItem.quantity);
        if (qty <= 0) {
            return res.status(400).json({ error: `Invalid quantity for item "${dbItem.name}".` });
        }
        const unitCost = Number(cartItem.unitCost) || dbItem.cost;
        const discountPercent = Number(cartItem.discountPercent) || 0;
        const gstPercent = Number(cartItem.gstPercent) || 0;
        const sellingPrice = Number(cartItem.sellingPrice) || dbItem.price;
        const schemePercent = Number(cartItem.schemePercent) || 0;
        const freeQty = Number(cartItem.freeQty) || 0;
        const rowBase = qty * unitCost;
        const discounted = rowBase * (1 - discountPercent / 100);
        const afterScheme = discounted * (1 - schemePercent / 100);
        const rowNet = afterScheme * (1 + gstPercent / 100);
        totalAmount += rowNet;
        orderItems.push({
            itemId: dbItem.id,
            name: dbItem.name,
            sku: dbItem.sku,
            quantity: qty,
            unitCost,
            batchNumber: cartItem.batchNumber || '',
            expiryDate: cartItem.expiryDate || '',
            hsn: cartItem.hsn || '',
            discountPercent,
            gstPercent,
            sellingPrice,
            schemePercent,
            freeQty
        });
    }
    const orderId = generateId('pinv');
    const newOrder = {
        id: orderId,
        supplierId: supplierId || null,
        paymentMethod: payMethod,
        items: orderItems,
        totalAmount,
        notes: notes || 'Purchase order request',
        status: 'PENDING',
        date: transactionDate,
        performedBy,
        createdAt: new Date().toISOString()
    };
    database_1.db.addPurchaseOrder(newOrder);
    return res.status(201).json({
        success: true,
        order: newOrder
    });
});
app.post('/api/purchases/receive', (req, res) => {
    const { orderId, performedBy } = req.body;
    if (!orderId) {
        return res.status(400).json({ error: 'Order ID is required.' });
    }
    const orders = database_1.db.getPurchaseOrders();
    const order = orders.find(o => o.id === orderId);
    if (!order) {
        return res.status(404).json({ error: `Purchase Order "${orderId}" not found.` });
    }
    if (order.status !== 'PENDING') {
        return res.status(400).json({ error: `Purchase Order "${orderId}" has already been received.` });
    }
    // Update order status to RECEIVED
    database_1.db.updatePurchaseOrderStatus(orderId, 'RECEIVED');
    // Process items: increment stock, update cost, and record transactions
    const generatedTxs = [];
    for (const item of order.items) {
        const dbItem = database_1.db.getItemById(item.itemId);
        if (dbItem) {
            const uSize = dbItem.unitSize && dbItem.unitSize > 0 ? dbItem.unitSize : 1;
            const pSize = getPackSizeMultiplier(dbItem.packSize);
            const freeQty = Number(item.freeQty) || 0;
            const addedQty = (item.quantity + freeQty) * uSize * pSize;
            database_1.db.updateItem(dbItem.id, {
                quantity: dbItem.quantity + addedQty,
                cost: dbItem.cost === 0 ? item.unitCost : dbItem.cost,
                price: dbItem.price === 0 ? (item.sellingPrice !== undefined ? item.sellingPrice : dbItem.price) : dbItem.price
            });
            const txId = generateId('tx');
            const newTx = {
                id: txId,
                itemId: item.itemId,
                type: 'IN',
                quantity: addedQty,
                unitPrice: item.unitCost,
                totalPrice: item.quantity * item.unitCost,
                date: new Date().toISOString(),
                partyId: order.supplierId,
                partyType: order.supplierId ? 'supplier' : 'direct',
                paymentMethod: order.paymentMethod,
                notes: order.notes || 'Purchase restock entry',
                performedBy: performedBy || order.performedBy,
                createdAt: new Date().toISOString()
            };
            database_1.db.addTransaction(newTx);
            generatedTxs.push({
                ...newTx,
                itemName: item.name
            });
        }
    }
    // Process supplier balance
    let supplierBalance = 0;
    if (order.supplierId) {
        const supplier = database_1.db.getSupplierById(order.supplierId);
        if (order.paymentMethod === 'CREDIT') {
            supplierBalance = database_1.db.updateSupplierBalance(order.supplierId, order.totalAmount) || 0;
        }
        else {
            supplierBalance = supplier?.balance || 0;
        }
    }
    // Process General Ledger Entry
    const ledgerId = generateId('led');
    const itemDescriptions = order.items.map(i => `${i.quantity}x ${i.name}`).join(', ');
    const ledgerEntry = {
        id: ledgerId,
        date: new Date().toISOString(),
        partyId: order.supplierId,
        partyType: order.supplierId ? 'supplier' : 'general',
        transactionType: 'PURCHASE',
        type: 'credit', // Credit increases payables liability
        amount: order.totalAmount,
        balanceAfter: supplierBalance,
        description: `Bulk Purchase Received (${order.paymentMethod}): ${itemDescriptions}`,
        referenceId: order.id,
        paymentMethod: order.paymentMethod,
        performedBy: performedBy || order.performedBy,
        createdAt: new Date().toISOString()
    };
    database_1.db.addLedgerEntry(ledgerEntry);
    return res.json({
        success: true,
        ledgerEntry,
        transactions: generatedTxs
    });
});
app.put('/api/purchases/orders/:id', (req, res) => {
    const { id } = req.params;
    const { items, notes, date } = req.body;
    const orders = database_1.db.getPurchaseOrders();
    const order = orders.find(o => o.id === id);
    if (!order) {
        return res.status(404).json({ error: `Purchase Order "${id}" not found.` });
    }
    const updates = {};
    if (date) {
        updates.date = date;
        // Sync matching ledger entry if order was already received
        if (order.status === 'RECEIVED') {
            const ledger = database_1.db.getLedger();
            const entry = ledger.find(e => e.referenceId === id);
            if (entry) {
                entry.date = date;
            }
        }
    }
    if (notes !== undefined) {
        updates.notes = notes;
    }
    if (items) {
        if (!Array.isArray(items)) {
            return res.status(400).json({ error: 'Items must be an array.' });
        }
        if (order.status !== 'PENDING') {
            return res.status(400).json({ error: 'Cannot edit items on an order that has already been received.' });
        }
        const updatedItems = [];
        let newTotalAmount = 0;
        for (const updatedItem of items) {
            const dbItem = database_1.db.getItemById(updatedItem.itemId);
            if (!dbItem) {
                return res.status(404).json({ error: `Item with ID "${updatedItem.itemId}" not found.` });
            }
            const qty = Number(updatedItem.quantity);
            if (qty > 0) {
                const unitCost = Number(updatedItem.unitCost) || dbItem.cost;
                const discountPercent = Number(updatedItem.discountPercent) || 0;
                const gstPercent = Number(updatedItem.gstPercent) || 0;
                const sellingPrice = Number(updatedItem.sellingPrice) || dbItem.price;
                const schemePercent = Number(updatedItem.schemePercent) || 0;
                const freeQty = Number(updatedItem.freeQty) || 0;
                const rowBase = qty * unitCost;
                const discounted = rowBase * (1 - discountPercent / 100);
                const afterScheme = discounted * (1 - schemePercent / 100);
                const rowNet = afterScheme * (1 + gstPercent / 100);
                newTotalAmount += rowNet;
                updatedItems.push({
                    itemId: dbItem.id,
                    name: dbItem.name,
                    sku: dbItem.sku,
                    quantity: qty,
                    unitCost,
                    batchNumber: updatedItem.batchNumber || '',
                    expiryDate: updatedItem.expiryDate || '',
                    hsn: updatedItem.hsn || '',
                    discountPercent,
                    gstPercent,
                    sellingPrice,
                    schemePercent,
                    freeQty
                });
            }
        }
        if (updatedItems.length === 0) {
            return res.status(400).json({ error: 'Purchase order must have at least one item with a quantity greater than zero.' });
        }
        updates.items = updatedItems;
        updates.totalAmount = newTotalAmount;
    }
    const updatedOrder = database_1.db.updatePurchaseOrder(id, updates);
    return res.json({
        success: true,
        order: updatedOrder
    });
});
app.delete('/api/purchases/orders/:id', (req, res) => {
    const { id } = req.params;
    const orders = database_1.db.getPurchaseOrders();
    const order = orders.find(o => o.id === id);
    if (!order) {
        return res.status(404).json({ error: `Purchase Order "${id}" not found.` });
    }
    if (order.status !== 'PENDING') {
        return res.status(400).json({ error: 'Cannot discard a purchase order that has already been received.' });
    }
    const deleted = database_1.db.deletePurchaseOrder(id);
    if (!deleted) {
        return res.status(500).json({ error: 'Failed to discard purchase order.' });
    }
    return res.json({ success: true, message: 'Purchase order discarded successfully.' });
});
// ----------------- Draft Carts Routes -----------------
app.get('/api/drafts/pos', (req, res) => {
    return res.json({ drafts: database_1.db.getPOSDrafts() });
});
app.post('/api/drafts/pos', (req, res) => {
    const { id, partyId, paymentMethod, items, notes, isAutoSaved } = req.body;
    const draftId = id || generateId('drf_pos');
    const newDraft = {
        id: draftId,
        partyId: partyId || null,
        paymentMethod: paymentMethod || 'CASH',
        items: items || [],
        notes: notes || '',
        isAutoSaved: !!isAutoSaved,
        createdAt: new Date().toISOString()
    };
    database_1.db.addPOSDraft(newDraft);
    return res.status(201).json({ success: true, draft: newDraft });
});
app.delete('/api/drafts/pos/:id', (req, res) => {
    const { id } = req.params;
    database_1.db.deletePOSDraft(id);
    return res.json({ success: true });
});
app.get('/api/drafts/purchase', (req, res) => {
    return res.json({ drafts: database_1.db.getPurchaseDrafts() });
});
app.post('/api/drafts/purchase', (req, res) => {
    const { id, partyId, paymentMethod, items, notes, isAutoSaved } = req.body;
    const draftId = id || generateId('drf_pur');
    const newDraft = {
        id: draftId,
        partyId: partyId || null,
        paymentMethod: paymentMethod || 'CASH',
        items: items || [],
        notes: notes || '',
        isAutoSaved: !!isAutoSaved,
        createdAt: new Date().toISOString()
    };
    database_1.db.addPurchaseDraft(newDraft);
    return res.status(201).json({ success: true, draft: newDraft });
});
app.delete('/api/drafts/purchase/:id', (req, res) => {
    const { id } = req.params;
    database_1.db.deletePurchaseDraft(id);
    return res.json({ success: true });
});
// ----------------- General Ledger & Financial Overview Routes -----------------
app.get('/api/ledger', (req, res) => {
    const ledger = database_1.db.getLedger();
    const suppliers = database_1.db.getSuppliers();
    const customers = database_1.db.getCustomers();
    // Enrich party names
    const enriched = ledger.map(entry => {
        let partyName = 'General Cash/Bank';
        if (entry.partyType === 'supplier' && entry.partyId) {
            partyName = suppliers.find(s => s.id === entry.partyId)?.name || 'Unknown Supplier';
        }
        else if (entry.partyType === 'customer' && entry.partyId) {
            partyName = customers.find(c => c.id === entry.partyId)?.name || 'Unknown Customer';
        }
        return {
            ...entry,
            partyName
        };
    });
    // Calculate Overview Stats
    const items = database_1.db.getItems();
    const totalStockValue = items.reduce((acc, curr) => {
        const uSize = curr.unitSize && curr.unitSize > 0 ? curr.unitSize : 1;
        const pSize = getPackSizeMultiplier(curr.packSize);
        const gstFactor = 1 + (curr.gstPercent || 0) / 100;
        return acc + (curr.quantity * ((curr.cost * gstFactor) / (uSize * pSize)));
    }, 0);
    const totalStockRetailValue = items.reduce((acc, curr) => {
        const uSize = curr.unitSize && curr.unitSize > 0 ? curr.unitSize : 1;
        const pSize = getPackSizeMultiplier(curr.packSize);
        return acc + (curr.quantity * (curr.price / (uSize * pSize)));
    }, 0);
    const totalReceivables = customers.reduce((acc, curr) => acc + Math.max(0, curr.balance), 0);
    const totalPayables = suppliers.reduce((acc, curr) => acc + Math.max(0, curr.balance), 0);
    // Cash account balance calculations:
    // Cash In: Receipts from customers + CASH sales
    // Cash Out: Payments to suppliers + CASH purchases
    const cashIn = ledger
        .filter(e => e.transactionType === 'RECEIPT' || (e.transactionType === 'SALE' && e.paymentMethod === 'CASH'))
        .reduce((sum, e) => sum + e.amount, 0);
    const cashOut = ledger
        .filter(e => e.transactionType === 'PAYMENT' || (e.transactionType === 'PURCHASE' && e.paymentMethod === 'CASH'))
        .reduce((sum, e) => sum + e.amount, 0);
    const cashBalance = cashIn - cashOut;
    // Sorted by date descending
    const sortedLedger = enriched.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return res.json({
        ledger: sortedLedger,
        summary: {
            totalStockValue,
            totalStockRetailValue,
            totalReceivables,
            totalPayables,
            cashIn,
            cashOut,
            cashBalance
        }
    });
});
// Single Customer/Supplier detailed Ledger history
app.get('/api/ledger/party/:partyId', (req, res) => {
    const { partyId } = req.params;
    const ledger = database_1.db.getLedger().filter(e => e.partyId === partyId);
    const sorted = ledger.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return res.json(sorted);
});
// Catch-all route to serve the built static index.html in production
app.get('*', (req, res) => {
    if (require('fs').existsSync(path_1.default.join(frontendBuildPath, 'index.html'))) {
        res.sendFile(path_1.default.join(frontendBuildPath, 'index.html'));
    }
    else {
        res.send('Inventory Management System Backend is running. Frontend build not found, run in development mode.');
    }
});
app.listen(PORT, () => {
    console.log(`[SERVER] Running at http://localhost:${PORT}`);
    // Auto-open browser in production/packaged mode or standard launch
    const isPackaged = typeof process !== 'undefined' && process.pkg;
    const isProd = process.env.NODE_ENV === 'production' || isPackaged;
    if (isProd) {
        const url = `http://localhost:${PORT}`;
        console.log(`[LAUNCHER] Automatically opening ${url} in Microsoft Edge (App Mode)...`);
        const startCmd = process.platform === 'win32'
            ? `start msedge --app="${url}"`
            : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
        (0, child_process_1.exec)(startCmd, (err) => {
            if (err) {
                console.log(`[LAUNCHER] Edge app mode launch failed. Falling back to default browser. Error: ${err.message}`);
                const fallbackCmd = process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`;
                (0, child_process_1.exec)(fallbackCmd);
            }
        });
    }
});
