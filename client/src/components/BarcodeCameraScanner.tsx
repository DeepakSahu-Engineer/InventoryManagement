import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, RefreshCw } from 'lucide-react';

interface BarcodeCameraScannerProps {
  onScan: (sku: string) => void;
  onClose: () => void;
}

export default function BarcodeCameraScanner({ onScan, onClose }: BarcodeCameraScannerProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameras, setCameras] = useState<any[]>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const scannerId = "camera-barcode-reader";
    const html5Qrcode = new Html5Qrcode(scannerId);
    scannerRef.current = html5Qrcode;

    // Get available cameras
    Html5Qrcode.getCameras().then(devices => {
      if (devices && devices.length > 0) {
        setCameras(devices);
        // Find environment camera (back camera) or default to the first one
        const backCamera = devices.find(device => 
          device.label.toLowerCase().includes('back') || 
          device.label.toLowerCase().includes('environment')
        );
        const initialCameraId = backCamera ? backCamera.id : devices[0].id;
        setActiveCameraId(initialCameraId);
        startScanning(html5Qrcode, initialCameraId);
      } else {
        setErrorMsg("No cameras found on your device.");
      }
    }).catch(err => {
      console.error("Failed to get cameras:", err);
      setErrorMsg("Permission denied or camera not accessible.");
    });

    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(err => console.error("Error stopping scanner:", err));
      }
    };
  }, []);

  const startScanning = (scanner: Html5Qrcode, cameraId: string) => {
    setErrorMsg(null);
    scanner.start(
      cameraId,
      {
        fps: 15,
        qrbox: (width, height) => {
          // Barcode box is wider than tall
          const boxWidth = Math.min(width * 0.85, 320);
          const boxHeight = Math.min(height * 0.45, 160);
          return { width: boxWidth, height: boxHeight };
        },
        aspectRatio: 1.777778
      },
      (decodedText) => {
        // Success
        onScan(decodedText);
      },
      () => {
        // Ignore verbose scanning noise
      }
    ).catch(err => {
      console.error("Error starting camera scanner:", err);
      setErrorMsg(`Failed to start camera feed: ${err.message || err}`);
    });
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCameraId = e.target.value;
    setActiveCameraId(newCameraId);

    if (scannerRef.current) {
      if (scannerRef.current.isScanning) {
        scannerRef.current.stop().then(() => {
          if (scannerRef.current) {
            startScanning(scannerRef.current, newCameraId);
          }
        }).catch(err => {
          console.error("Failed to stop scanner before switching camera:", err);
        });
      } else {
        startScanning(scannerRef.current, newCameraId);
      }
    }
  };

  return (
    <div style={styles.backdrop}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <div style={styles.titleContainer}>
            <Camera size={20} color="#38bdf8" />
            <h3 style={styles.title}>Scan Barcode via Camera</h3>
          </div>
          <button onClick={onClose} style={styles.closeBtn}>
            <X size={20} />
          </button>
        </div>

        <div style={styles.body}>
          {errorMsg ? (
            <div style={styles.errorContainer}>
              <p style={styles.errorText}>{errorMsg}</p>
              <button 
                onClick={() => window.location.reload()} 
                style={styles.retryBtn}
              >
                <RefreshCw size={14} style={{ marginRight: '6px' }} />
                Retry
              </button>
            </div>
          ) : (
            <div style={styles.scannerWrapper}>
              <div id="camera-barcode-reader" style={styles.readerContainer}></div>
              <div style={styles.scanOverlay}>
                <div style={styles.laser}></div>
              </div>
            </div>
          )}

          {cameras.length > 1 && (
            <div style={styles.cameraSelectorWrapper}>
              <label style={styles.selectLabel}>Select Camera:</label>
              <select 
                value={activeCameraId || ''} 
                onChange={handleCameraChange}
                style={styles.selectInput}
              >
                {cameras.map(device => (
                  <option key={device.id} value={device.id}>
                    {device.label || `Camera ${cameras.indexOf(device) + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p style={styles.helperText}>
            Align the product barcode within the scanning region. Make sure there is sufficient lighting.
          </p>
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
    width: '460px',
    maxWidth: '92%',
    padding: '24px',
    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
    border: '1px solid #334155',
    color: '#f8fafc',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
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
  scannerWrapper: {
    position: 'relative',
    width: '100%',
    aspectRatio: '1.333',
    backgroundColor: '#0f172a',
    borderRadius: '12px',
    overflow: 'hidden',
    border: '2px solid #334155'
  },
  readerContainer: {
    width: '100%',
    height: '100%',
  },
  scanOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center'
  },
  laser: {
    width: '85%',
    height: '2px',
    backgroundColor: '#ef4444',
    boxShadow: '0 0 8px #ef4444',
    position: 'absolute',
    animation: 'scanAnimation 2s infinite ease-in-out'
  },
  errorContainer: {
    padding: '24px',
    textAlign: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    borderRadius: '12px',
    width: '100%',
    boxSizing: 'border-box'
  },
  errorText: {
    color: '#fca5a5',
    margin: '0 0 16px 0',
    fontSize: '14px'
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    color: '#ffffff',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '500',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  cameraSelectorWrapper: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  selectLabel: {
    fontSize: '13px',
    color: '#cbd5e1',
    fontWeight: '500'
  },
  selectInput: {
    width: '100%',
    padding: '10px 12px',
    backgroundColor: '#0f172a',
    border: '1px solid #475569',
    borderRadius: '8px',
    color: '#f8fafc',
    fontSize: '14px',
    outline: 'none',
    cursor: 'pointer'
  },
  helperText: {
    fontSize: '12px',
    color: '#94a3b8',
    textAlign: 'center',
    margin: 0,
    lineHeight: '1.4'
  }
};

// Add CSS keyframe animation for the scanning laser
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    @keyframes scanAnimation {
      0% { top: 25%; }
      50% { top: 75%; }
      100% { top: 25%; }
    }
  `;
  document.head.appendChild(styleSheet);
}
