import React, { useState, useEffect } from 'react';
import { ShieldAlert, Key, Store, Plus, Users, RefreshCw, Database, Download, Upload, Layers } from 'lucide-react';

interface SettingsProps {
  user: any;
  onRefreshUser: (updatedUser: any) => void;
  onRefreshData: () => void;
  licenseActivated?: boolean;
}

export default function Settings({ user, onRefreshUser, onRefreshData, licenseActivated }: SettingsProps) {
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

  // Profile Update Form states
  const [profileName, setProfileName] = useState(user?.name || '');
  const [storeName, setStoreName] = useState(user?.storeName || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [password, setPassword] = useState(user?.password || '');
  const [inactivityTimeout, setInactivityTimeout] = useState(user?.inactivityTimeout !== undefined ? user.inactivityTimeout : 120);
  const [backupInterval, setBackupInterval] = useState(user?.backupInterval || 'weekly');
  const [upiId, setUpiId] = useState(user?.upiId || '');

  // Transparency: local-only preference stored in localStorage (0–100)
  const savedTransparency = () => {
    const v = localStorage.getItem('ui-transparency');
    return v !== null ? Number(v) : 60;
  };
  const [transparency, setTransparency] = useState<number>(savedTransparency);

  const applyTransparency = (val: number) => {
    // Invert mapping: 0% (Solid) -> opacity 1.0; 100% (Glass) -> opacity 0.15
    const opacity = 1.0 - (val / 100) * 0.85;
    document.documentElement.style.setProperty('--ui-transparency', opacity.toFixed(2));
    localStorage.setItem('ui-transparency', String(val));
  };

  const fetchResetLog = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/system/reset-log');
      const data = await response.json();
      if (response.ok && data.log) {
        setResetLog(data.log);
      }
    } catch (err) {
      console.error('Failed to load reset log:', err);
    }
  };

  useEffect(() => {
    applyTransparency(savedTransparency());
    fetchResetLog();
  }, []);
  
  // Backup state
  const [backupMsg, setBackupMsg] = useState({ type: '', text: '' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  
  // Multi-user addition states
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  
  const [storeUsers, setStoreUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [userMsg, setUserMsg] = useState({ type: '', text: '' });
  
  // Hard Reset state
  const [resetStep, setResetStep] = useState(0);
  const [resetMsg, setResetMsg] = useState({ type: '', text: '' });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetLog, setResetLog] = useState<any>(null);
  
  const fetchStoreUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await fetch('http://localhost:5000/api/auth/users');
      const data = await response.json();
      if (response.ok) {
        // Filter users that share the same store name
        const filtered = data.users.filter((u: any) => u.storeName === user?.storeName);
        setStoreUsers(filtered);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setStoreName(user.storeName || '');
      setCurrency(user.currency || 'INR');
      setPassword(user.password || '');
      setInactivityTimeout(user.inactivityTimeout !== undefined ? user.inactivityTimeout : 120);
      setBackupInterval(user.backupInterval || 'weekly');
      setUpiId(user.upiId || '');
    }
    fetchStoreUsers();
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    
    if (!profileName || !storeName || !password) {
      setProfileMsg({ type: 'danger', text: 'Name, Store Name, and Password are required.' });
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name: profileName,
          storeName,
          currency,
          password,
          inactivityTimeout,
          backupInterval,
          upiId
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update profile');
      
      setProfileMsg({ type: 'success', text: 'Account profile details updated successfully!' });
      
      // Update parent root state
      onRefreshUser(data.user);
      onRefreshData();
      
      // Refresh user list in case storeName changed
      setTimeout(() => fetchStoreUsers(), 500);
    } catch (err: any) {
      setProfileMsg({ type: 'danger', text: err.message });
    }
  };
  
  const handleHardReset = async () => {
    if (!confirmPassword) {
      setResetMsg({ type: 'danger', text: 'Please enter your password to confirm.' });
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/system/reset', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ password: confirmPassword })
      });
      const data = await response.json();
      if (response.ok) {
        setResetMsg({ type: 'success', text: data.message });
        setResetStep(0);
        setConfirmPassword('');
        onRefreshData();
        fetchResetLog();
      } else {
        setResetMsg({ type: 'danger', text: data.error || 'Reset failed.' });
      }
    } catch (err) {
      console.error(err);
      setResetMsg({ type: 'danger', text: 'Network error occurred during reset.' });
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserMsg({ type: '', text: '' });

    if (!newUserName || !newUserPhone || !newUserPassword) {
      setUserMsg({ type: 'danger', text: 'All fields (Name, Phone, Password) are required.' });
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name: newUserName,
          phoneNumber: newUserPhone,
          password: newUserPassword
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to add store user');

      setUserMsg({ type: 'success', text: `Registered ${newUserName} successfully under store "${user.storeName}"!` });
      
      // Clear inputs
      setNewUserName('');
      setNewUserPhone('');
      setNewUserPassword('');
      
      // Refresh list
      fetchStoreUsers();
    } catch (err: any) {
      setUserMsg({ type: 'danger', text: err.message });
    }
  };

  const handleTogglePermission = async (targetUserId: string, permissionKey: string) => {
    if (!checkIsOwner(user)) return;

    const targetUser = storeUsers.find(u => u.id === targetUserId);
    if (!targetUser) return;

    const updatedPermissions = {
      hardReset: false,
      deleteBill: false,
      addUser: false,
      ...targetUser.permissions,
      [permissionKey]: !targetUser.permissions?.[permissionKey]
    };

    try {
      const response = await fetch(`http://localhost:5000/api/auth/users/${targetUserId}/permissions`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ permissions: updatedPermissions })
      });
      const data = await response.json();
      if (response.ok) {
        fetchStoreUsers();
      } else {
        alert(data.error || 'Failed to update permissions.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error updating permissions.');
    }
  };

  const handleExportBackup = async () => {
    setBackupMsg({ type: '', text: '' });
    try {
      const response = await fetch(`http://localhost:5000/api/backup/export?userId=${user.id}`);
      if (!response.ok) throw new Error('Failed to generate export file');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().split('T')[0];
      a.download = `inventory_backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      setBackupMsg({ type: 'success', text: 'Backup downloaded successfully! Store this file in a safe place.' });
      
      const profileRes = await fetch(`http://localhost:5000/api/auth/users`);
      if (profileRes.ok) {
        const data = await profileRes.json();
        const updated = data.users.find((u: any) => u.id === user.id);
        if (updated) {
          onRefreshUser(updated);
        }
      }
    } catch (err: any) {
      setBackupMsg({ type: 'danger', text: err.message || 'Export failed.' });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleImportBackup = async () => {
    if (!selectedFile) return;
    
    const confirmRestore = window.confirm(
      "⚠️ WARNING: This will completely replace your current database records (inventory stock, sales/purchases history, customers & suppliers ledger) with the backup file data. This action CANNOT be undone.\n\nAre you sure you want to proceed and restore?"
    );
    if (!confirmRestore) return;
    
    setBackupMsg({ type: '', text: '' });
    setImporting(true);
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result;
        if (typeof text !== 'string') throw new Error('Invalid file format.');
        
        const backupData = JSON.parse(text);
        
        const response = await fetch('http://localhost:5000/api/backup/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(backupData)
        });
        
        const resData = await response.json();
        if (!response.ok) throw new Error(resData.error || 'Failed to restore backup.');
        
        setBackupMsg({ type: 'success', text: 'Database restored successfully! The application will now reload to apply changes.' });
        setSelectedFile(null);
        
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } catch (err: any) {
        setBackupMsg({ type: 'danger', text: err.message || 'Import failed.' });
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(selectedFile);
  };

  return (
    <div style={styles.container} className="animate-fade-in">
      <div style={styles.grid} className="split-layout-responsive">
        
        {/* Left Side: Profile Edit Form */}
        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <Store size={22} color="var(--primary)" />
            <h3 style={{ fontSize: '18px', fontWeight: '700' }}>Edit Account & Store Details</h3>
          </div>

          {profileMsg.text && (
            <div style={{
              ...styles.alert,
              background: profileMsg.type === 'success' ? 'var(--success-glow)' : 'var(--danger-glow)',
              borderColor: profileMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
              color: profileMsg.type === 'success' ? 'var(--success)' : 'var(--danger)'
            }}>
              <ShieldAlert size={16} />
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} style={styles.form}>
            <div className="form-group">
              <label>Phone Number (Read-Only Login ID)</label>
              <input
                type="text"
                value={user?.phoneNumber}
                disabled
                className="form-input"
                style={{ background: 'rgba(0,0,0,0.15)', cursor: 'not-allowed', color: 'var(--text-muted)' }}
              />
            </div>

            <div className="form-group">
              <label>Manager Name *</label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Enter your name..."
                required
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label>Store Name *</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Enter store name..."
                required
                disabled={licenseActivated}
                className="form-input"
                style={licenseActivated ? { background: 'rgba(0,0,0,0.15)', cursor: 'not-allowed', color: 'var(--text-muted)' } : undefined}
              />
              {licenseActivated && (
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--warning)', marginTop: '4px' }}>
                  ⚠️ Store name cannot be modified after product license activation.
                </span>
              )}
            </div>

            <div className="form-group">
              <label>Store UPI ID (for receiving UPI payments)</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. storename@okaxis, 9876543210@upi"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label>Default Currency Preference</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="form-input"
              >
                <option value="INR">🇮🇳 Indian Rupee (₹)</option>
                <option value="USD">🇺🇸 US Dollar ($)</option>
              </select>
            </div>

            <div className="form-group">
              <label>Auto-Signout on Inactivity</label>
              <select
                value={inactivityTimeout}
                onChange={(e) => setInactivityTimeout(Number(e.target.value))}
                className="form-input"
              >
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={60}>1 Hour</option>
                <option value={120}>2 Hours (Default)</option>
                <option value={240}>4 Hours</option>
                <option value={480}>8 Hours</option>
                <option value={0}>Disabled</option>
              </select>
            </div>

            <div className="form-group">
              <label>Backup Reminder Schedule</label>
              <select
                value={backupInterval}
                onChange={(e) => setBackupInterval(e.target.value)}
                className="form-input"
              >
                <option value="weekly">Every Week (Recommended)</option>
                <option value="monthly">Every Month</option>
                <option value="yearly">Every Year</option>
                <option value="never">Never Remind</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Change Password *</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Key size={16} color="var(--text-secondary)" style={{ position: 'absolute', left: '12px' }} />
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Set store login password..."
                  required
                  className="form-input"
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Save Profile Changes
            </button>
          </form>
        </div>

        {/* Right Side: Multi-User / Store Employees Directory */}
        <div className="glass-panel" style={styles.card}>
          <div style={styles.cardHeader}>
            <Users size={22} color="var(--success)" />
            <h3 style={{ fontSize: '18px', fontWeight: '700' }}>Store Users / Staff</h3>
            <button 
              onClick={fetchStoreUsers} 
              style={styles.refreshBtn}
              title="Refresh User List"
              disabled={loadingUsers}
            >
              <RefreshCw size={14} className={loadingUsers ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* User List display */}
          <div style={styles.userListContainer}>
            {loadingUsers && storeUsers.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Loading staff users...</p>
            ) : storeUsers.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No employee users registered. Register staff below.</p>
            ) : (
              <div style={styles.userGrid}>
                {storeUsers.map((u: any) => (
                  <div key={u.id} style={{ ...styles.userBadge, flexDirection: 'column', alignItems: 'stretch', gap: '8px' }} className="glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: '600', fontSize: '13px' }}>{u.name}</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{u.phoneNumber}</span>
                      </div>
                      <span className="badge badge-primary" style={{ fontSize: '10px' }}>
                        {u.id === user.id ? 'Active' : 'Employee'}
                      </span>
                    </div>
                    {!checkIsOwner(u) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '8px', marginTop: '4px' }}>
                        <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Permissions</span>
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', cursor: checkIsOwner(user) ? 'pointer' : 'default', userSelect: 'none' }}>
                            <input
                              type="checkbox"
                              checked={!!u.permissions?.hardReset}
                              disabled={!checkIsOwner(user)}
                              onChange={() => handleTogglePermission(u.id, 'hardReset')}
                              style={{ width: '13px', height: '13px', accentColor: 'var(--danger)' }}
                            />
                            <span>Hard Reset</span>
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', cursor: checkIsOwner(user) ? 'pointer' : 'default', userSelect: 'none' }}>
                            <input
                              type="checkbox"
                              checked={!!u.permissions?.deleteBill}
                              disabled={!checkIsOwner(user)}
                              onChange={() => handleTogglePermission(u.id, 'deleteBill')}
                              style={{ width: '13px', height: '13px', accentColor: 'var(--danger)' }}
                            />
                            <span>Delete Bill</span>
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', cursor: checkIsOwner(user) ? 'pointer' : 'default', userSelect: 'none' }}>
                            <input
                              type="checkbox"
                              checked={!!u.permissions?.addUser}
                              disabled={!checkIsOwner(user)}
                              onChange={() => handleTogglePermission(u.id, 'addUser')}
                              style={{ width: '13px', height: '13px', accentColor: 'var(--danger)' }}
                            />
                            <span>Add User</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={styles.divider}></div>

          {/* Add Employee Form */}
          <div style={{ marginTop: '16px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Plus size={16} />
              <span>Add Staff / Employee Account</span>
            </h4>

            {!hasPermission(user, 'addUser') ? (
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic', background: 'rgba(0,0,0,0.12)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', margin: 0 }}>
                🔒 You do not have permission to add new staff/employee accounts.
              </p>
            ) : (
              <>
                {userMsg.text && (
                  <div style={{
                    ...styles.alert,
                    background: userMsg.type === 'success' ? 'var(--success-glow)' : 'var(--danger-glow)',
                    borderColor: userMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
                    color: userMsg.type === 'success' ? 'var(--success)' : 'var(--danger)'
                  }}>
                    <ShieldAlert size={16} />
                    <span>{userMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleAddEmployee} style={styles.form}>
                  <div className="form-group">
                    <label>Staff/Employee Name *</label>
                    <input
                      type="text"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="e.g. Amit Kumar (Cashier)"
                      required
                      className="form-input"
                      style={{ padding: '8px 12px', fontSize: '13px' }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Login Phone Number *</label>
                    <input
                      type="text"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      placeholder="e.g. +919900990099"
                      required
                      className="form-input"
                      style={{ padding: '8px 12px', fontSize: '13px' }}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '18px' }}>
                    <label>Employee Password *</label>
                    <input
                      type="text"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="Set login password..."
                      required
                      className="form-input"
                      style={{ padding: '8px 12px', fontSize: '13px' }}
                    />
                  </div>

                  <button type="submit" className="btn btn-success" style={{ width: '100%', padding: '10px' }}>
                    Create Employee Profile
                  </button>
                </form>
              </>
            )}
          </div>

        </div>

      </div>

      {/* Database Backup & Restore Panel */}
      <div className="glass-panel" style={{ ...styles.card, marginTop: '20px' }}>
        <div style={styles.cardHeader}>
          <Database size={22} color="var(--primary)" />
          <h3 style={{ fontSize: '18px', fontWeight: '700' }}>Local Database Backup & Restore</h3>
        </div>
        
        <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '20px', lineHeight: '1.5' }}>
          Protect your inventory, billing, transactions, and accounting ledgers from unexpected hardware failure or system crashes. 
          Export your complete database to a single backup file and save it on a safe external storage drive, or upload it to your email.
        </p>

        {backupMsg.text && (
          <div style={{
            ...styles.alert,
            background: backupMsg.type === 'success' ? 'var(--success-glow)' : 'var(--danger-glow)',
            borderColor: backupMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
            color: backupMsg.type === 'success' ? 'var(--success)' : 'var(--danger)'
          }}>
            <ShieldAlert size={16} />
            <span>{backupMsg.text}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          {/* Export section */}
          <div className="glass-panel" style={{ flex: 1, padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', minWidth: '280px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Download size={18} color="var(--primary)" />
              <span>Export Database Backup</span>
            </h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', marginBottom: '20px' }}>
              Download a complete snapshot of all tables as a JSON file. 
              {user?.lastBackupDate && (
                <span style={{ display: 'block', marginTop: '8px', color: 'var(--text-secondary)' }}>
                  📅 Last backed up: <strong>{new Date(user.lastBackupDate).toLocaleDateString()} {new Date(user.lastBackupDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                </span>
              )}
            </p>
            <button 
              onClick={handleExportBackup} 
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', border: 'none' }}
            >
              <Download size={16} />
              <span>Download Backup (.json)</span>
            </button>
          </div>

          {/* Import section */}
          <div className="glass-panel" style={{ flex: 1, padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', minWidth: '280px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Upload size={18} color="var(--success)" />
              <span>Restore Database from Backup</span>
            </h4>
            <p style={{ color: 'var(--danger)', fontSize: '12.5px', marginBottom: '20px', fontWeight: '500' }}>
              ⚠️ WARNING: Uploading a backup will overwrite all current items, suppliers, ledger, and transaction history.
            </p>
            
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input 
                type="file" 
                accept=".json"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
                id="backup-file-upload"
              />
              <label 
                htmlFor="backup-file-upload" 
                className="btn btn-outline" 
                style={{ 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px', 
                  padding: '10px 16px',
                  margin: 0
                }}
              >
                <Upload size={15} />
                <span>{selectedFile ? selectedFile.name : 'Choose Backup File'}</span>
              </label>

              <button 
                onClick={handleImportBackup}
                disabled={!selectedFile || importing}
                className="btn btn-success"
                style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '8px', border: 'none' }}
              >
                <span>{importing ? 'Restoring...' : 'Restore Now'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* UI Transparency Control Panel */}
      <div className="glass-panel" style={{ ...styles.card, marginTop: '20px' }}>
        <div style={styles.cardHeader}>
          <Layers size={22} color="var(--info)" />
          <h3 style={{ fontSize: '18px', fontWeight: '700' }}>UI Transparency Control</h3>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '20px', lineHeight: '1.6' }}>
          Adjust the glass-panel transparency of the entire interface. Higher values give a more translucent,
          frosted-glass look; lower values make panels more solid and easier to read.
        </p>

        {/* Live preview strip */}
        <div style={{
          padding: '16px 20px',
          borderRadius: '12px',
          marginBottom: '20px',
          border: '1px dashed var(--border-focus)',
          background: 'var(--glass-bg)',
          backdropFilter: 'var(--glass-blur)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '500' }}>Live Preview</span>
          <span style={{
            fontSize: '22px',
            fontWeight: '800',
            background: 'var(--primary-gradient)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            {transparency}%
          </span>
        </div>

        {/* Slider */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', fontWeight: '600' }}>
            <span>🧊 Solid (0%)</span>
            <span>Transparency Level</span>
            <span>🪟 Full Glass (100%)</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={transparency}
            onChange={(e) => {
              const val = Number(e.target.value);
              setTransparency(val);
              applyTransparency(val);
            }}
            style={{
              width: '100%',
              height: '6px',
              borderRadius: '4px',
              accentColor: 'var(--primary)',
              cursor: 'pointer',
            }}
          />
          {/* Preset buttons */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
            {[0, 20, 40, 60, 80, 100].map(preset => (
              <button
                key={preset}
                type="button"
                className={`btn ${transparency === preset ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '5px 14px', fontSize: '12px', fontWeight: '600' }}
                onClick={() => {
                  setTransparency(preset);
                  applyTransparency(preset);
                }}
              >
                {preset}%
              </button>
            ))}
          </div>
          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
            ✅ Preference is saved automatically in your browser and restored on next login.
          </p>
        </div>
      </div>
      
      {/* Database Hard Reset Panel */}
      <div className="glass-panel" style={{ ...styles.card, marginTop: '20px', border: '1px solid var(--danger-glow)' }}>
        <div style={styles.cardHeader}>
          <ShieldAlert size={22} color="var(--danger)" />
          <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--danger)' }}>Dangerous Zone: Hard Reset</h3>
        </div>

        {!hasPermission(user, 'hardReset') ? (
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic', background: 'rgba(0,0,0,0.12)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', margin: 0 }}>
            🔒 You do not have permission to perform a database hard reset.
          </p>
        ) : (
          <>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '20px', lineHeight: '1.6' }}>
              Deletes all database records including catalog items, transactions, suppliers, customers, and ledger logs. 
              This will reset the system back to a clean slate as a brand new store. **This action is irreversible.**
            </p>

            {resetMsg.text && (
              <div style={{
                ...styles.alert,
                borderColor: resetMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
                background: resetMsg.type === 'success' ? 'var(--success-glow)' : 'var(--danger-glow)',
                color: resetMsg.type === 'success' ? 'var(--success)' : 'var(--danger)',
                marginBottom: '20px'
              }}>
                {resetMsg.text}
              </div>
            )}

            {resetStep === 0 && (
              <button 
                type="button" 
                className="btn btn-danger" 
                onClick={() => setResetStep(1)}
                style={{ width: 'fit-content' }}
              >
                Reset Store Database
              </button>
            )}

            {resetStep === 1 && (
              <div style={{ background: 'rgba(239, 68, 68, 0.05)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <p style={{ fontWeight: '600', color: 'var(--text-primary)', marginBottom: '12px', fontSize: '14px' }}>
                  ⚠️ [1/2] Are you absolutely sure? This will delete ALL store records.
                </p>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button 
                    type="button" 
                    className="btn btn-danger" 
                    onClick={() => setResetStep(2)}
                  >
                    Yes, Proceed
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-outline" 
                    onClick={() => setResetStep(0)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {resetStep === 2 && (
              <div style={{ background: 'rgba(239, 68, 68, 0.08)', padding: '16px', borderRadius: '12px', border: '1px solid var(--danger)' }}>
                <p style={{ fontWeight: '700', color: 'var(--danger)', marginBottom: '12px', fontSize: '14px' }}>
                  🚨 [2/2] FINAL CONFIRMATION: Permanent loss of all inventory items, billing invoices, and party accounts will occur.
                </p>
                
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '13.5px', fontWeight: '600', marginBottom: '6px', color: 'var(--text-primary)' }}>
                    Please enter your password to authorize this reset:
                  </label>
                  <input
                    type="password"
                    placeholder="Enter account password..."
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="form-input"
                    style={{ maxWidth: '320px', background: 'rgba(0,0,0,0.5)', borderColor: 'var(--danger)' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button 
                    type="button" 
                    className="btn btn-danger" 
                    onClick={handleHardReset}
                    style={{ background: 'var(--danger-gradient)', fontWeight: '700' }}
                  >
                    Permanently Clear Store
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-outline" 
                    onClick={() => {
                      setResetStep(0);
                      setConfirmPassword('');
                    }}
                  >
                    Cancel / Keep Data
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {resetLog && (
        <div className="glass-panel" style={{ ...styles.card, marginTop: '20px', background: 'rgba(0,0,0,0.15)', border: '1px dashed var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-secondary)' }}>
              📅 Last Hard Reset Activity:
            </span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-primary)', margin: 0 }}>
            Performed by: <strong>{resetLog.performedBy}</strong> ({resetLog.phoneNumber}) on <strong>{new Date(resetLog.date).toLocaleString()}</strong>
          </p>
        </div>
      )}

    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    paddingBottom: '30px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '20px',
    alignItems: 'start',
  },
  card: {
    padding: '24px',
    borderRadius: '16px',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '20px',
    position: 'relative',
  },
  refreshBtn: {
    position: 'absolute',
    right: '0',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--text-secondary)',
    padding: '4px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  alert: {
    padding: '12px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '18px',
    border: '1px solid',
  },
  userListContainer: {
    maxHeight: '180px',
    overflowY: 'auto',
    marginBottom: '16px',
  },
  userGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  userBadge: {
    padding: '10px 14px',
    borderRadius: '10px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    borderTop: '1px solid var(--border-color)',
    margin: '16px 0',
  },
};
