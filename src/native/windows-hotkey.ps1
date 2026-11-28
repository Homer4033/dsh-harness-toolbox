param(
  [Parameter(Mandatory = $true)][string]$StopFile,
  [Parameter(Mandatory = $true)][string]$Hotkey,
  [int]$KillPid = 0
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class WcuHotkey
{
    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    public struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
    }

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll")]
    public static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    public static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    public static extern IntPtr DispatchMessage(ref MSG lpMsg);
}
'@

$mods = 0
$parts = @([string]$Hotkey -split '\+' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($parts.Count -eq 0) {
  [Console]::Out.WriteLine('{"type":"error","error":"empty hotkey"}')
  exit 3
}
$keyName = $parts[$parts.Count - 1]
for ($i = 0; $i -lt $parts.Count - 1; $i++) {
  switch ($parts[$i].ToLower()) {
    'alt' { $mods = $mods -bor 0x0001 }
    'ctrl' { $mods = $mods -bor 0x0002 }
    'control' { $mods = $mods -bor 0x0002 }
    'shift' { $mods = $mods -bor 0x0004 }
    'win' { $mods = $mods -bor 0x0008 }
    'meta' { $mods = $mods -bor 0x0008 }
    default {
      [Console]::Out.WriteLine('{"type":"error","error":"unsupported modifier"}')
      exit 3
    }
  }
}
$map = @{
  'esc' = 0x1B; 'escape' = 0x1B; 'tab' = 0x09; 'enter' = 0x0D; 'return' = 0x0D
  'space' = 0x20; 'backspace' = 0x08; 'delete' = 0x2E; 'insert' = 0x2D
  'home' = 0x24; 'end' = 0x23; 'pageup' = 0x21; 'pagedown' = 0x22
  'up' = 0x26; 'down' = 0x28; 'left' = 0x25; 'right' = 0x27
  'arrowup' = 0x26; 'arrowdown' = 0x28; 'arrowleft' = 0x25; 'arrowright' = 0x27
}
$lower = $keyName.ToLower()
if ($map.ContainsKey($lower)) {
  $vk = [uint32]$map[$lower]
} elseif ($keyName -match '^[A-Za-z]$') {
  $vk = [uint32][char]$keyName.ToUpper()
} elseif ($keyName -match '^[0-9]$') {
  $vk = [uint32][char]$keyName
} elseif ($keyName -match '^F([1-9]|1[0-9]|2[0-4])$') {
  $vk = [uint32](111 + [int]$keyName.Substring(1))
} else {
  [Console]::Out.WriteLine('{"type":"error","error":"unsupported key"}')
  exit 3
}

$registered = [WcuHotkey]::RegisterHotKey([IntPtr]::Zero, 1, [uint32]($mods -bor 0x4000), $vk)
if (-not $registered) {
  [Console]::Out.WriteLine('{"type":"error","error":"RegisterHotKey failed; the hotkey may already be taken"}')
  exit 4
}
[Console]::Out.WriteLine((@{ type = 'ready'; hotkey = $Hotkey; pid = $PID } | ConvertTo-Json -Compress))
[Console]::Out.Flush()

try {
  while ($true) {
    $msg = New-Object WcuHotkey+MSG
    $result = [WcuHotkey]::GetMessage([ref]$msg, [IntPtr]::Zero, 0, 0)
    if ($result -le 0) { break }
    if ($msg.message -eq 0x0312) {
      try {
        $payload = @{ at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); reason = "hotkey $Hotkey" } | ConvertTo-Json -Compress
        [IO.File]::WriteAllText($StopFile, $payload)
      } catch { }
      if ($KillPid -gt 0) {
        try { Stop-Process -Id $KillPid -Force -ErrorAction SilentlyContinue } catch { }
      }
      break
    }
    [WcuHotkey]::TranslateMessage([ref]$msg) | Out-Null
    [WcuHotkey]::DispatchMessage([ref]$msg) | Out-Null
  }
} finally {
  [WcuHotkey]::UnregisterHotKey([IntPtr]::Zero, 1) | Out-Null
}
