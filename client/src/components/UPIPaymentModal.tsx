import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { X, CheckCircle, QrCode } from 'lucide-react';

interface UPIPaymentModalProps {
  upiId: string;
  storeName: string;
  amount: number;
  onConfirm: () => void;
  onClose: () => void;
}

export default function UPIPaymentModal({ upiId, storeName, amount, onConfirm, onClose }: UPIPaymentModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      // Standard UPI payment protocol link
      const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(storeName)}&am=${amount.toFixed(2)}&cu=INR&tn=Store%20Billing`;
      
      QRCode.toCanvas(
        canvasRef.current,
        upiUrl,
        {
          width: 220,
          margin: 2,
          color: {
            dark: '#0f172a', // deep dark slate
            light: '#ffffff'
          }
        },
        (error) => {
          if (error) console.error('Error generating UPI QR code:', error);
        }
      );
    }
  }, [upiId, storeName, amount]);

  return (
    <div style={styles.backdrop}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <div style={styles.titleContainer}>
            <QrCode size={20} color="#38bdf8" />
            <h3 style={styles.title}>UPI Quick Pay</h3>
          </div>
          <button onClick={onClose} style={styles.closeBtn}>
            <X size={20} />
          </button>
        </div>

        <div style={styles.body}>
          <div style={styles.merchantInfo}>
            <span style={styles.storeName}>{storeName || 'ShopPulse Store'}</span>
            <span style={styles.upiIdText}>UPI ID: {upiId}</span>
          </div>

          <div style={styles.qrWrapper}>
            <canvas ref={canvasRef} style={styles.canvas}></canvas>
          </div>

          <div style={styles.amountBox}>
            <span style={styles.amountLabel}>Amount to Pay</span>
            <span style={styles.amountVal}>INR {amount.toFixed(2)}</span>
          </div>

          <p style={styles.helperText}>
            Ask the customer to scan this QR code using any UPI App (Google Pay, PhonePe, Paytm, BHIM, etc.) to complete payment.
          </p>
        </div>

        <div style={styles.footer}>
          <button onClick={onClose} style={styles.cancelBtn}>
            Cancel
          </button>
          <button onClick={onConfirm} style={styles.confirmBtn}>
            <CheckCircle size={16} style={{ marginRight: '6px' }} />
            Confirm Payment Received
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1100
  },
  modal: {
    backgroundColor: '#1e293b',
    borderRadius: '16px',
    width: '400px',
    maxWidth: '90%',
    padding: '24px',
    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
    border: '1px solid #334155',
    color: '#f8fafc',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #334155',
    paddingBottom: '12px'
  },
  titleContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: '600',
    color: '#38bdf8'
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    transition: 'background-color 0.2s',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    alignItems: 'center'
  },
  merchantInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px'
  },
  storeName: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#f8fafc',
    textAlign: 'center'
  },
  upiIdText: {
    fontSize: '13px',
    color: '#94a3b8',
    fontFamily: 'monospace'
  },
  qrWrapper: {
    padding: '8px',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.2)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center'
  },
  canvas: {
    borderRadius: '6px',
    display: 'block'
  },
  amountBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: '12px 24px',
    borderRadius: '8px',
    border: '1px solid #334155',
    width: '80%'
  },
  amountLabel: {
    fontSize: '12px',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  },
  amountVal: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#10b981', // emerald green
    marginTop: '4px'
  },
  helperText: {
    fontSize: '12px',
    color: '#94a3b8',
    textAlign: 'center',
    margin: 0,
    lineHeight: '1.4'
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    borderTop: '1px solid #334155',
    paddingTop: '16px',
    width: '100%'
  },
  cancelBtn: {
    backgroundColor: 'transparent',
    border: '1px solid #475569',
    color: '#cbd5e1',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'all 0.2s'
  },
  confirmBtn: {
    backgroundColor: '#10b981',
    border: 'none',
    color: '#ffffff',
    padding: '8px 20px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500',
    display: 'inline-flex',
    alignItems: 'center',
    transition: 'background-color 0.2s'
  }
};
