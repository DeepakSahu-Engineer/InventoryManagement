import React, { useState } from 'react';
import { Key, Copy, Check, ShieldCheck } from 'lucide-react';

export default function LicenseGenerator() {
  const [targetStoreName, setTargetStoreName] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setGeneratedKey('');
    setCopied(false);

    if (!targetStoreName.trim()) {
      setError('Please enter a store name.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/license/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ storeName: targetStoreName.trim() })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate key');
      }

      setGeneratedKey(data.licenseKey);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!generatedKey) return;
    navigator.clipboard.writeText(generatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={styles.container} className="animate-fade-in">
      <div style={styles.card} className="glass-panel">
        <div style={styles.header}>
          <Key size={26} color="var(--primary)" />
          <div>
            <h3 style={styles.title}>License Key Generator</h3>
            <p style={styles.subtitle}>Superadmin Licensing Center</p>
          </div>
        </div>

        <form onSubmit={handleGenerate} style={styles.form}>
          <div className="form-group">
            <label style={styles.label}>Client Store Name *</label>
            <input
              type="text"
              value={targetStoreName}
              onChange={(e) => setTargetStoreName(e.target.value)}
              placeholder="e.g. Jain Agencies"
              required
              className="form-input"
              style={styles.input}
              disabled={loading}
            />
            <span style={styles.hint}>
              The license key is cryptographically tied to the exact characters of the store name.
            </span>
          </div>

          {error && (
            <div style={styles.errorBanner}>
              <span>⚠️ {error}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={styles.button}
            disabled={loading}
          >
            {loading ? 'Generating Key...' : 'Generate Product License Key'}
          </button>
        </form>

        {generatedKey && (
          <div style={styles.resultBox} className="animate-fade-in">
            <div style={styles.resultHeader}>
              <ShieldCheck size={18} color="var(--success)" />
              <span style={styles.resultTitle}>Successfully Generated License Key:</span>
            </div>
            
            <div style={styles.keyDisplayRow}>
              <code style={styles.keyCode}>{generatedKey}</code>
              <button
                onClick={handleCopy}
                style={styles.copyBtn}
                title="Copy to clipboard"
                className="btn btn-outline"
              >
                {copied ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            
            <p style={styles.instructions}>
              Provide this key to the client. They must enter it exactly into their trial activation box to unlock the software.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '20px',
    paddingBottom: '40px',
  },
  card: {
    width: '100%',
    maxWidth: '560px',
    padding: '30px',
    borderRadius: '16px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    marginBottom: '28px',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '16px',
  },
  title: {
    fontSize: '20px',
    fontWeight: '800',
    letterSpacing: '-0.02em',
    color: 'var(--text-primary)',
    margin: 0,
  },
  subtitle: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    margin: '2px 0 0 0',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    marginBottom: '6px',
    display: 'block',
  },
  input: {
    padding: '12px 14px',
    fontSize: '14px',
  },
  hint: {
    display: 'block',
    fontSize: '11px',
    color: 'var(--text-muted)',
    marginTop: '6px',
    lineHeight: '1.4',
  },
  button: {
    padding: '12px',
    fontWeight: '700',
    fontSize: '14px',
    marginTop: '10px',
  },
  errorBanner: {
    padding: '12px 14px',
    borderRadius: '8px',
    background: 'var(--danger-glow)',
    border: '1px solid var(--danger)',
    color: 'var(--danger)',
    fontSize: '13px',
  },
  resultBox: {
    marginTop: '28px',
    background: 'rgba(255,255,255,0.02)',
    border: '1px dashed var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
  },
  resultHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
  },
  resultTitle: {
    fontSize: '13px',
    fontWeight: '700',
    color: 'var(--text-secondary)',
  },
  keyDisplayRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '12px',
  },
  keyCode: {
    flexGrow: 1,
    padding: '12px 16px',
    borderRadius: '8px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    color: 'var(--primary)',
    fontSize: '18px',
    fontWeight: '750',
    textAlign: 'center',
    letterSpacing: '0.05em',
    fontFamily: 'monospace',
  },
  copyBtn: {
    height: '46px',
    padding: '0 16px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '13px',
  },
  instructions: {
    fontSize: '11px',
    color: 'var(--text-muted)',
    lineHeight: '1.5',
    margin: 0,
  },
};
