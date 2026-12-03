param(
  [Parameter(Mandatory = $true)][string]$StopFile,
  [string]$LeaseFile = '',
  [string]$Hotkey = 'Ctrl+Shift+E',
  [string]$Label = '',
  [int]$ParentPid = 0,
  [int]$TtlMs = 0
)

# The screen-wide takeover glow.
#
# This is a topmost, transparent, click-through WPF window over the whole
# virtual screen. It exists because an in-page border can only ever frame the
# DSH renderer: as soon as the human switches to another application the hint
# would be gone. One window carries a glow layer per monitor, so every screen
# shows the frame even in a multi-monitor setup.
#
# The window is deliberately dumb: it only watches the stop file the lease
# already uses, the heartbeat file that carries the lease end, and the parent
# pid. Any of those ending closes it, so no orphan glow can survive a crash.
#
# The file is ASCII only: Windows PowerShell 5.1 reads an unmarked file with
# the ANSI code page, and the visible label arrives as a UTF-16 command line
# argument instead.

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)

function Write-Line([hashtable]$payload) {
  [Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
}

try {
  Add-Type -AssemblyName PresentationFramework
  Add-Type -AssemblyName PresentationCore
  Add-Type -AssemblyName WindowsBase
  Add-Type -AssemblyName System.Xaml
  Add-Type -AssemblyName System.Windows.Forms
} catch {
  Write-Line @{ type = 'error'; error = "WPF unavailable: $($_.Exception.Message)" }
  exit 5
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class WcuOverlay
{
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll", SetLastError = true)] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll", SetLastError = true)] public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("shcore.dll")] public static extern int SetProcessDpiAwareness(int value);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
}
'@

# Per-monitor awareness keeps the reported pixels and the placed pixels in the
# same space. When the call fails (awareness already fixed by the host) the
# virtualised coordinates still map one to one, only the scaling differs.
$dpi = $false
try { $dpi = [WcuOverlay]::SetProcessDpiAwarenessContext([IntPtr]::new(-4)) } catch { $dpi = $false }
if (-not $dpi) { try { $dpi = ([WcuOverlay]::SetProcessDpiAwareness(2) -eq 0) } catch { $dpi = $false } }
if (-not $dpi) { try { $dpi = [WcuOverlay]::SetProcessDPIAware() } catch { $dpi = $false } }

$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="DSH takeover" WindowStyle="None" AllowsTransparency="True"
        Background="Transparent" Topmost="True" ShowInTaskbar="False"
        ResizeMode="NoResize" ShowActivated="False" Focusable="False"
        WindowStartupLocation="Manual" Left="0" Top="0" Width="1280" Height="720">
  <Grid x:Name="RootGrid" Background="Transparent" IsHitTestVisible="False">
    <Canvas x:Name="GlowCanvas" IsHitTestVisible="False" />
    <Border x:Name="Badge" HorizontalAlignment="Center" VerticalAlignment="Bottom"
            Margin="0,0,0,52" CornerRadius="20" Background="#D90A0F1E"
            BorderBrush="#55FFFFFF" BorderThickness="1" Padding="18,10">
      <StackPanel Orientation="Horizontal">
        <Ellipse x:Name="Dot" Width="9" Height="9" Fill="#FF4FE3FF"
                 VerticalAlignment="Center" Margin="0,0,10,0" />
        <TextBlock x:Name="BadgeText" Text="" FontFamily="Microsoft YaHei UI, Segoe UI"
                   FontSize="15" Foreground="#FFF2F7FF" VerticalAlignment="Center" />
      </StackPanel>
    </Border>
  </Grid>
</Window>
'@

try {
  $window = [System.Windows.Markup.XamlReader]::Parse($xaml)
} catch {
  Write-Line @{ type = 'error'; error = "XAML failed: $($_.Exception.Message)" }
  exit 5
}

$script:window = $window
$script:canvas = $window.FindName('GlowCanvas')
$script:badge = $window.FindName('Badge')
$script:dot = $window.FindName('Dot')
$script:badgeText = $window.FindName('BadgeText')
$script:hwnd = [IntPtr]::Zero
$script:vx = 0
$script:vy = 0
$script:vw = 0
$script:vh = 0
$script:deadline = 0
$script:hitTest = $false

$script:badgeText.Text = if ($Label) { $Label } elseif ($Hotkey) { "AI takeover - press $Hotkey to stop" } else { "AI takeover" }

$script:vx = [WcuOverlay]::GetSystemMetrics(76)
$script:vy = [WcuOverlay]::GetSystemMetrics(77)
$script:vw = [WcuOverlay]::GetSystemMetrics(78)
$script:vh = [WcuOverlay]::GetSystemMetrics(79)
if ($script:vw -le 0) { $script:vw = 1920 }
if ($script:vh -le 0) { $script:vh = 1080 }

# The glow is drawn as four edge strips per monitor instead of a rounded Border
# frame. Two rules drive that:
#
# - a rectangle has square corners, so the tint reaches the very corner of the
#   screen instead of cutting inwards on a rounded radius;
# - a Rectangle can carry an OpacityMask, which fades the colour inward over
#   tens of pixels. A Border band cannot: it is one solid band and then a hard
#   inner edge, which is exactly the "too hard" look this replaces.
#
# The colours run cyan -> violet -> pink -> amber -> cyan along each edge and
# the bright layer slowly rotates and breathes.
function New-GlowBrush([bool]$vertical = $false) {
  $brush = New-Object System.Windows.Media.LinearGradientBrush
  if ($vertical) {
    $brush.StartPoint = [System.Windows.Point]::new(0.0, 0.0)
    $brush.EndPoint = [System.Windows.Point]::new(0.0, 1.0)
  } else {
    $brush.StartPoint = [System.Windows.Point]::new(0.0, 0.0)
    $brush.EndPoint = [System.Windows.Point]::new(1.0, 0.0)
  }
  $colors = @(
    [System.Windows.Media.Color]::FromArgb(255, 0, 217, 255),
    [System.Windows.Media.Color]::FromArgb(255, 124, 77, 255),
    [System.Windows.Media.Color]::FromArgb(255, 255, 61, 154),
    [System.Windows.Media.Color]::FromArgb(255, 255, 179, 0),
    [System.Windows.Media.Color]::FromArgb(255, 0, 217, 255)
  )
  for ($i = 0; $i -lt $colors.Count; $i++) {
    $stop = New-Object System.Windows.Media.GradientStop
    $stop.Color = $colors[$i]
    $stop.Offset = [double]$i / [double]($colors.Count - 1)
    [void]$brush.GradientStops.Add($stop)
  }
  return $brush
}

# White at the screen edge, transparent inward: six stops instead of a two
# colour ramp so the falloff reads as one continuous wash, not a band.
function New-EdgeMask([string]$side) {
  $mask = New-Object System.Windows.Media.LinearGradientBrush
  switch ($side) {
    'top' { $mask.StartPoint = [System.Windows.Point]::new(0.0, 0.0); $mask.EndPoint = [System.Windows.Point]::new(0.0, 1.0) }
    'bottom' { $mask.StartPoint = [System.Windows.Point]::new(0.0, 1.0); $mask.EndPoint = [System.Windows.Point]::new(0.0, 0.0) }
    'left' { $mask.StartPoint = [System.Windows.Point]::new(0.0, 0.0); $mask.EndPoint = [System.Windows.Point]::new(1.0, 0.0) }
    default { $mask.StartPoint = [System.Windows.Point]::new(1.0, 0.0); $mask.EndPoint = [System.Windows.Point]::new(0.0, 0.0) }
  }
  $ramp = @(
    @(0.0, 1.0), @(0.12, 0.82), @(0.3, 0.5), @(0.55, 0.22), @(0.8, 0.06), @(1.0, 0.0)
  )
  foreach ($pair in $ramp) {
    $stop = New-Object System.Windows.Media.GradientStop
    $alpha = [byte][math]::Round(255 * [double]$pair[1])
    $stop.Color = [System.Windows.Media.Color]::FromArgb($alpha, 255, 255, 255)
    $stop.Offset = [double]$pair[0]
    [void]$mask.GradientStops.Add($stop)
  }
  return $mask
}

function Add-EdgeStrip([double]$left, [double]$top, [double]$width, [double]$height, [string]$side, [bool]$vertical, [double]$opacity, [bool]$animate) {
  $strip = New-Object System.Windows.Shapes.Rectangle
  $strip.Width = $width
  $strip.Height = $height
  $strip.Fill = New-GlowBrush $vertical
  $strip.OpacityMask = New-EdgeMask $side
  $strip.Opacity = $opacity
  $strip.IsHitTestVisible = $false
  [System.Windows.Controls.Canvas]::SetLeft($strip, $left)
  [System.Windows.Controls.Canvas]::SetTop($strip, $top)
  [void]$script:canvas.Children.Add($strip)
  if ($animate) {
    $rotate = New-Object System.Windows.Media.RotateTransform
    $rotate.CenterX = 0.5
    $rotate.CenterY = 0.5
    $strip.Fill.RelativeTransform = $rotate
    $spin = New-Object System.Windows.Media.Animation.DoubleAnimation
    $spin.From = 0.0
    $spin.To = 360.0
    $spin.Duration = [System.Windows.Duration]::new([TimeSpan]::FromSeconds(16))
    $spin.RepeatBehavior = [System.Windows.Media.Animation.RepeatBehavior]::Forever
    $rotate.BeginAnimation([System.Windows.Media.RotateTransform]::AngleProperty, $spin)
    $pulse = New-Object System.Windows.Media.Animation.DoubleAnimation
    $pulse.From = [math]::Max(0.04, $opacity * 0.6)
    $pulse.To = [math]::Min(1.0, $opacity * 1.15)
    $pulse.Duration = [System.Windows.Duration]::new([TimeSpan]::FromSeconds(2.6))
    $pulse.AutoReverse = $true
    $pulse.RepeatBehavior = [System.Windows.Media.Animation.RepeatBehavior]::Forever
    $strip.BeginAnimation([System.Windows.UIElement]::OpacityProperty, $pulse)
  }
}

# One layer = the same thickness on all four sides of one monitor. Each strip
# spans the whole screen width/height and fades inward through its mask, so the
# four sides overlap only in the corners (where the composite is a little
# brighter, which reads as a filled corner) and there is no seam where a band
# ends. Vertical sides keep their colour gradient vertical so the hue still
# travels along the edge instead of across the fade.
function Add-GlowLayer([double]$left, [double]$top, [double]$width, [double]$height, [double]$thickness, [double]$opacity, [bool]$animate) {
  Add-EdgeStrip $left $top $width $thickness 'top' $false $opacity $animate
  Add-EdgeStrip $left ($top + $height - $thickness) $width $thickness 'bottom' $false $opacity $animate
  Add-EdgeStrip $left $top $thickness $height 'left' $true $opacity $animate
  Add-EdgeStrip ($left + $width - $thickness) $top $thickness $height 'right' $true $opacity $animate
}

$window.Add_SourceInitialized({
  try {
    $helper = New-Object System.Windows.Interop.WindowInteropHelper($script:window)
    $script:hwnd = $helper.Handle
    $ex = [WcuOverlay]::GetWindowLong($script:hwnd, -20)
    # Click-through, never activates, hidden from Alt+Tab.
    $ex = $ex -bor 0x00000020 -bor 0x08000000 -bor 0x00000080
    [void][WcuOverlay]::SetWindowLong($script:hwnd, -20, $ex)

    # The window is placed in physical pixels: WPF's Left/Top are device
    # independent and would land on the wrong edge at non-100% scaling.
    [void][WcuOverlay]::SetWindowPos($script:hwnd, [IntPtr]::new(-1), $script:vx, $script:vy, $script:vw, $script:vh, 0x0050)

    $source = [System.Windows.Interop.HwndSource]::FromHwnd($script:hwnd)
    $scale = 1.0
    if ($source -and $source.CompositionTarget) {
      $candidate = $source.CompositionTarget.TransformToDevice.M11
      if ($candidate -gt 0) { $scale = $candidate }
    }
    $script:canvas.Width = $script:vw / $scale
    $script:canvas.Height = $script:vh / $scale

    $screens = @([System.Windows.Forms.Screen]::AllScreens)
    foreach ($screen in $screens) {
      $bounds = $screen.Bounds
      $left = ($bounds.X - $script:vx) / $scale
      $top = ($bounds.Y - $script:vy) / $scale
      $width = $bounds.Width / $scale
      $height = $bounds.Height / $scale
      Add-GlowLayer $left $top $width $height 64.0 0.18 $false
      Add-GlowLayer $left $top $width $height 16.0 0.85 $true
    }

    # Keep the badge on the primary screen: centred over the whole virtual
    # screen it can fall into the gap between two monitors. It stays a child of
    # the root grid, so it is positioned with a margin in device independent
    # units instead of being reparented onto the canvas.
    $primary = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $script:badge.Measure([System.Windows.Size]::new([double]::PositiveInfinity, [double]::PositiveInfinity))
    $badgeWidth = $script:badge.DesiredSize.Width
    $badgeLeft = (($primary.X - $script:vx) + ($primary.Width / $scale - $badgeWidth) / 2)
    $badgeTop = (($primary.Y - $script:vy) + $primary.Height) / $scale - 110
    $script:badge.HorizontalAlignment = 'Left'
    $script:badge.VerticalAlignment = 'Top'
    $script:badge.Margin = [System.Windows.Thickness]::new($badgeLeft, $badgeTop, 0, 0)

    $dotPulse = New-Object System.Windows.Media.Animation.DoubleAnimation
    $dotPulse.From = 0.35
    $dotPulse.To = 1.0
    $dotPulse.Duration = [System.Windows.Duration]::new([TimeSpan]::FromSeconds(1.1))
    $dotPulse.AutoReverse = $true
    $dotPulse.RepeatBehavior = [System.Windows.Media.Animation.RepeatBehavior]::Forever
    $script:dot.BeginAnimation([System.Windows.UIElement]::OpacityProperty, $dotPulse)

    Write-Line @{
      type = 'ready'
      mode = 'wpf'
      dpi = $dpi
      scale = $scale
      screens = $screens.Count
      bounds = @{ x = $script:vx; y = $script:vy; width = $script:vw; height = $script:vh }
    }
  } catch {
    Write-Line @{ type = 'error'; error = "overlay setup failed: $($_.Exception.Message)" }
    try { $script:window.Close() } catch { }
  }
})

if ($TtlMs -gt 0) {
  $script:deadline = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + $TtlMs
}

$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(700)
$timer.Add_Tick({
  try {
    if (Test-Path -LiteralPath $StopFile) { $script:window.Close(); return }
    if ($LeaseFile -and (Test-Path -LiteralPath $LeaseFile)) {
      $lease = Get-Content -LiteralPath $LeaseFile -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json
      if ($lease -and $lease.until -and [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() -gt [double]$lease.until) {
        $script:window.Close()
        return
      }
    }
    if ($ParentPid -gt 0 -and -not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) {
      $script:window.Close()
      return
    }
    if ($script:deadline -gt 0 -and [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() -gt $script:deadline) {
      $script:window.Close()
      return
    }
    if ($script:hwnd -ne [IntPtr]::Zero) {
      [void][WcuOverlay]::SetWindowPos($script:hwnd, [IntPtr]::new(-1), 0, 0, 0, 0, 0x0013)
    }
  } catch {
    # A transient read error must not take the glow down.
  }
})
$timer.Start()

try {
  [void]$window.ShowDialog()
} catch {
  Write-Line @{ type = 'error'; error = "overlay loop failed: $($_.Exception.Message)" }
  exit 6
} finally {
  $timer.Stop()
}
Write-Line @{ type = 'closed' }
