import { useState } from 'react';
import { Phone, Key, ShieldAlert, Loader2, Moon, Sun, User, Store } from 'lucide-react';

interface AuthPageProps {
  onLoginSuccess: (user: any, token: string) => void;
}

export default function AuthPage({ onLoginSuccess }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  
  // Login & Signup States
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber || !password) {
      setError('Please enter both your phone number and password.');
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber, password }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Login failed');
      
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Incorrect credentials. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber || !name.trim() || !storeName.trim() || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber, name, storeName, currency, password }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Registration failed');
      
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Store registration failed. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={styles.container} className={`theme-${theme}`}>
      <div style={styles.glowBg1}></div>
      <div style={styles.glowBg2}></div>

      {/* Theme Toggle */}
      <button onClick={toggleTheme} style={styles.themeToggleBtn} className="glass-panel text-secondary">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <div style={styles.authCard} className="glass-panel glass-shadow">
        
        {/* Header */}
        <div style={styles.header}>
          <div className="logo-glow" style={{ fontSize: '28px', fontWeight: '800', marginBottom: '8px', letterSpacing: '-0.5px' }}>
            {isLogin ? 'Sign In to Store' : 'Create Store Ledger'}
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
            {isLogin 
              ? 'Enter phone & password to access inventory' 
              : 'Register your retail store & setup manager profile'
            }
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={styles.alert}>
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Password Login Form */}
        {isLogin ? (
          <form onSubmit={handleLogin} style={{ width: '100%' }}>
            <div className="form-group">
              <label>Phone Number ID</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Phone size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="e.g. +919999999999"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label>Store Password</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Key size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="password"
                  placeholder="Enter login password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={styles.submitBtn} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="spinner" /> Authenticating...
                </>
              ) : (
                'Sign In Account'
              )}
            </button>
            
            <div style={styles.toggleFooter}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>First time registering? </span>
              <button 
                type="button" 
                onClick={() => { setIsLogin(false); setError(''); }}
                style={styles.toggleLink}
              >
                Create Store Account
              </button>
            </div>
          </form>
        ) : (
          /* Store Signup Form */
          <form onSubmit={handleSignup} style={{ width: '100%' }}>
            <div className="form-group">
              <label>Manager Phone Number ID *</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Phone size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="e.g. +917777777777"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Full Manager Name *</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <User size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="e.g. Deepak Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Store Name *</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Store size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="e.g. Sharma Kirana Store"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Default Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD')}
                className="form-input"
                style={{ cursor: 'pointer' }}
                disabled={isLoading}
              >
                <option value="INR">🇮🇳 Indian Rupee (₹)</option>
                <option value="USD">🇺🇸 US Dollar ($)</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label>Create Login Password *</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Key size={16} color="var(--text-secondary)" style={styles.inputIcon} />
                <input
                  type="password"
                  placeholder="Choose login password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-input"
                  style={styles.paddedInput}
                  disabled={isLoading}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={styles.submitBtn} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 size={16} className="spinner" /> Creating Store Profile...
                </>
              ) : (
                'Create Store & Admin Account'
              )}
            </button>

            <div style={styles.toggleFooter}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Already registered? </span>
              <button 
                type="button" 
                onClick={() => { setIsLogin(true); setError(''); }}
                style={styles.toggleLink}
              >
                Sign In
              </button>
            </div>
          </form>
        )}
      </div>
      
      {/* Styles Injection for Spinner */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .spinner {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    position: 'relative',
    overflow: 'hidden',
  },
  glowBg1: {
    position: 'absolute',
    width: '400px',
    height: '400px',
    background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(0,0,0,0) 70%)',
    top: '-10%',
    left: '-10%',
    zIndex: -1,
  },
  glowBg2: {
    position: 'absolute',
    width: '500px',
    height: '500px',
    background: 'radial-gradient(circle, rgba(168, 85, 247, 0.12) 0%, rgba(0,0,0,0) 70%)',
    bottom: '-10%',
    right: '-10%',
    zIndex: -1,
  },
  themeToggleBtn: {
    position: 'absolute',
    top: '24px',
    right: '24px',
    width: '42px',
    height: '42px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    border: '1px solid var(--border-color)',
    background: 'transparent'
  },
  authCard: {
    width: '100%',
    maxWidth: '420px',
    padding: '40px 32px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  header: {
    textAlign: 'center',
    marginBottom: '32px',
  },
  alert: {
    width: '100%',
    background: 'var(--danger-glow)',
    border: '1px solid var(--danger)',
    color: 'var(--danger)',
    padding: '12px 16px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '24px',
    fontSize: '13px',
  },
  inputIcon: {
    position: 'absolute',
    left: '14px',
    zIndex: 1,
  },
  paddedInput: {
    paddingLeft: '42px',
    width: '100%',
  },
  submitBtn: {
    width: '100%',
    padding: '12px',
    fontSize: '14px',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    marginTop: '10px',
  },
  toggleFooter: {
    marginTop: '20px',
    textAlign: 'center',
    fontSize: '13px',
  },
  toggleLink: {
    background: 'none',
    border: 'none',
    color: 'var(--primary)',
    fontWeight: '600',
    cursor: 'pointer',
    padding: '0',
    fontSize: '13px',
  }
};
