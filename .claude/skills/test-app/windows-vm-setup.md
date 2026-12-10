# One-time Windows VM setup

These steps are for the user; Claude can't do the Windows install or sign in for them.

## 1. Install UTM and get Windows

```bash
brew install --cask utm
```

Download the Windows 11 **ARM64** ISO from Microsoft:
https://www.microsoft.com/software-download/windows11arm64

## 2. Create the VM

In UTM: **Create a New Virtual Machine → Virtualize → Windows**.
- Pick the ISO, and leave **Install drivers and SPICE tools** ticked. This includes the guest
  agent the build script uses to find the VM's IP.
- 8 GB RAM, 4 CPU cores, 64 GB disk.
- Network: **Shared Network** (the default).
- Name it, for example `Windows 11`.

Install Windows. A local account is simplest. Windows doesn't need to be activated for testing.

## 3. Prepare Windows (in the VM, PowerShell **as Administrator**)

Turn on the SSH server:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Set-Service sshd -StartupType Automatic
Start-Service sshd
```

Let the Mac log in with its key. On the Mac, copy the key with `pbcopy < ~/.ssh/id_ed25519.pub`,
then paste it between the quotes below:

```powershell
$key = 'PASTE-THE-KEY-HERE'
Add-Content C:\ProgramData\ssh\administrators_authorized_keys $key
icacls C:\ProgramData\ssh\administrators_authorized_keys /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
```

(This file is for admin accounts, which a default local account is. For a standard user,
put the key in `C:\Users\<you>\.ssh\authorized_keys` instead.)

If your key has a passphrase, the script can't use it. Make a key just for the VM
(`ssh-keygen -t ed25519 -N '' -f ~/.ssh/ssrm_vm_ed25519`), install that one instead, and set
`SSRM_SSH_KEY` in `scripts/test-env.local`.

Windows marks UTM's shared network as Public, and the SSH firewall rule only covers Private.
Open it to the Mac only:

```powershell
Set-NetFirewallRule -Name OpenSSH-Server-In-TCP -Profile Any -RemoteAddress 192.168.64.1
```

Stop the VM from sleeping or locking, so the app stays visible:

```powershell
powercfg /change monitor-timeout-ac 0
powercfg /change standby-timeout-ac 0
```

Then go to Settings → Accounts → Sign-in options and set "require sign-in after away" to **Never**.

## 4. Point the script at the VM (on the Mac)

```bash
cp scripts/test-env.local.example scripts/test-env.local
```

Set `SSRM_UTM_VM` to the VM's name in UTM and `SSRM_WIN_USER` to your Windows user name.
The first run asks to let the terminal control UTM (it uses `utmctl`); allow it.

Check the connection with `ssh <user>@<vm-ip> whoami`. The VM's IP is shown by `ipconfig` in
the VM, usually `192.168.64.x`.

## Running commands without typing

Once the guest tools are installed, the Mac can run commands in the VM as SYSTEM, with no
typing in the VM window (keystrokes don't reach the VM while UTM is in the background):

```bash
/Applications/UTM.app/Contents/MacOS/utmctl exec Windows11 --cmd powershell.exe -NoProfile -Command "..."
```

This is how the VM was set up the first time.

## Day to day

Leave the VM signed in. **Suspend** it in UTM instead of shutting it down, so the desktop
session survives and the script can launch the app without anyone signing in.
