Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$proc = Get-Process -Name electron -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) { Write-Host 'NO_ELECTRON'; return }

$hwnd = $proc.MainWindowHandle

Add-Type @"
using System; using System.Drawing; using System.Runtime.InteropServices;
public class WinPhoto {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdcBlt, int nFlags);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
"@

$r = New-Object WinPhoto+RECT
[WinPhoto]::GetWindowRect($hwnd, [ref]$r)
Write-Host "window: $($r.Left),$($r.Top) $($r.Right - $r.Left)x$($r.Bottom - $r.Top)"

[WinPhoto]::SetForegroundWindow($hwnd)
Start-Sleep -Seconds 1

$w = $r.Right - $r.Left
$h = $r.Bottom - $r.Top
$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size)
$bmp.Save('F:/screens/pet.png', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Host 'screenshot saved'
