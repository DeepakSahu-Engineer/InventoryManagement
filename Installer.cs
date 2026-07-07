using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using System.Windows.Forms;

namespace ShopPulseInstaller
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            if (args.Length > 0 && (args[0] == "/silent" || args[0] == "/S" || args[0] == "/q"))
            {
                try
                {
                    SilentInstaller.Install();
                    Environment.Exit(0);
                }
                catch (Exception)
                {
                    Environment.Exit(1);
                }
            }
            else if (args.Length > 0 && (args[0].Equals("/uninstall", StringComparison.OrdinalIgnoreCase) || args[0].Equals("/U", StringComparison.OrdinalIgnoreCase)))
            {
                try
                {
                    SilentInstaller.Uninstall();
                    Environment.Exit(0);
                }
                catch (Exception)
                {
                    Environment.Exit(1);
                }
            }
            else
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new InstallerForm());
            }
        }
    }

    public static class SilentInstaller
    {
        public static void Install()
        {
            string installPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), 
                "Programs\\ShopPulse"
            );

            if (!Directory.Exists(installPath))
            {
                Directory.CreateDirectory(installPath);
            }

            Assembly assembly = Assembly.GetExecutingAssembly();
            string[] resourceNames = assembly.GetManifestResourceNames();

            string launcherResourceName = null;
            string backendResourceName = null;

            foreach (string name in resourceNames)
            {
                if (string.Equals(name, "ShopPulse.exe", StringComparison.OrdinalIgnoreCase)) launcherResourceName = name;
                if (string.Equals(name, "inventory.exe", StringComparison.OrdinalIgnoreCase)) backendResourceName = name;
            }

            if (string.IsNullOrEmpty(launcherResourceName) || string.IsNullOrEmpty(backendResourceName))
            {
                throw new Exception("Required assets not found.");
            }

            string destLauncher = Path.Combine(installPath, "ShopPulse.exe");
            ExtractFile(assembly, launcherResourceName, destLauncher);

            string destBackend = Path.Combine(installPath, "inventory.exe");
            ExtractFile(assembly, backendResourceName, destBackend);

            string desktopPath = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            string desktopShortcut = Path.Combine(desktopPath, "ShopPulse.lnk");
            CreateShortcut(destLauncher, desktopShortcut, "Launch ShopPulse Inventory & Ledger System");

            string startMenuPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu), 
                "Programs"
            );
            string startMenuShortcut = Path.Combine(startMenuPath, "ShopPulse.lnk");
            CreateShortcut(destLauncher, startMenuShortcut, "Launch ShopPulse Inventory & Ledger System");

            // Copy uninstall.exe (Setup itself) to install folder
            try
            {
                string currentExe = Assembly.GetExecutingAssembly().Location;
                string destUninstall = Path.Combine(installPath, "uninstall.exe");
                if (File.Exists(destUninstall)) File.Delete(destUninstall);
                File.Copy(currentExe, destUninstall, true);
            }
            catch {}

            // Write uninstall registry keys
            try
            {
                using (var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\ShopPulse"))
                {
                    if (key != null)
                    {
                        key.SetValue("DisplayName", "ShopPulse");
                        key.SetValue("UninstallString", "\"" + Path.Combine(installPath, "uninstall.exe") + "\" /uninstall");
                        key.SetValue("DisplayIcon", Path.Combine(installPath, "ShopPulse.exe"));
                        key.SetValue("Publisher", "ShopPulse");
                        key.SetValue("DisplayVersion", "1.0.0");
                        key.SetValue("InstallLocation", installPath);
                        key.SetValue("NoModify", 1, Microsoft.Win32.RegistryValueKind.DWord);
                        key.SetValue("NoRepair", 1, Microsoft.Win32.RegistryValueKind.DWord);
                    }
                }
            }
            catch {}
        }

        public static void Uninstall()
        {
            string installPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), 
                "Programs\\ShopPulse"
            );

            // 1. Delete shortcuts
            string desktopPath = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            string desktopShortcut = Path.Combine(desktopPath, "ShopPulse.lnk");
            try { if (File.Exists(desktopShortcut)) File.Delete(desktopShortcut); } catch {}

            string startMenuPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu), 
                "Programs"
            );
            string startMenuShortcut = Path.Combine(startMenuPath, "ShopPulse.lnk");
            try { if (File.Exists(startMenuShortcut)) File.Delete(startMenuShortcut); } catch {}

            // 2. Kill running processes
            foreach (var process in Process.GetProcessesByName("ShopPulse"))
            {
                try { process.Kill(); } catch {}
            }
            foreach (var process in Process.GetProcessesByName("inventory"))
            {
                try { process.Kill(); } catch {}
            }

            // Sleep to release file handles
            Thread.Sleep(1000);

            // 3. Remove Registry Key
            try
            {
                using (var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall", true))
                {
                    if (key != null)
                    {
                        key.DeleteSubKeyTree("ShopPulse", false);
                    }
                }
            }
            catch {}

            // 4. Delete the folder asynchronously via a background process to avoid self-locking
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo
                {
                    FileName = "powershell",
                    Arguments = "-NoProfile -Command \"Start-Sleep -Seconds 2; Remove-Item -Recurse -Force '" + installPath + "'\"",
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden,
                    UseShellExecute = false
                };
                Process.Start(psi);
            }
            catch {}
        }

        private static void ExtractFile(Assembly assembly, string resourceName, string destPath)
        {
            if (File.Exists(destPath))
            {
                try { File.Delete(destPath); } catch {}
            }
            using (Stream resourceStream = assembly.GetManifestResourceStream(resourceName))
            {
                if (resourceStream == null) throw new Exception("Resource not found.");
                using (FileStream fileStream = new FileStream(destPath, FileMode.Create, FileAccess.Write))
                {
                    resourceStream.CopyTo(fileStream);
                }
            }
        }

        private static void CreateShortcut(string targetPath, string shortcutPath, string description)
        {
            try
            {
                string powershellCommand = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut('" + shortcutPath.Replace("'", "''") + "'); " +
                                           "$s.TargetPath = '" + targetPath.Replace("'", "''") + "'; " +
                                           "$s.WorkingDirectory = '" + Path.GetDirectoryName(targetPath).Replace("'", "''") + "'; " +
                                           "$s.Description = '" + description.Replace("'", "''") + "'; " +
                                           "$s.Save()";

                ProcessStartInfo psi = new ProcessStartInfo
                {
                    FileName = "powershell",
                    Arguments = "-NoProfile -Command \"" + powershellCommand + "\"",
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden,
                    UseShellExecute = false
                };

                using (Process p = Process.Start(psi))
                {
                    p.WaitForExit();
                }
            }
            catch {}
        }
    }

    public class InstallerForm : Form
    {
        private Panel mainPanel;
        private Label titleLabel;
        private Label statusLabel;
        private Label descLabel;
        private ProgressBar progressBar;
        private Button actionButton;
        private CheckBox launchCheckbox;

        private string installPath;
        private int currentStep = 0; // 0: Welcome, 1: Installing, 2: Success
        private bool isInstalling = false;

        public InstallerForm()
        {
            InitializeComponent();
        }

        private void InitializeComponent()
        {
            // Install Destination Path
            installPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), 
                "Programs\\ShopPulse"
            );

            // Dark Mode Theme Color Palette
            Color bgColor = Color.FromArgb(9, 10, 16);
            Color panelColor = Color.FromArgb(18, 20, 32);
            Color textPrimary = Color.FromArgb(243, 244, 246);
            Color textSecondary = Color.FromArgb(156, 163, 175);
            Color primaryColor = Color.FromArgb(99, 102, 241);
            Color successColor = Color.FromArgb(16, 185, 129);

            // Form properties
            this.Text = "ShopPulse Setup";
            this.Size = new Size(540, 380);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = bgColor;

            // Main Panel container
            mainPanel = new Panel();
            mainPanel.Size = new Size(500, 320);
            mainPanel.Location = new Point(12, 12);
            mainPanel.BackColor = panelColor;
            mainPanel.Paint += (s, e) => {
                // Add a modern subtle border
                ControlPaint.DrawBorder(e.Graphics, mainPanel.ClientRectangle, Color.FromArgb(40, 42, 60), ButtonBorderStyle.Solid);
            };
            this.Controls.Add(mainPanel);

            // App Title Header Label
            titleLabel = new Label();
            titleLabel.Text = "Premium Inventory & Accounting System";
            titleLabel.Font = new Font("Segoe UI", 16, FontStyle.Bold);
            titleLabel.ForeColor = primaryColor;
            titleLabel.Size = new Size(460, 40);
            titleLabel.Location = new Point(20, 24);
            mainPanel.Controls.Add(titleLabel);

            // Subtitle status label
            statusLabel = new Label();
            statusLabel.Text = "Setup Installer Wizard";
            statusLabel.Font = new Font("Segoe UI", 11, FontStyle.Bold);
            statusLabel.ForeColor = textPrimary;
            statusLabel.Size = new Size(460, 24);
            statusLabel.Location = new Point(20, 68);
            mainPanel.Controls.Add(statusLabel);

            // Long description text label
            descLabel = new Label();
            descLabel.Text = "This wizard will install the Premium Inventory & Accounting Management System in your local user directory.\n\n" +
                             "Destination folder:\n" + installPath + "\n\n" +
                             "Click 'Install Now' to begin extraction and configure desktop shortcuts.";
            descLabel.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
            descLabel.ForeColor = textSecondary;
            descLabel.Size = new Size(460, 110);
            descLabel.Location = new Point(20, 105);
            mainPanel.Controls.Add(descLabel);

            // Custom ProgressBar
            progressBar = new ProgressBar();
            progressBar.Size = new Size(460, 18);
            progressBar.Location = new Point(20, 225);
            progressBar.Visible = false;
            mainPanel.Controls.Add(progressBar);

            // Launch Application check box
            launchCheckbox = new CheckBox();
            launchCheckbox.Text = "Launch ShopPulse now";
            launchCheckbox.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
            launchCheckbox.ForeColor = textPrimary;
            launchCheckbox.Size = new Size(300, 24);
            launchCheckbox.Location = new Point(20, 220);
            launchCheckbox.Checked = true;
            launchCheckbox.Visible = false;
            mainPanel.Controls.Add(launchCheckbox);

            // Action Button
            actionButton = new Button();
            actionButton.Text = "Install Now";
            actionButton.Font = new Font("Segoe UI", 10, FontStyle.Bold);
            actionButton.ForeColor = Color.White;
            actionButton.BackColor = primaryColor;
            actionButton.FlatStyle = FlatStyle.Flat;
            actionButton.FlatAppearance.BorderSize = 0;
            actionButton.Size = new Size(130, 36);
            actionButton.Location = new Point(350, 260);
            actionButton.Cursor = Cursors.Hand;
            actionButton.Click += new EventHandler(ActionButton_Click);
            mainPanel.Controls.Add(actionButton);
        }

        private void ActionButton_Click(object sender, EventArgs e)
        {
            if (currentStep == 0)
            {
                // Transition to Installation Step
                currentStep = 1;
                isInstalling = true;
                actionButton.Enabled = false;
                actionButton.Text = "Installing...";
                statusLabel.Text = "Extracting Files...";
                descLabel.Text = "Please wait while Setup extracts files and registers system shortcuts.\nThis should take only a few seconds...";
                progressBar.Visible = true;
                progressBar.Value = 0;

                // Run installation in background thread
                Thread installThread = new Thread(RunInstallation);
                installThread.Start();
            }
            else if (currentStep == 2)
            {
                // Finish Step
                if (launchCheckbox.Checked)
                {
                    string launcherPath = Path.Combine(installPath, "ShopPulse.exe");
                    if (File.Exists(launcherPath))
                    {
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = launcherPath,
                            WorkingDirectory = installPath,
                            UseShellExecute = true
                        });
                    }
                }
                Application.Exit();
            }
        }

        private void RunInstallation()
        {
            try
            {
                UpdateProgress(10);
                Thread.Sleep(500);

                // 1. Create target program folder
                if (!Directory.Exists(installPath))
                {
                    Directory.CreateDirectory(installPath);
                }
                UpdateProgress(30);

                // 2. Extract Embedded Executables
                Assembly assembly = Assembly.GetExecutingAssembly();
                string[] resourceNames = assembly.GetManifestResourceNames();

                string launcherResourceName = null;
                string backendResourceName = null;

                foreach (string name in resourceNames)
                {
                    if (string.Equals(name, "ShopPulse.exe", StringComparison.OrdinalIgnoreCase)) launcherResourceName = name;
                    if (string.Equals(name, "inventory.exe", StringComparison.OrdinalIgnoreCase)) backendResourceName = name;
                }

                if (string.IsNullOrEmpty(launcherResourceName) || string.IsNullOrEmpty(backendResourceName))
                {
                    throw new Exception("Required installer resource assets were not found in the manifest package.");
                }

                // Extract launcher (ShopPulse.exe)
                string destLauncher = Path.Combine(installPath, "ShopPulse.exe");
                ExtractResource(assembly, launcherResourceName, destLauncher);
                UpdateProgress(55);
                Thread.Sleep(300);

                // Extract backend server (inventory.exe)
                string destBackend = Path.Combine(installPath, "inventory.exe");
                ExtractResource(assembly, backendResourceName, destBackend);
                UpdateProgress(80);
                Thread.Sleep(400);

                // 3. Create Shortcuts via PowerShell call
                string desktopPath = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                string desktopShortcut = Path.Combine(desktopPath, "ShopPulse.lnk");
                CreateShortcut(destLauncher, desktopShortcut, "Launch ShopPulse Inventory & Ledger System");

                string startMenuPath = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.StartMenu), 
                    "Programs"
                );
                string startMenuShortcut = Path.Combine(startMenuPath, "ShopPulse.lnk");
                CreateShortcut(destLauncher, startMenuShortcut, "Launch ShopPulse Inventory & Ledger System");

                // 4. Setup uninstaller (copy Setup itself as uninstall.exe)
                try
                {
                    string currentExe = Assembly.GetExecutingAssembly().Location;
                    string destUninstall = Path.Combine(installPath, "uninstall.exe");
                    if (File.Exists(destUninstall)) File.Delete(destUninstall);
                    File.Copy(currentExe, destUninstall, true);
                }
                catch {}

                // 5. Register Add/Remove Programs uninstall registry keys
                try
                {
                    using (var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\ShopPulse"))
                    {
                        if (key != null)
                        {
                            key.SetValue("DisplayName", "ShopPulse");
                            key.SetValue("UninstallString", "\"" + Path.Combine(installPath, "uninstall.exe") + "\" /uninstall");
                            key.SetValue("DisplayIcon", Path.Combine(installPath, "ShopPulse.exe"));
                            key.SetValue("Publisher", "ShopPulse");
                            key.SetValue("DisplayVersion", "1.0.0");
                            key.SetValue("InstallLocation", installPath);
                            key.SetValue("NoModify", 1, Microsoft.Win32.RegistryValueKind.DWord);
                            key.SetValue("NoRepair", 1, Microsoft.Win32.RegistryValueKind.DWord);
                        }
                    }
                }
                catch {}

                UpdateProgress(100);
                Thread.Sleep(500);

                // Transition to success screen
                this.Invoke(new Action(() => {
                    currentStep = 2;
                    progressBar.Visible = false;
                    launchCheckbox.Visible = true;
                    actionButton.Enabled = true;
                    actionButton.Text = "Finish";
                    actionButton.BackColor = Color.FromArgb(16, 185, 129); // Success Color
                    statusLabel.Text = "Installation Completed!";
                    descLabel.Text = "ShopPulse was successfully installed on your computer.\n\n" +
                                     "Desktop and Start Menu shortcuts are configured. Click 'Finish' to exit Setup.";
                }));
            }
            catch (Exception ex)
            {
                this.Invoke(new Action(() => {
                    progressBar.Visible = false;
                    actionButton.Enabled = true;
                    actionButton.Text = "Close";
                    actionButton.BackColor = Color.FromArgb(239, 68, 68); // Danger Color
                    statusLabel.Text = "Installation Failed";
                    descLabel.Text = "An error occurred during setup installation:\n\n" + ex.Message;
                    currentStep = 2; // Allow closing
                }));
            }
        }

        private void UpdateProgress(int value)
        {
            if (this.InvokeRequired)
            {
                this.Invoke(new Action<int>(UpdateProgress), value);
                return;
            }
            progressBar.Value = value;
        }

        private void ExtractResource(Assembly assembly, string resourceName, string destPath)
        {
            // Do not overwrite running files if they are locked; let the exception handle it, but wait:
            // if we are updating, we can try to delete first.
            try
            {
                if (File.Exists(destPath))
                {
                    File.Delete(destPath);
                }
            }
            catch (Exception)
            {
                // If locked, we can try renaming or raise error
            }

            using (Stream resourceStream = assembly.GetManifestResourceStream(resourceName))
            {
                if (resourceStream == null) throw new Exception("Asset resource not found: " + resourceName);
                using (FileStream fileStream = new FileStream(destPath, FileMode.Create, FileAccess.Write))
                {
                    resourceStream.CopyTo(fileStream);
                }
            }
        }

        private void CreateShortcut(string targetPath, string shortcutPath, string description)
        {
            try
            {
                string directory = Path.GetDirectoryName(shortcutPath);
                if (!Directory.Exists(directory))
                {
                    Directory.CreateDirectory(directory);
                }

                // PowerShell cmdlet to generate shortcut link
                string powershellCommand = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut('" + shortcutPath.Replace("'", "''") + "'); " +
                                           "$s.TargetPath = '" + targetPath.Replace("'", "''") + "'; " +
                                           "$s.WorkingDirectory = '" + Path.GetDirectoryName(targetPath).Replace("'", "''") + "'; " +
                                           "$s.Description = '" + description.Replace("'", "''") + "'; " +
                                           "$s.Save()";

                ProcessStartInfo psi = new ProcessStartInfo
                {
                    FileName = "powershell",
                    Arguments = "-NoProfile -Command \"" + powershellCommand + "\"",
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden,
                    UseShellExecute = false
                };

                using (Process p = Process.Start(psi))
                {
                    p.WaitForExit();
                }
            }
            catch (Exception)
            {
                // Fallback silently if shortcut creation fails
            }
        }
    }
}
