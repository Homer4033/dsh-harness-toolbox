param(
  [Parameter(Mandatory = $true)][string]$StopFile,
  [Parameter(Mandatory = $true)][string]$ShotsDir,
  [int]$DenyPid = 0,
  [string]$DenyApps = '',
  [string]$DenyExe = ''
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms

Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class WcuNative
{
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    public struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }

    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    public struct HARDWAREINPUT { public uint uMsg; public ushort wParamL; public ushort wParamH; }

    [StructLayout(LayoutKind.Explicit)]
    public struct INPUTUNION
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT { public uint type; public INPUTUNION u; }

    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
    [DllImport("kernel32.dll")] public static extern uint GetTickCount();
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdcBlt, uint nFlags);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);

    public const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    public const uint KEYEVENTF_KEYUP = 0x0002;
    public const uint KEYEVENTF_UNICODE = 0x0004;

    public static string Title(IntPtr hWnd)
    {
        StringBuilder sb = new StringBuilder(1024);
        GetWindowText(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public static string ClassName(IntPtr hWnd)
    {
        StringBuilder sb = new StringBuilder(512);
        GetClassName(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public static uint IdleMs()
    {
        LASTINPUTINFO info = new LASTINPUTINFO();
        info.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
        if (!GetLastInputInfo(ref info)) return 0;
        return GetTickCount() - info.dwTime;
    }

    public static bool Foreground(IntPtr hWnd)
    {
        if (hWnd == IntPtr.Zero) return false;
        if (IsIconic(hWnd)) ShowWindow(hWnd, 9);
        IntPtr fg = GetForegroundWindow();
        uint fgPid;
        uint targetPid;
        uint fgThread = GetWindowThreadProcessId(fg, out fgPid);
        uint targetThread = GetWindowThreadProcessId(hWnd, out targetPid);
        bool attached = false;
        if (fgThread != 0 && targetThread != 0 && fgThread != targetThread)
        {
            attached = AttachThreadInput(fgThread, targetThread, true);
        }
        bool ok = SetForegroundWindow(hWnd);
        if (attached) AttachThreadInput(fgThread, targetThread, false);
        return ok;
    }

    public static void SendUnicode(string text)
    {
        if (text == null) return;
        foreach (char c in text)
        {
            INPUT down = new INPUT();
            down.type = 1;
            down.u.ki.wVk = 0;
            down.u.ki.wScan = (ushort)c;
            down.u.ki.dwFlags = KEYEVENTF_UNICODE;
            INPUT up = down;
            up.u.ki.dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP;
            INPUT[] inputs = new INPUT[] { down, up };
            uint sent = SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
            if (sent != (uint)inputs.Length)
            {
                int error = Marshal.GetLastWin32Error();
                throw new System.InvalidOperationException("SendInput failed (Win32 " + error + "); the target may be elevated or the desktop is locked");
            }
        }
    }

    public static void SendKey(ushort vk, bool extended)
    {
        INPUT down = new INPUT();
        down.type = 1;
        down.u.ki.wVk = vk;
        down.u.ki.dwFlags = extended ? KEYEVENTF_EXTENDEDKEY : 0;
        INPUT up = down;
        up.u.ki.dwFlags = (extended ? KEYEVENTF_EXTENDEDKEY : 0) | KEYEVENTF_KEYUP;
        INPUT[] inputs = new INPUT[] { down, up };
        uint sent = SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
        if (sent != (uint)inputs.Length)
        {
            int error = Marshal.GetLastWin32Error();
            throw new System.InvalidOperationException("SendInput failed (Win32 " + error + "); the target may be elevated or the desktop is locked");
        }
    }

    static INPUT KeyInput(ushort vk, bool up)
    {
        INPUT input = new INPUT();
        input.type = 1;
        input.u.ki.wVk = vk;
        input.u.ki.dwFlags = up ? KEYEVENTF_KEYUP : 0;
        return input;
    }

    /**
     * One chord: hold every modifier, tap the key, release the modifiers. This
     * must be a single SendInput batch — pressing a modifier with SendKey would
     * release it immediately, so Ctrl+Z arrived at the app as a plain "z".
     */
    public static void SendChord(ushort vk, bool extended, ushort[] modifiers)
    {
        INPUT[] seq = new INPUT[modifiers.Length * 2 + 2];
        int i = 0;
        foreach (ushort mod in modifiers) seq[i++] = KeyInput(mod, false);
        INPUT down = KeyInput(vk, false);
        INPUT up = KeyInput(vk, true);
        if (extended)
        {
            down.u.ki.dwFlags |= KEYEVENTF_EXTENDEDKEY;
            up.u.ki.dwFlags |= KEYEVENTF_EXTENDEDKEY;
        }
        seq[i++] = down;
        seq[i++] = up;
        for (int m = modifiers.Length - 1; m >= 0; m--) seq[i++] = KeyInput(modifiers[m], true);
        uint sent = SendInput((uint)seq.Length, seq, Marshal.SizeOf(typeof(INPUT)));
        if (sent != (uint)seq.Length)
        {
            int error = Marshal.GetLastWin32Error();
            throw new System.InvalidOperationException("SendInput failed (Win32 " + error + "); the target may be elevated or the desktop is locked");
        }
    }

    /** Ctrl+A in the focused field, the way a human replaces existing text. */
    public static void SendSelectAll()
    {
        INPUT[] inputs = new INPUT[] { KeyInput(0x11, false), KeyInput(0x41, false), KeyInput(0x41, true), KeyInput(0x11, true) };
        uint sent = SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
        if (sent != (uint)inputs.Length)
        {
            int error = Marshal.GetLastWin32Error();
            throw new System.InvalidOperationException("SendInput failed (Win32 " + error + "); the target may be elevated or the desktop is locked");
        }
    }

    public static void Click(int x, int y, string button, int count)
    {
        SetCursorPos(x, y);
        uint down = 0x0002;
        uint up = 0x0004;
        if (button == "right") { down = 0x0008; up = 0x0010; }
        if (button == "middle") { down = 0x0020; up = 0x0040; }
        for (int i = 0; i < count; i++)
        {
            mouse_event(down, 0, 0, 0, UIntPtr.Zero);
            mouse_event(up, 0, 0, 0, UIntPtr.Zero);
        }
    }

    public static void Scroll(int x, int y, int delta)
    {
        SetCursorPos(x, y);
        mouse_event(0x0800, 0, 0, unchecked((uint)delta), UIntPtr.Zero);
    }

    public static void Move(int x, int y)
    {
        SetCursorPos(x, y);
    }

    public static void Drag(int x1, int y1, int x2, int y2, int steps, string button)
    {
        uint down = 0x0002;
        uint up = 0x0004;
        if (button == "right") { down = 0x0008; up = 0x0010; }
        if (button == "middle") { down = 0x0020; up = 0x0040; }
        SetCursorPos(x1, y1);
        System.Threading.Thread.Sleep(30);
        mouse_event(down, 0, 0, 0, UIntPtr.Zero);
        for (int i = 1; i <= steps; i++)
        {
            int x = x1 + (x2 - x1) * i / steps;
            int y = y1 + (y2 - y1) * i / steps;
            SetCursorPos(x, y);
            System.Threading.Thread.Sleep(15);
        }
        mouse_event(up, 0, 0, 0, UIntPtr.Zero);
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
}
'@

try { [WcuNative]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null } catch { }

New-Item -ItemType Directory -Force -Path $ShotsDir | Out-Null
$script:Elements = @{}
$script:NodeCount = 0
$script:Walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$script:ProcNames = @{}
$script:ProcExes = @{}
$script:DenyAppRegex = if ($DenyApps) { New-Object System.Text.RegularExpressions.Regex($DenyApps, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase) } else { $null }

function Write-Response($Object) {
  $json = $Object | ConvertTo-Json -Compress -Depth 12
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

function Test-Stopped {
  return (Test-Path -LiteralPath $StopFile)
}

function Get-Rect($Handle) {
  $rect = New-Object WcuNative+RECT
  if ([WcuNative]::GetWindowRect($Handle, [ref]$rect)) {
    return @{ left = $rect.Left; top = $rect.Top; width = [Math]::Max(0, $rect.Right - $rect.Left); height = [Math]::Max(0, $rect.Bottom - $rect.Top) }
  }
  return @{ left = 0; top = 0; width = 0; height = 0 }
}

# UIA reports Rect.Empty (infinite bounds) for elements without a box; casting
# those doubles to Int32 throws. A node with an empty rect is treated as having
# no box, which is also what keeps pattern probing off it.
function Get-NodeRect($Rect) {
  foreach ($value in @($Rect.Left, $Rect.Top, $Rect.Width, $Rect.Height)) {
    $number = [double]$value
    if ([double]::IsNaN($number) -or [double]::IsInfinity($number)) {
      return @{ left = 0; top = 0; width = 0; height = 0 }
    }
  }
  return @{ left = [int]$Rect.Left; top = [int]$Rect.Top; width = [int]$Rect.Width; height = [int]$Rect.Height }
}

function Get-WindowInfo($Element) {
  $current = $Element.Current
  $handle = [IntPtr]$current.NativeWindowHandle
  if ($handle -eq [IntPtr]::Zero) { return $null }
  $rect = Get-Rect $handle
  $processName = Get-ProcessName $current.ProcessId
  $deniedReason = Get-OwnDeniedReason $current.ProcessId $processName
  return @{
    hwnd = [int64]$handle
    pid = [int]$current.ProcessId
    processName = [string]$processName
    title = [string]$current.Name
    className = [string]$current.ClassName
    rect = $rect
    minimized = [bool][WcuNative]::IsIconic($handle)
    foreground = ($handle -eq [WcuNative]::GetForegroundWindow())
    denied = ($deniedReason -ne '')
    deniedReason = [string]$deniedReason
  }
}

function Get-Windows {
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $children = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)
  $skipClass = @('Shell_TrayWnd', 'Progman', 'WorkerW', 'CEF-OSC-WIDGET', 'Qt51514QWindowToolSaveBits')
  $windows = @()
  foreach ($element in $children) {
    $info = Get-WindowInfo $element
    if ($null -eq $info) { continue }
    if (-not $info.title) { continue }
    if ($skipClass -contains $info.className) { continue }
    if ($info.rect.width -le 0 -or $info.rect.height -le 0) { continue }
    $windows += $info
  }
  return @($windows)
}

function Get-ProcessName($PidValue) {
  $key = [int]$PidValue
  if ($script:ProcNames.ContainsKey($key)) { return $script:ProcNames[$key] }
  $name = ''
  try {
    $proc = Get-Process -Id $key -ErrorAction Stop
    $name = [string]$proc.ProcessName
  } catch {
    $name = ''
  }
  $script:ProcNames[$key] = $name
  return $name
}

function Get-ProcessExe($PidValue) {
  $key = [int]$PidValue
  if ($script:ProcExes.ContainsKey($key)) { return $script:ProcExes[$key] }
  $exe = ''
  try {
    $proc = Get-Process -Id $key -ErrorAction Stop
    $exe = [string]$proc.Path
  } catch {
    $exe = ''
  }
  $script:ProcExes[$key] = $exe
  return $exe
}

function Test-DeniedExe($PidValue) {
  if (-not $DenyExe) { return $false }
  $exe = Get-ProcessExe $PidValue
  return ($exe -and [string]::Equals($exe, $DenyExe, [System.StringComparison]::OrdinalIgnoreCase))
}

function Get-OwnDeniedReason($PidValue, $ProcessName) {
  if ($DenyPid -gt 0 -and [int]$PidValue -eq $DenyPid) {
    return 'the DSH host window'
  }
  if (Test-DeniedExe $PidValue) {
    return 'the DSH host window'
  }
  if ($null -ne $script:DenyAppRegex -and $ProcessName -and $script:DenyAppRegex.IsMatch([string]$ProcessName)) {
    return "protected application '$ProcessName'"
  }
  return ''
}

function Test-DeniedPid($PidValue) {
  if ($DenyPid -gt 0 -and [int]$PidValue -eq $DenyPid) {
    throw "denied: this is the DSH host window; operate another application"
  }
}

function Test-DeniedTarget($PidValue) {
  Test-DeniedPid $PidValue
  if (Test-DeniedExe $PidValue) {
    throw "denied: this is the DSH host window; operate another application"
  }
  if ($null -eq $script:DenyAppRegex) { return }
  $name = Get-ProcessName $PidValue
  if ($name -and $script:DenyAppRegex.IsMatch($name)) {
    throw "denied: '$name' (pid $PidValue) is a protected application; operate another window"
  }
}

function Get-Patterns($Element, $Probe) {
  $patterns = @()
  if (-not $Probe) { return @($patterns) }
  $checks = @(
    @{ pattern = [System.Windows.Automation.InvokePattern]::Pattern; name = 'invoke' },
    @{ pattern = [System.Windows.Automation.ValuePattern]::Pattern; name = 'value' },
    @{ pattern = [System.Windows.Automation.TogglePattern]::Pattern; name = 'toggle' },
    @{ pattern = [System.Windows.Automation.SelectionItemPattern]::Pattern; name = 'selectionitem' },
    @{ pattern = [System.Windows.Automation.ExpandCollapsePattern]::Pattern; name = 'expandcollapse' },
    @{ pattern = [System.Windows.Automation.ScrollItemPattern]::Pattern; name = 'scrollitem' },
    @{ pattern = [System.Windows.Automation.TextPattern]::Pattern; name = 'text' }
  )
  foreach ($check in $checks) {
    try {
      $found = $null
      if ($Element.TryGetCurrentPattern($check.pattern, [ref]$found)) { $patterns += $check.name }
    } catch { }
  }
  return @($patterns)
}

function Add-SnapshotNode($Element, $Depth, $MaxDepth, $MaxNodes, $Rows) {
  if ($script:NodeCount -ge $MaxNodes) { return }
  if (Test-Stopped) { return }
  $current = $Element.Current
  $script:NodeCount++
  $id = 'e' + $script:NodeCount
  $rect = Get-NodeRect $current.BoundingRectangle
  $isPassword = [bool]$current.IsPassword
  $value = ''
  if (-not $isPassword) {
    try {
      $valuePattern = $null
      if ($Element.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$valuePattern)) {
        $value = [string]$valuePattern.Current.Value
      }
    } catch { }
  }
  # Pattern probing is up to seven cross-process calls per node; a node that
  # is offscreen or has no box cannot be acted on, so it is not worth probing.
  $probePatterns = (-not $current.IsOffscreen) -and ($rect.width -gt 0) -and ($rect.height -gt 0)
  $info = @{
    id = $id
    depth = [int]$Depth
    type = [string]($current.ControlType.ProgrammaticName -replace '^ControlType\.', '')
    name = [string]$current.Name
    automationId = [string]$current.AutomationId
    className = [string]$current.ClassName
    enabled = [bool]$current.IsEnabled
    offscreen = [bool]$current.IsOffscreen
    focusable = [bool]$current.IsKeyboardFocusable
    password = $isPassword
    value = $value
    patterns = @(Get-Patterns $Element $probePatterns)
    rect = @{ left = $rect.left; top = $rect.top; width = $rect.width; height = $rect.height }
  }
  $script:Elements[$id] = @{
    element = $Element
    name = $info.name
    type = $info.type
    left = [double]$rect.left
    top = [double]$rect.top
    width = [double]$rect.width
    height = [double]$rect.height
  }
  $Rows.Add($info) | Out-Null
  if ($Depth -ge $MaxDepth -or $script:NodeCount -ge $MaxNodes) { return }
  $child = $script:Walker.GetFirstChild($Element)
  while ($null -ne $child) {
    Add-SnapshotNode $child ($Depth + 1) $MaxDepth $MaxNodes $Rows
    if ($script:NodeCount -ge $MaxNodes) { break }
    $child = $script:Walker.GetNextSibling($child)
  }
}

function Get-Element($Id) {
  if (-not $script:Elements.ContainsKey($Id)) {
    throw "stale element id: $Id; take a new snapshot"
  }
  $entry = $script:Elements[$Id]
  $element = $entry.element
  try {
    $current = $element.Current
    $type = [string]($current.ControlType.ProgrammaticName -replace '^ControlType\.', '')
    if ($current.Name -ne $entry.name -or $type -ne $entry.type) {
      throw "stale element id: $Id changed; take a new snapshot"
    }
    $rect = $current.BoundingRectangle
    $dx = [Math]::Abs(([double]$rect.Left + [double]$rect.Width / 2) - ($entry.left + $entry.width / 2))
    $dy = [Math]::Abs(([double]$rect.Top + [double]$rect.Height / 2) - ($entry.top + $entry.height / 2))
    $limit = [Math]::Max(24, ([Math]::Sqrt($entry.width * $entry.width + $entry.height * $entry.height) * 0.35))
    if ($dx -gt $limit -or $dy -gt $limit) {
      throw "stale element id: $Id moved; take a new snapshot"
    }
    Test-DeniedTarget $current.ProcessId
    if ($current.IsPassword) {
      throw 'denied: password fields are not automated'
    }
    return $element
  } catch {
    if ($_.Exception.Message -like 'stale element*' -or $_.Exception.Message -like 'denied:*') { throw }
    throw "stale element id: $Id; take a new snapshot"
  }
}

function Invoke-Element($Id) {
  $element = Get-Element $Id
  # Mouse-first (3.10.0): this lane controls the computer, so an element click
  # moves the real cursor and clicks where a human would. The UIA patterns are
  # the fallback for elements with no clickable point (off-screen, zero rect,
  # disabled) or a window that refuses foreground input.
  try {
    $point = $element.GetClickablePoint()
    [WcuNative]::Click([int]$point.X, [int]$point.Y, 'left', 1)
    return @{ method = 'mouse'; detail = "click at $([int]$point.X),$([int]$point.Y)"; x = [int]$point.X; y = [int]$point.Y }
  } catch {
    # No clickable point: fall through to the UIA patterns below.
  }
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
    $pattern.Invoke()
    return @{ method = 'invoke'; detail = 'UIA Invoke' }
  }
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pattern)) {
    $pattern.Toggle()
    return @{ method = 'toggle'; detail = 'UIA Toggle' }
  }
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$pattern)) {
    $pattern.Select()
    return @{ method = 'select'; detail = 'UIA SelectionItem' }
  }
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$pattern)) {
    if ($pattern.Current.ExpandCollapseState -eq [System.Windows.Automation.ExpandCollapseState]::Collapsed) { $pattern.Expand() } else { $pattern.Collapse() }
    return @{ method = 'expandcollapse'; detail = 'UIA ExpandCollapse' }
  }
  throw "no clickable point or UIA pattern for $Id; take a new snapshot"
}

function Set-ElementValue($Id, $Value) {
  $element = Get-Element $Id
  $pattern = $null
  if ($element.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pattern)) {
    $pattern.SetValue([string]$Value)
    Start-Sleep -Milliseconds 60
    $readBack = $pattern.Current.Value
    return @{ method = 'value'; value = [string]$readBack; matched = ([string]$readBack -eq [string]$Value) }
  }
  $element.SetFocus()
  [WcuNative]::SendSelectAll()
  [WcuNative]::SendUnicode([string]$Value)
  return @{ method = 'input'; value = ''; matched = $false }
}

function Focus-Element($Id) {
  $element = Get-Element $Id
  $element.SetFocus()
  $handle = [IntPtr]$element.Current.NativeWindowHandle
  if ($handle -ne [IntPtr]::Zero) { [WcuNative]::Foreground($handle) | Out-Null }
  return @{ method = 'focus'; name = [string]$element.Current.Name }
}

function Send-TextToForeground($Text) {
  [WcuNative]::SendUnicode([string]$Text)
  return @{ method = 'unicode'; length = ([string]$Text).Length }
}

function Get-ForegroundInfo {
  $handle = [WcuNative]::GetForegroundWindow()
  $pidValue = 0
  [WcuNative]::GetWindowThreadProcessId($handle, [ref]$pidValue) | Out-Null
  return @{
    hwnd = [int64]$handle
    pid = [int]$pidValue
    processName = [string](Get-ProcessName $pidValue)
    title = [WcuNative]::Title($handle)
    className = [WcuNative]::ClassName($handle)
    idleMs = [int][WcuNative]::IdleMs()
  }
}

function Send-KeyCombo($Keys, $Hwnd) {
  $parts = @([string]$Keys -split '\+' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  if ($parts.Count -eq 0) { throw 'empty key combo' }
  $keyName = $parts[$parts.Count - 1]
  $mods = @()
  for ($i = 0; $i -lt $parts.Count - 1; $i++) {
    $mods += $parts[$i].ToLower()
  }
  $map = @{
    'ctrl' = 0x11; 'control' = 0x11; 'alt' = 0x12; 'shift' = 0x10; 'win' = 0x5B
    'enter' = 0x0D; 'return' = 0x0D; 'tab' = 0x09; 'esc' = 0x1B; 'escape' = 0x1B
    'space' = 0x20; 'backspace' = 0x08; 'delete' = 0x2E; 'insert' = 0x2D
    'home' = 0x24; 'end' = 0x23; 'pageup' = 0x21; 'pagedown' = 0x22
    'up' = 0x26; 'down' = 0x28; 'left' = 0x25; 'right' = 0x27
    'arrowup' = 0x26; 'arrowdown' = 0x28; 'arrowleft' = 0x25; 'arrowright' = 0x27
  }
  $lower = $keyName.ToLower()
  if ($mods -contains 'win' -and $lower -eq 'l') {
    throw 'denied: Win+L would lock the session'
  }
  if ($map.ContainsKey($lower)) {
    $vk = [int]$map[$lower]
  } elseif ($keyName -match '^[A-Za-z]$') {
    $vk = [int][char]$keyName.ToUpper()
  } elseif ($keyName -match '^[0-9]$') {
    $vk = [int][char]$keyName
  } elseif ($keyName -match '^F([1-9]|1[0-9]|2[0-4])$') {
    $vk = 111 + [int]$keyName.Substring(1)
  } else {
    throw "unsupported key: $keyName"
  }
  if ($Hwnd -gt 0) { [WcuNative]::Foreground([IntPtr]$Hwnd) | Out-Null }
  $modVks = @()
  foreach ($mod in $mods) {
    if (-not $map.ContainsKey($mod)) { throw "unsupported modifier: $mod" }
    $modVks += [uint16][int]$map[$mod]
  }
  $extended = ($vk -in @(0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E))
  # One batch: modifiers held down through the key tap. Sending each with
  # SendKey pressed and released it at once, so Ctrl+Z reached the app as "z".
  [WcuNative]::SendChord([uint16]$vk, $extended, [uint16[]]$modVks)
  return @{ method = 'sendinput'; key = $keyName; modifiers = @($mods) }
}

function Measure-Bitmap($Bitmap) {
  $width = [int]$Bitmap.Width
  $height = [int]$Bitmap.Height
  if ($width -le 0 -or $height -le 0) { return @{ average = 0; darkRatio = 1; colors = 1; sampled = 0 } }
  $stepX = [Math]::Max(1, [int]($width / 16))
  $stepY = [Math]::Max(1, [int]($height / 16))
  $colors = New-Object 'System.Collections.Generic.HashSet[int]'
  $sum = 0.0
  $dark = 0
  $count = 0
  for ($y = 0; $y -lt $height; $y += $stepY) {
    for ($x = 0; $x -lt $width; $x += $stepX) {
      $pixel = $Bitmap.GetPixel($x, $y)
      $luma = 0.2126 * $pixel.R + 0.7152 * $pixel.G + 0.0722 * $pixel.B
      $sum += $luma
      $count++
      if ($luma -lt 8) { $dark++ }
      [void]$colors.Add($pixel.ToArgb())
    }
  }
  return @{
    average = if ($count -gt 0) { [Math]::Round($sum / $count, 2) } else { 0 }
    darkRatio = if ($count -gt 0) { [Math]::Round($dark / $count, 3) } else { 1 }
    colors = $colors.Count
    sampled = $count
  }
}

function Save-WindowShot($Hwnd, $Mode) {
  $handle = if ($Hwnd -gt 0) { [IntPtr]$Hwnd } else { [WcuNative]::GetForegroundWindow() }
  if ($handle -eq [IntPtr]::Zero) { throw 'no window to capture' }
  $pidValue = 0
  [WcuNative]::GetWindowThreadProcessId($handle, [ref]$pidValue) | Out-Null
  Test-DeniedTarget $pidValue
  $rect = Get-Rect $handle
  if ($rect.width -le 0 -or $rect.height -le 0) { throw 'window has no visible rectangle' }
  $bitmap = New-Object System.Drawing.Bitmap($rect.width, $rect.height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $printed = $false
  $used = if ($Mode -eq 'screen') { 'screen' } else { 'print' }
  if ($used -eq 'print') {
    $hdc = $graphics.GetHdc()
    $printed = [WcuNative]::PrintWindow($handle, $hdc, 2)
    $graphics.ReleaseHdc($hdc)
    if (-not $printed) { $used = 'screen' }
  }
  if ($used -eq 'screen') {
    try {
      $graphics.CopyFromScreen($rect.left, $rect.top, 0, 0, (New-Object System.Drawing.Size($rect.width, $rect.height)))
    } catch {
      $graphics.Dispose()
      $bitmap.Dispose()
      throw "capture failed: $($_.Exception.Message)"
    }
  }
  $stats = Measure-Bitmap $bitmap
  New-Item -ItemType Directory -Force -Path $ShotsDir | Out-Null
  $name = 'computer-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + $PID + '.png'
  $path = Join-Path $ShotsDir $name
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
  return @{ path = $path; width = $rect.width; height = $rect.height; printed = [bool]$printed; mode = $used; stats = $stats }
}

function Wait-Target($Ms, $TitleContains) {
  $limit = [Math]::Min([Math]::Max(0, [int]$Ms), 60000)
  if ($TitleContains) {
    $deadline = (Get-Date).AddMilliseconds($limit)
    while ((Get-Date) -lt $deadline) {
      if (Test-Stopped) { throw 'stopped by user' }
      $windows = Get-Windows
      foreach ($window in $windows) {
        if ($window.title -like ('*' + $TitleContains + '*')) { return $window }
      }
      Start-Sleep -Milliseconds 150
    }
    throw "window not found: $TitleContains"
  }
  Start-Sleep -Milliseconds $limit
  return @{ waitedMs = $limit }
}

function Get-ScreenInfo {
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen
  return @{ width = $screen.Bounds.Width; height = $screen.Bounds.Height; workingWidth = $screen.WorkingArea.Width; workingHeight = $screen.WorkingArea.Height }
}

Write-Response @{
  type = 'ready'
  pid = $PID
  session = 0
  powershell = $PSVersionTable.PSVersion.ToString()
  uia = $true
  screen = (Get-ScreenInfo)
  denyPid = $DenyPid
  denyApps = $DenyApps
  denyExe = $DenyExe
}

while ($true) {
  if (Test-Stopped) { break }
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  $requestId = $null
  try {
    $request = $line | ConvertFrom-Json
    $requestId = $request.id
    $cmd = [string]$request.cmd
    if (Test-Stopped) { throw 'stopped by user' }
    $payload = @{}
    switch ($cmd) {
      'ping' {
        $payload = @{ pong = $true; powershell = $PSVersionTable.PSVersion.ToString(); uia = $true; screen = (Get-ScreenInfo) }
      }
      'list' {
        $payload = @{ windows = @(Get-Windows) }
      }
      'foreground' {
        $payload = @{ foreground = (Get-ForegroundInfo) }
      }
      'idle' {
        $payload = @{ idleMs = [int][WcuNative]::IdleMs() }
      }
      'snapshot' {
        $hwnd = [int64]$request.hwnd
        if ($hwnd -le 0) { throw 'snapshot needs hwnd' }
        $element = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$hwnd)
        if ($null -eq $element) { throw "no UIA element for hwnd $hwnd" }
        $pidValue = 0
        [WcuNative]::GetWindowThreadProcessId([IntPtr]$hwnd, [ref]$pidValue) | Out-Null
        Test-DeniedTarget $pidValue
        $script:Elements = @{}
        $script:NodeCount = 0
        $rows = New-Object System.Collections.ArrayList
        $maxNodes = if ($request.maxNodes) { [Math]::Min([Math]::Max(20, [int]$request.maxNodes), 600) } else { 300 }
        $maxDepth = if ($request.depth) { [Math]::Min([Math]::Max(1, [int]$request.depth), 12) } else { 8 }
        # Pattern probing is skipped for offscreen/zero-box nodes (see
        # Add-SnapshotNode); tree walking itself stays live, which is what
        # keeps element ids usable for the following action.
        Add-SnapshotNode $element 0 $maxDepth $maxNodes $rows
        $payload = @{
          hwnd = $hwnd
          pid = $pidValue
          processName = [string](Get-ProcessName $pidValue)
          title = [WcuNative]::Title([IntPtr]$hwnd)
          nodes = @($rows)
          count = $script:NodeCount
          truncated = ($script:NodeCount -ge $maxNodes)
        }
      }
      'invoke' {
        $payload = Invoke-Element ([string]$request.elementId)
      }
      'setValue' {
        $payload = Set-ElementValue ([string]$request.elementId) ([string]$request.value)
      }
      'focus' {
        $payload = Focus-Element ([string]$request.elementId)
      }
      'type' {
        $text = [string]$request.text
        if ($request.elementId) {
          $element = Get-Element ([string]$request.elementId)
          # Mouse-first: click into the field like a human, then type. SetFocus
          # stays as the fallback for elements with no clickable point.
          $point = $null
          $method = 'unicode'
          try {
            $point = $element.GetClickablePoint()
            [WcuNative]::Click([int]$point.X, [int]$point.Y, 'left', 1)
            $method = 'click-unicode'
            Start-Sleep -Milliseconds 60
          } catch {
            $element.SetFocus()
          }
          if ($request.replace -eq $true) {
            [WcuNative]::SendSelectAll()
            Start-Sleep -Milliseconds 40
          }
          $typed = Send-TextToForeground $text
          $payload = @{
            method = $method
            length = $typed.length
            focused = [string]$element.Current.Name
            x = if ($point) { [int]$point.X } else { $null }
            y = if ($point) { [int]$point.Y } else { $null }
          }
        } else {
          $typed = Send-TextToForeground $text
          $payload = @{ method = $typed.method; length = $typed.length }
        }
      }
      'key' {
        $payload = Send-KeyCombo ([string]$request.keys) ([int64]$request.hwnd)
      }
      'click' {
        if ($request.elementId) {
          $payload = Invoke-Element ([string]$request.elementId)
        } elseif ($request.x -ne $null -and $request.y -ne $null) {
          $x = [int]$request.x
          $y = [int]$request.y
          $button = if ($request.button) { [string]$request.button } else { 'left' }
          $count = [Math]::Min([Math]::Max(1, [int]$request.count), 3)
          [WcuNative]::Click($x, $y, $button, $count)
          $payload = @{ method = 'mouse'; x = $x; y = $y; button = $button; count = $count }
        } else {
          throw 'click needs elementId or x/y'
        }
      }
      'move' {
        if ($request.elementId) {
          $element = Get-Element ([string]$request.elementId)
          $point = $element.GetClickablePoint()
          [WcuNative]::Move([int]$point.X, [int]$point.Y)
          $payload = @{ method = 'mouse'; x = [int]$point.X; y = [int]$point.Y }
        } elseif ($request.x -ne $null -and $request.y -ne $null) {
          [WcuNative]::Move([int]$request.x, [int]$request.y)
          $payload = @{ method = 'mouse'; x = [int]$request.x; y = [int]$request.y }
        } else {
          throw 'move needs elementId or x/y'
        }
      }
      'drag' {
        if ($request.elementId) {
          $element = Get-Element ([string]$request.elementId)
          $point = $element.GetClickablePoint()
          $fromX = [int]$point.X
          $fromY = [int]$point.Y
        } elseif ($request.x -ne $null -and $request.y -ne $null) {
          $fromX = [int]$request.x
          $fromY = [int]$request.y
        } else {
          throw 'drag needs elementId or x/y'
        }
        if ($request.toElementId) {
          $target = Get-Element ([string]$request.toElementId)
          $toPoint = $target.GetClickablePoint()
          $toX = [int]$toPoint.X
          $toY = [int]$toPoint.Y
        } elseif ($request.toX -ne $null -and $request.toY -ne $null) {
          $toX = [int]$request.toX
          $toY = [int]$request.toY
        } else {
          throw 'drag needs toElementId or toX/toY'
        }
        $steps = [Math]::Min([Math]::Max(2, [int]$request.steps), 40)
        $button = if ($request.button) { [string]$request.button } else { 'left' }
        [WcuNative]::Drag($fromX, $fromY, $toX, $toY, $steps, $button)
        $payload = @{ method = 'mouse'; fromX = $fromX; fromY = $fromY; toX = $toX; toY = $toY; steps = $steps; button = $button }
      }
      'window' {
        $hwnd = [int64]$request.hwnd
        if ($hwnd -le 0) { throw 'window needs hwnd' }
        $pidValue = 0
        [WcuNative]::GetWindowThreadProcessId([IntPtr]$hwnd, [ref]$pidValue) | Out-Null
        Test-DeniedTarget $pidValue
        $state = [string]$request.state
        switch ($state) {
          'minimize' { [WcuNative]::ShowWindow([IntPtr]$hwnd, 6) | Out-Null }
          'maximize' { [WcuNative]::ShowWindow([IntPtr]$hwnd, 3) | Out-Null }
          'restore' { [WcuNative]::ShowWindow([IntPtr]$hwnd, 9) | Out-Null }
          'close' { [WcuNative]::PostMessage([IntPtr]$hwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null }
          default { throw "unsupported window state: $state" }
        }
        $payload = @{ hwnd = $hwnd; state = $state; minimized = [bool][WcuNative]::IsIconic([IntPtr]$hwnd) }
      }
      'scroll' {
        $amount = if ($request.amount) { [int]$request.amount } else { 3 }
        $delta = if ([string]$request.direction -eq 'up') { 120 * $amount } elseif ([string]$request.direction -eq 'left') { -120 * $amount } elseif ([string]$request.direction -eq 'right') { 120 * $amount } else { -120 * $amount }
        if ($request.elementId) {
          $element = Get-Element ([string]$request.elementId)
          $point = $element.GetClickablePoint()
          [WcuNative]::Scroll([int]$point.X, [int]$point.Y, $delta)
          $payload = @{ method = 'mouse'; x = [int]$point.X; y = [int]$point.Y; direction = [string]$request.direction }
        } elseif ($request.x -ne $null -and $request.y -ne $null) {
          [WcuNative]::Scroll([int]$request.x, [int]$request.y, $delta)
          $payload = @{ method = 'mouse'; x = [int]$request.x; y = [int]$request.y; direction = [string]$request.direction }
        } else {
          $foreground = Get-ForegroundInfo
          [WcuNative]::Scroll(0, 0, $delta)
          $payload = @{ method = 'mouse'; x = 0; y = 0; direction = [string]$request.direction; foreground = $foreground }
        }
      }
      'screenshot' {
        $payload = Save-WindowShot ([int64]$request.hwnd) ([string]$request.mode)
      }
      'wait' {
        $payload = Wait-Target ([int]$request.ms) ([string]$request.titleContains)
      }
      'stop' {
        $payload = @{ stopped = $true }
      }
      default {
        throw "unknown command: $cmd"
      }
    }
    $response = @{ id = $requestId; ok = $true }
    foreach ($key in $payload.Keys) { $response[$key] = $payload[$key] }
    Write-Response $response
    if ($cmd -eq 'stop') { break }
  } catch {
    Write-Response @{ id = $requestId; ok = $false; error = $_.Exception.Message; type = $_.Exception.GetType().FullName }
  }
}

Write-Response @{ type = 'closed'; pid = $PID }
