import React, { useState } from 'react';
import BarcodeGenerator from './BarcodeGenerator';

interface BarcodeLabelModalProps {
  item: any;
  storeName: string;
  onClose: () => void;
}

export default function BarcodeLabelModal({ item, storeName, onClose }: BarcodeLabelModalProps) {
  const [quantity, setQuantity] = useState(1);

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // Build print HTML content
    let labelsHtml = '';
    for (let i = 0; i < quantity; i++) {
      labelsHtml += `
        <div class="label-card">
          <div class="store-name">${storeName || 'ShopPulse'}</div>
          <div class="item-name">${item.name}</div>
          <div class="barcode-container">
            ${document.getElementById('preview-barcode-svg')?.outerHTML || ''}
          </div>
          <div class="sku-text">${item.sku}</div>
          <div class="price-tag">Price: INR ${Number(item.price).toFixed(2)}</div>
        </div>
      `;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Labels - ${item.name}</title>
          <style>
            @page {
              size: 50mm 25mm; /* standard barcode label size */
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #fff;
            }
            .label-card {
              width: 50mm;
              height: 25mm;
              box-sizing: border-box;
              padding: 1.5mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              align-items: center;
              page-break-after: always;
              overflow: hidden;
            }
            .store-name {
              font-size: 6pt;
              font-weight: bold;
              text-transform: uppercase;
              color: #000;
              text-align: center;
              line-height: 1;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              width: 100%;
            }
            .item-name {
              font-size: 7pt;
              font-weight: 600;
              color: #000;
              text-align: center;
              line-height: 1.1;
              display: -webkit-box;
              -webkit-line-clamp: 1;
              -webkit-box-orient: vertical;
              overflow: hidden;
              width: 100%;
              margin: 0.5mm 0;
            }
            .barcode-container {
              display: flex;
              justify-content: center;
              align-items: center;
              height: 11mm;
              width: 100%;
              overflow: hidden;
            }
            .barcode-container svg {
              max-height: 100%;
              max-width: 100%;
              height: auto;
              width: auto;
            }
            .sku-text {
              font-size: 5.5pt;
              font-family: monospace;
              color: #000;
              margin-top: -0.5mm;
            }
            .price-tag {
              font-size: 6.5pt;
              font-weight: bold;
              color: #000;
              line-height: 1;
            }
          </style>
        </head>
        <body>
          ${labelsHtml}
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div style={styles.backdrop}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h3 style={styles.title}>Generate Barcode Label</h3>
          <button onClick={onClose} style={styles.closeBtn}>&times;</button>
        </div>

        <div style={styles.body}>
          {/* Label Preview */}
          <div style={styles.previewContainer}>
            <span style={styles.previewLabel}>Label Preview (Actual Size: 50mm x 25mm)</span>
            <div style={styles.labelCard}>
              <div style={styles.storeName}>{storeName || 'ShopPulse'}</div>
              <div style={styles.itemName}>{item.name}</div>
              <div id="preview-barcode-svg" style={styles.barcodeContainer}>
                <BarcodeGenerator value={item.sku} width={1.5} height={40} />
              </div>
              <div style={styles.skuText}>{item.sku}</div>
              <div style={styles.priceTag}>Price: INR {Number(item.price).toFixed(2)}</div>
            </div>
          </div>

          {/* Form Controls */}
          <div style={styles.controls}>
            <label style={styles.inputLabel}>Number of Labels to Print</label>
            <div style={styles.qtyContainer}>
              <button 
                onClick={() => setQuantity(Math.max(1, quantity - 1))} 
                style={styles.qtyBtn}
              >
                -
              </button>
              <input
                type="number"
                min="1"
                max="100"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                style={styles.qtyInput}
              />
              <button 
                onClick={() => setQuantity(quantity + 1)} 
                style={styles.qtyBtn}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div style={styles.footer}>
          <button onClick={onClose} style={styles.cancelBtn}>
            Cancel
          </button>
          <button onClick={handlePrint} style={styles.printBtn}>
            Print Labels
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
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  modal: {
    backgroundColor: '#1e293b',
    borderRadius: '12px',
    width: '420px',
    maxWidth: '90%',
    padding: '24px',
    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)',
    border: '1px solid #334155',
    color: '#f8fafc'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    borderBottom: '1px solid #334155',
    paddingBottom: '10px'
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
    fontSize: '24px',
    cursor: 'pointer',
    padding: '0 5px'
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  previewContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px'
  },
  previewLabel: {
    fontSize: '12px',
    color: '#94a3b8'
  },
  labelCard: {
    width: '260px',
    height: '130px',
    backgroundColor: '#ffffff',
    color: '#000000',
    borderRadius: '4px',
    padding: '8px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.3)',
    border: '1px solid #e2e8f0'
  },
  storeName: {
    fontSize: '10px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#1e293b',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    width: '100%',
    textAlign: 'center'
  },
  itemName: {
    fontSize: '11px',
    fontWeight: '600',
    color: '#000000',
    textAlign: 'center',
    lineHeight: '1.2',
    display: '-webkit-box',
    WebkitLineClamp: 1,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    width: '100%',
    margin: '2px 0'
  },
  barcodeContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '50px',
    width: '100%',
    overflow: 'hidden'
  },
  skuText: {
    fontSize: '9px',
    fontFamily: 'monospace',
    color: '#334155',
    marginTop: '-4px'
  },
  priceTag: {
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#0f172a'
  },
  controls: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  inputLabel: {
    fontSize: '14px',
    color: '#e2e8f0',
    fontWeight: '500'
  },
  qtyContainer: {
    display: 'flex',
    alignItems: 'center',
    border: '1px solid #475569',
    borderRadius: '6px',
    overflow: 'hidden',
    width: 'fit-content'
  },
  qtyBtn: {
    backgroundColor: '#334155',
    color: '#f8fafc',
    border: 'none',
    width: '36px',
    height: '36px',
    fontSize: '18px',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
    outline: 'none'
  },
  qtyInput: {
    width: '60px',
    height: '36px',
    textAlign: 'center',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    border: 'none',
    fontSize: '16px',
    outline: 'none'
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '24px',
    borderTop: '1px solid #334155',
    paddingTop: '16px'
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
  printBtn: {
    backgroundColor: '#0284c7',
    border: 'none',
    color: '#ffffff',
    padding: '8px 20px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500',
    transition: 'background-color 0.2s'
  }
};
