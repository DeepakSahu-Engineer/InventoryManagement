import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Users,
  BookOpen,
  LogOut,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ShoppingCart,
  ShoppingBag,
  Settings as SettingsIcon,
  Key
} from 'lucide-react';

interface LayoutProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: any;
  onLogout: () => void;
  lowStockCount: number;
  children: React.ReactNode;
}

export default function Layout({
  activeTab,
  setActiveTab,
  user,
  onLogout,
  lowStockCount,
  children
}: LayoutProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  
  // Read pin status from localStorage (default: false / unpinned / auto-hide)
  const [isPinned, setIsPinned] = useState(() => {
    const saved = localStorage.getItem('sidebar-pinned');
    return saved === 'true';
  });

  const togglePin = () => {
    const nextPin = !isPinned;
    setIsPinned(nextPin);
    localStorage.setItem('sidebar-pinned', String(nextPin));
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  // Restore user's saved transparency preference on mount
  React.useEffect(() => {
    const saved = localStorage.getItem('ui-transparency');
    if (saved !== null) {
      document.documentElement.style.setProperty('--ui-transparency', (Number(saved) / 100).toFixed(2));
    }
  }, []);

  const isSuperAdmin = user?.phoneNumber === 'superadmin';
  const navItems = isSuperAdmin
    ? [
        { id: 'licensing', label: 'License Generator', icon: Key },
        { id: 'settings', label: 'Settings', icon: SettingsIcon }
      ]
    : [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'pos', label: 'POS Billing', icon: ShoppingCart },
        { id: 'purchase', label: 'Purchase Entry', icon: ShoppingBag },
        { id: 'inventory', label: 'Inventory', icon: Package },
        { id: 'parties', label: 'Customers & Suppliers', icon: Users },
        { id: 'ledger', label: 'Accounting Ledger', icon: BookOpen },
        { id: 'settings', label: 'Settings', icon: SettingsIcon },
      ];

  const sidebarOpen = isPinned || isHovered;

  return (
    <div style={styles.appContainer}>
      {/* Sidebar Navigation (Desktop Drawer) */}
      <aside 
        style={{
          ...styles.sidebar,
          width: sidebarOpen ? '260px' : '72px',
          boxShadow: sidebarOpen ? 'var(--shadow-glass)' : 'none',
        }}
        className="glass-panel sidebar-responsive"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div style={{
          ...styles.logoSection,
          justifyContent: sidebarOpen ? 'flex-start' : 'center',
          marginBottom: sidebarOpen ? '36px' : '24px'
        }}>
          <div style={styles.logoIcon}>{user?.storeName?.charAt(0).toUpperCase() || 'A'}</div>
          {sidebarOpen && (
            <div>
              <h1 style={styles.logoText}>{user?.storeName || 'ShopPulse'}</h1>
              <p style={styles.logoSubtext}>Inventory Hub</p>
            </div>
          )}
        </div>

        <nav style={styles.nav}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  ...styles.navBtn,
                  background: isActive ? 'var(--primary-glow)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                  borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                  justifyContent: sidebarOpen ? 'flex-start' : 'center',
                  padding: sidebarOpen ? '12px 14px' : '12px 0',
                }}
                className={!isActive ? 'nav-hover-effect' : ''}
                title={item.label}
              >
                <Icon size={18} style={{ flexShrink: 0 }} />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div style={{ ...styles.sidebarFooter, alignItems: sidebarOpen ? 'stretch' : 'center' }}>
          {sidebarOpen ? (
            <div style={styles.profileBox}>
              <p style={{ fontSize: '13px', fontWeight: '750', color: 'var(--text-primary)', margin: '0 0 2px 0' }}>{user?.name || 'Operator'}</p>
              <p style={styles.profilePhone}>{user?.phoneNumber || '+919999999999'}</p>
              <p style={styles.profileRole}>Store Admin</p>
            </div>
          ) : (
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.05)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              fontSize: '11px',
              marginBottom: '10px'
            }}>
              {user?.name?.charAt(0).toUpperCase() || 'O'}
            </div>
          )}
          
          {/* Pin/Unpin Toggle Button */}
          {sidebarOpen && (
            <button 
              type="button"
              onClick={togglePin}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-secondary)',
                fontSize: '11px',
                fontWeight: '600',
                padding: '6px',
                marginBottom: '10px',
                cursor: 'pointer',
                textAlign: 'center'
              }}
            >
              {isPinned ? '📌 Unpin Menu' : '📍 Pin Menu'}
            </button>
          )}

          <button 
            onClick={onLogout} 
            style={{
              ...styles.logoutBtn,
              justifyContent: sidebarOpen ? 'flex-start' : 'center',
              padding: sidebarOpen ? '10px' : '10px 0',
            }}
            title="Sign Out"
          >
            <LogOut size={16} />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Layout Area */}
      <div 
        style={{
          ...styles.mainArea,
          width: isPinned ? 'calc(100% - 280px)' : 'calc(100% - 90px)'
        }}
        className="main-area-responsive"
      >
        {/* Top Header */}
        <header style={styles.header} className="glass-panel">
          <button style={styles.menuToggle} className="menu-toggle-responsive" onClick={() => setMobileMenuOpen(true)}>
            <Menu size={22} color="var(--text-primary)" />
          </button>

          <h2 style={styles.headerTitle}>
            {navItems.find(n => n.id === activeTab)?.label || 'Overview'}
          </h2>

          <div style={styles.headerControls}>
            {/* Logged in User Badge */}
            {user && (
              <div style={styles.userBadge} className="glass-panel">
                <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                  Logged in: <strong style={{ color: 'var(--text-primary)' }}>{user.name}</strong>
                </span>
              </div>
            )}

            {/* Low stock alerts indicator */}
            {lowStockCount > 0 && (
              <div style={styles.alertBadge} className="badge badge-danger">
                <Bell size={14} />
                <span>{lowStockCount} Low Stock Item{lowStockCount > 1 ? 's' : ''}</span>
              </div>
            )}

            {/* Light / Dark Mode Toggle */}
            <button onClick={toggleTheme} style={styles.iconBtn}>
              {theme === 'dark' ? (
                <Sun size={18} color="var(--warning)" />
              ) : (
                <Moon size={18} color="var(--primary)" />
              )}
            </button>
          </div>
        </header>

        {/* Content Container */}
        <main style={styles.content}>
          {children}
        </main>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div style={styles.mobileOverlay} onClick={() => setMobileMenuOpen(false)}>
          <aside style={styles.mobileSidebar} className="glass-panel" onClick={(e) => e.stopPropagation()}>
            <div style={styles.mobileHeader}>
              <h1 style={styles.logoText}>{user?.storeName || 'Apex Ledger'}</h1>
              <button style={styles.closeBtn} onClick={() => setMobileMenuOpen(false)}>
                <X size={20} color="var(--text-primary)" />
              </button>
            </div>
            
            <nav style={styles.mobileNav}>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    style={{
                      ...styles.navBtn,
                      background: isActive ? 'var(--primary-glow)' : 'transparent',
                      color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                      borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                    }}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div style={styles.mobileFooter}>
              <p style={{ fontSize: '13px', fontWeight: 'bold' }}>{user?.phoneNumber}</p>
              <button onClick={onLogout} style={styles.logoutBtn}>
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Nav Hover styling */}
      <style>{`
        .nav-hover-effect:hover {
          background: var(--border-color) !important;
          color: var(--text-primary) !important;
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  appContainer: {
    display: 'flex',
    minHeight: '100vh',
    width: '100vw',
    background: 'var(--bg-app)',
  },
  sidebar: {
    height: 'calc(100vh - 32px)',
    position: 'sticky',
    top: '16px',
    margin: '16px 0 16px 16px',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 16px',
    borderRadius: '18px',
    zIndex: 10,
    transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
    overflow: 'hidden'
  },
  logoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '36px',
    paddingLeft: '6px',
  },
  logoIcon: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    background: 'var(--primary-gradient)',
    color: '#ffffff',
    fontSize: '20px',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: '18px',
    fontWeight: '700',
    letterSpacing: '-0.02em',
    lineHeight: '1.2',
  },
  logoSubtext: {
    fontSize: '11px',
    color: 'var(--text-secondary)',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    flexGrow: 1,
  },
  navBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 14px',
    borderRadius: '10px',
    border: 'none',
    fontSize: '14px',
    fontWeight: '550',
    cursor: 'pointer',
    textAlign: 'left',
    width: '100%',
    transition: 'all 0.2s ease',
  },
  sidebarFooter: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px',
    marginTop: '20px',
    display: 'flex',
    flexDirection: 'column',
    transition: 'all 0.2s ease'
  },
  profileBox: {
    marginBottom: '16px',
    paddingLeft: '6px',
  },
  profilePhone: {
    fontSize: '13px',
    fontWeight: '600',
  },
  profileRole: {
    fontSize: '11px',
    color: 'var(--text-muted)',
  },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    padding: '10px',
    borderRadius: '10px',
    border: 'none',
    background: 'rgba(239, 68, 68, 0.08)',
    color: 'var(--danger)',
    fontWeight: '550',
    cursor: 'pointer',
    fontSize: '13px',
  },
  mainArea: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    padding: '16px',
    overflowY: 'auto',
    transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  header: {
    height: '64px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
    marginBottom: '20px',
    borderRadius: '14px',
  },
  menuToggle: {
    display: 'none',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px',
  },
  headerTitle: {
    fontSize: '18px',
    fontWeight: '600',
  },
  headerControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  userBadge: {
    padding: '6px 12px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid var(--border-color)',
  },
  alertBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    borderRadius: '8px',
  },
  iconBtn: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    border: '1px solid var(--border-color)',
    background: 'transparent',
  },
  content: {
    flexGrow: 1,
    width: '100%',
  },
  mobileOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.6)',
    backdropFilter: 'blur(4px)',
    zIndex: 99,
    display: 'flex',
  },
  mobileSidebar: {
    width: '280px',
    height: '100%',
    borderRadius: 0,
    borderRight: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 20px',
    animation: 'fadeIn 0.2s ease-out',
  },
  mobileHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '32px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
  },
  mobileNav: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    flexGrow: 1,
  },
  mobileFooter: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
};
