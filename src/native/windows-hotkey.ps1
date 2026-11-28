param(
  [Parameter(Mandatory = $true)][string]$StopFile,
  [Parameter(Mandatory = $true)][string]$Hotkey,
  [int]$KillPid = 0,
  [ValidateSet('auto', 'register', 'hook')][string]$Mode = 'auto'
)

# The global stop key. Registration is the cheap path, but a combination can
# already be owned by another application (video tools, screenshot utilities),
# and RegisterHotKey then fails without telling the human anything. In that case
# a WH_KEYBOARD_LL hook still sees the keystroke, because low-level hooks are
# delivered before any application-level hotkey handling. One process, two
# mechanisms, both writing the same stop file.

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.IO;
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

    public delegate IntPtr KeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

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

    [DllImport("user32.dll")]
    public static extern bool PostThreadMessage(uint idThread, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    public static extern uint GetCurrentThreadId();

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SetWindowsHookEx(int idHook, KeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll")]
    public static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    public static extern IntPtr GetModuleHandle(string lpModuleName);

    static KeyboardProc _proc;
    static IntPtr _hook = IntPtr.Zero;
    public static uint Vk = 0;
    public static uint Mods = 0;
    public static string StopFile = "";
    public static string Reason = "";
    public static int KillPid = 0;
    public static volatile bool Fired = false;
    const uint WM_APP_STOP = 0x8001;

    static string Quote(string value)
    {
        return "\"" + (value ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
    }

    // The hook callback cannot run PowerShell, so it does the two jobs itself:
    // write the stop file (the only channel the lease reads) and kill the UIA
    // worker when the parent still knows its pid. Then it wakes the message
    // loop so the script can exit.
    public static void Fire()
    {
        if (Fired) return;
        Fired = true;
        try
        {
            long ms = (long)(DateTimeOffset.UtcNow - new DateTimeOffset(1970, 1, 1, 0, 0, 0, TimeSpan.Zero)).TotalMilliseconds;
            string dir = Path.GetDirectoryName(StopFile);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            File.WriteAllText(StopFile, "{\"at\":" + ms + ",\"reason\":" + Quote(Reason) + "}");
        }
        catch { }
        if (KillPid > 0)
        {
            try { Process.GetProcessById(KillPid).Kill(); } catch { }
        }
        try { PostThreadMessage(GetCurrentThreadId(), WM_APP_STOP, IntPtr.Zero, IntPtr.Zero); } catch { }
    }

    static bool Down(int vk)
    {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    static bool ModifiersMatch()
    {
        bool ctrl = (Mods & 0x0002) != 0;
        bool alt = (Mods & 0x0001) != 0;
        bool shift = (Mods & 0x0004) != 0;
        bool win = (Mods & 0x0008) != 0;
        if (Down(0x11) != ctrl) return false;
        if (Down(0x12) != alt) return false;
        if (Down(0x10) != shift) return false;
        if ((Down(0x5B) || Down(0x5C)) != win) return false;
        return true;
    }

    static IntPtr OnKey(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && !Fired)
        {
            int message = wParam.ToInt32();
            // WM_KEYDOWN / WM_SYSKEYDOWN; the first field of KBDLLHOOKSTRUCT is vkCode.
            if (message == 0x0100 || message == 0x0104)
            {
                int vk = Marshal.ReadInt32(lParam);
                if ((uint)vk == Vk && ModifiersMatch()) Fire();
            }
        }
        return CallNextHookEx(_hook, nCode, wParam, lParam);
    }

    public static bool InstallHook()
    {
        if (_hook != IntPtr.Zero) return true;
        _proc = new KeyboardProc(OnKey);
        _hook = SetWindowsHookEx(13, _proc, GetModuleHandle(null), 0);
        return _hook != IntPtr.Zero;
    }

    public static void RemoveHook()
    {
        if (_hook != IntPtr.Zero)
        {
            try { UnhookWindowsHookEx(_hook); } catch { }
            _hook = IntPtr.Zero;
        }
    }
}
'@

function Write-Line([hashtable]$payload) {
  [Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
}

$mods = 0
$parts = @([string]$Hotkey -split '\+' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($parts.Count -eq 0) {
  Write-Line @{ type = 'error'; error = 'empty hotkey' }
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
      Write-Line @{ type = 'error'; error = 'unsupported modifier' }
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
  Write-Line @{ type = 'error'; error = 'unsupported key' }
  exit 3
}

[WcuHotkey]::StopFile = $StopFile
[WcuHotkey]::Reason = "hotkey $Hotkey"
[WcuHotkey]::KillPid = $KillPid
[WcuHotkey]::Vk = $vk
[WcuHotkey]::Mods = [uint32]$mods

$registered = $false
if ($Mode -ne 'hook') {
  $registered = [WcuHotkey]::RegisterHotKey([IntPtr]::Zero, 1, [uint32]($mods -bor 0x4000), $vk)
  if (-not $registered -and $Mode -eq 'register') {
    Write-Line @{ type = 'error'; error = 'RegisterHotKey failed; the hotkey may already be taken' }
    exit 4
  }
}
$used = 'register'
if (-not $registered) {
  if (-not [WcuHotkey]::InstallHook()) {
    Write-Line @{ type = 'error'; error = 'hotkey unavailable: RegisterHotKey and the keyboard hook both failed' }
    exit 5
  }
  $used = 'hook'
}
Write-Line @{ type = 'ready'; hotkey = $Hotkey; mode = $used; pid = $PID }

try {
  while ($true) {
    $msg = New-Object WcuHotkey+MSG
    $result = [WcuHotkey]::GetMessage([ref]$msg, [IntPtr]::Zero, 0, 0)
    if ($result -le 0) { break }
    if ($msg.message -eq 0x0312) {
      [WcuHotkey]::Fire()
      break
    }
    if ($msg.message -eq 0x8001) {
      break
    }
    [WcuHotkey]::TranslateMessage([ref]$msg) | Out-Null
    [WcuHotkey]::DispatchMessage([ref]$msg) | Out-Null
  }
} finally {
  if ($registered) { [WcuHotkey]::UnregisterHotKey([IntPtr]::Zero, 1) | Out-Null }
  [WcuHotkey]::RemoveHook()
}
