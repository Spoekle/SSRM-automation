# Runs inside the Windows VM over SSH (copied there by scripts/test-build.sh).
# Silently installs ssrm-setup.exe for the current user and starts the app on the
# logged-in desktop, so it can be seen and clicked in the UTM window.
$ErrorActionPreference = 'Stop'

$setup = Join-Path $HOME 'ssrm-setup.exe'
$installDir = Join-Path $env:LOCALAPPDATA 'SSRM Automation'

function Get-AppProcess {
  Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path -like "$installDir\*" -and $_.Path -notlike '*uninstall*' }
}

# Close the running copy; the installer cannot replace a file that is in use.
Get-AppProcess | Stop-Process -Force
# Its WebView2 helpers outlive it and keep the app's browser data locked, which leaves the next
# launch without a window, so stop the ones that belong to this app too.
Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*com.spoekle.ssrm-automation*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500

Write-Host 'Installing...'
Start-Process -FilePath $setup -ArgumentList '/S' -Wait

$exe = Get-ChildItem $installDir -Filter *.exe |
  Where-Object { $_.Name -notlike 'uninstall*' } | Select-Object -First 1
if (-not $exe) { throw "No app executable found in $installDir" }
Write-Host ("Installed {0} ({1})" -f $exe.FullName, $exe.VersionInfo.ProductVersion)

# A process started from SSH runs in session 0 and has no visible window; a scheduled
# task with an interactive principal starts it on the logged-in user's desktop instead.
$task = 'SSRM-Test-Launch'
$action = New-ScheduledTaskAction -Execute $exe.FullName -WorkingDirectory $installDir
$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name  # USERDOMAIN is unreliable over SSH
$principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive
Register-ScheduledTask -TaskName $task -Action $action -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName $task

# The x64 build starts slowly under emulation on an ARM VM: give it up to 30 seconds
$proc = $null
for ($i = 0; $i -lt 30 -and -not $proc; $i++) {
  Start-Sleep -Seconds 1
  $proc = Get-AppProcess | Where-Object { $_.SessionId -ne 0 } | Select-Object -First 1
}
if ($proc) {
  Write-Host ("Running on the desktop (pid {0}, session {1})" -f $proc.Id, $proc.SessionId)
} else {
  Write-Warning 'The app did not start on the desktop. Is a user logged in to the VM (not at the lock screen)?'
  exit 1
}
