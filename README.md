# Premium Inventory & Accounting Management System

This repository compiles into a standalone offline Windows application. You only need to distribute the **`Setup.exe`** file to your end users.

---

## 🚀 End-User Installation Guide

To install and run the application on any Windows machine:

1. **Copy `Setup.exe`** to the user's machine.
2. **Double-click `Setup.exe`**:
   - A modern installation wizard will open.
   - Click **Install Now**. It will instantly extract files to the user's local directory (requires no administrator UAC prompts).
3. **Launch the application**:
   - Leave the "Launch Apex Inventory System now" checkbox checked and click **Finish**.
   - The application will automatically open in a clean, dedicated window (powered by Microsoft Edge App Mode) without browser tabs or address bars.
4. **Subsequent Launches**:
   - Double-click the **Apex Inventory System** shortcut on your **Desktop** or find it in your **Start Menu**.

*Note: Closing the application window will automatically shut down the background server process within 7 seconds, freeing up system resources.*

---

## 🔑 Default Login Credentials

The system includes two predefined login accounts:

1. **Default Store Manager Account**
   * **Phone Number ID**: `+919999999999`
   * **Password**: `admin`
   * *Purpose*: Standard operations manager (Billing, inventory count, customers/suppliers payment ledger, accounting statements).

2. **Superadmin Account (Licensing Center)**
   * **Phone Number ID**: `superadmin`
   * **Password**: `1015P@ssw0rd`
   * *Purpose*: Used exclusively to generate product activation license keys for client stores. This account has no access to sales or billing records.

---

## 💾 Data Backups & Recovery

All inventory records, invoices, customer details, and ledger histories are saved to a zero-install database file (`db.json`):
* **Local Database Location**: The database is saved at `%LocalAppData%\Programs\ApexInventory\data\db.json` on the user's computer.
* **Database Safety**: Installing updates or running `Setup.exe` again will **never** overwrite or delete the existing database.
* **Manual Backup / Emailing (Recommended)**:
  - Go to the **Settings** tab in the application.
  - Locate the **Local Database Backup & Restore** panel.
  - Click **Download Backup (.json)** to download your complete database file. You can email this file to yourself weekly or monthly to secure your data.
* **Data Restore**:
  - In case of a system crash, run `Setup.exe` to reinstall.
  - Go to Settings, choose your downloaded backup `.json` file under **Restore Database**, and click **Restore Now** to recover all records.

---

## ⏳ Trial Period & Activation

1. **60-Day Trial**: When the application runs for the first time, a 60-day trial starts.
2. **Trial Expiration**: Once 60 days elapse, the application displays a fullscreen lock window.
3. **Activation steps**:
   - Log in using **Superadmin** credentials (`superadmin` / `1015P@ssw0rd`).
   - Navigate to the **License Generator** tab.
   - Enter the exact Store Name of the store (e.g. `Apex Ledger`).
   - Click **Generate Product License Key** and copy the resulting code (`XXXX-XXXX-XXXX-XXXX`).
   - Log out, log back in as the Store Manager, paste the key in the activation screen, and click **Unlock Application**.

---

## 🛠️ Rebuilding/Compiling Setup.exe (For Developers)

If you modify the source code and want to package a new version of the installer:

1. Install all dependencies:
   ```bash
   npm run install-all
   ```
2. Build and compile the single-file installer:
   ```bash
   npm run build-exe
   ```
3. A fresh **`Setup.exe`** will be generated in the root directory, packing the latest frontend builds and backend scripts.
