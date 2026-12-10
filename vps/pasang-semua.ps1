# Studio Cerita / ORNA STORE - pasang semuanya di VPS Windows Server
# Jalankan lewat PASANG-SEMUA.cmd (klik kanan -> Run as administrator).
#
# Yang dipasang:
#   1. Program dasar: Node.js LTS, Git, Google Chrome, Python 3.12, FFmpeg
#      (pakai winget kalau ada; kalau tidak ada - biasa di Windows Server - diunduh langsung dari situs resminya)
#   2. Font Anton + Montserrat (untuk caption dan kartu video)
#   3. Repo studio-cerita di C:\StudioCerita\studio-cerita + paket Python pembuat video info ORNA STORE
#   4. flow-mcp (Google Flow / FlowByPak) versi yang sama dengan laptop, didaftarkan ke Claude desktop
#   5. Pekerja produksi Studio Cerita (shortcut di Desktop)
#   6. Login akun Google Flow (kamu login SENDIRI di jendela Chrome; password tidak pernah diketik program)
#
# Aman diulang: bagian yang sudah terpasang dilewati.

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = "SilentlyContinue"

$Root      = "C:\StudioCerita"
$RepoDir   = Join-Path $Root "studio-cerita"
$RepoUrl   = "https://github.com/afriyoe/studio-cerita.git"
$FlowRepo  = "https://github.com/Pho3niX90/flow-mcp.git"
$FlowCommit= "df7b8f4"
$FlowDir   = Join-Path $env:USERPROFILE "flow-mcp"
$FlowOut   = Join-Path $env:USERPROFILE "Downloads\StudioCerita\flow-output"
$Unduh     = Join-Path $Root "unduhan"
$Log       = Join-Path $Root "pasang-semua.log"

New-Item -ItemType Directory -Force -Path $Root, $Unduh, $FlowOut | Out-Null
Start-Transcript -Path $Log -Force | Out-Null

function Step($t) { Write-Host ""; Write-Host "== $t ==" -ForegroundColor Yellow }
function Ok($t)   { Write-Host "  OK  $t" -ForegroundColor Green }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User") }
function Has($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function AddMachinePath($dir) {
  $p = [Environment]::GetEnvironmentVariable("Path","Machine")
  if (($p -split ";") -notcontains $dir) { [Environment]::SetEnvironmentVariable("Path", "$p;$dir", "Machine") }
  RefreshPath
}
function Get-File($url, $name) {
  $f = Join-Path $Unduh $name
  if (-not (Test-Path $f)) { Write-Host "  mengunduh $name ..."; Invoke-WebRequest -Uri $url -OutFile $f -UseBasicParsing }
  return $f
}
function TryWinget($id) {
  if (-not (Has "winget")) { return $false }
  try { winget install --id $id -e --silent --accept-source-agreements --accept-package-agreements | Out-Host; RefreshPath; return $true } catch { return $false }
}
function ChromePath {
  @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") |
    Where-Object { Test-Path $_ } | Select-Object -First 1
}

try {
  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $admin) { throw "Jalankan sebagai Administrator: klik kanan PASANG-SEMUA.cmd -> Run as administrator." }

  # ---------------------------------------------------------------- 1
  Step "1. Program dasar"
  RefreshPath

  $needNode = $true
  if (Has "node") { $v = (node --version).TrimStart("v").Split(".")[0]; if ([int]$v -ge 22) { $needNode = $false } }
  if ($needNode) {
    TryWinget "OpenJS.NodeJS.LTS" | Out-Null
    if (-not (Has "node")) {
      $idx = Invoke-RestMethod "https://nodejs.org/dist/index.json"
      $lts = ($idx | Where-Object { $_.lts } | Select-Object -First 1).version
      $msi = Get-File "https://nodejs.org/dist/$lts/node-$lts-x64.msi" "node-$lts-x64.msi"
      Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
      RefreshPath
    }
  }
  if (Has "node") { Ok "Node.js $(node --version)" } else { throw "Node.js gagal dipasang." }

  if (-not (Has "git")) {
    TryWinget "Git.Git" | Out-Null
    if (-not (Has "git")) {
      $rel = Invoke-RestMethod "https://api.github.com/repos/git-for-windows/git/releases/latest" -Headers @{ "User-Agent" = "studio-cerita" }
      $asset = $rel.assets | Where-Object { $_.name -match '^Git-.*-64-bit\.exe$' } | Select-Object -First 1
      $exe = Get-File $asset.browser_download_url $asset.name
      Start-Process $exe -ArgumentList "/VERYSILENT /NORESTART /NOCANCEL /SP-" -Wait
      AddMachinePath "C:\Program Files\Git\cmd"
    }
  }
  if (Has "git") { Ok "Git" } else { throw "Git gagal dipasang." }

  if (-not (ChromePath)) {
    TryWinget "Google.Chrome" | Out-Null
    if (-not (ChromePath)) {
      $msi = Get-File "https://dl.google.com/chrome/install/googlechromestandaloneenterprise64.msi" "chrome64.msi"
      Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
    }
  }
  if (ChromePath) { Ok "Google Chrome" } else { throw "Google Chrome gagal dipasang." }

  $py = $null
  foreach ($c in @("py", "python")) { if (Has $c) { try { $ver = & $c -c "import sys;print(sys.version_info[:2]>=(3,10))" 2>$null; if ($ver -eq "True") { $py = $c; break } } catch {} } }
  if (-not $py) {
    TryWinget "Python.Python.3.12" | Out-Null
    RefreshPath
    if (-not ((Has "py") -or (Test-Path "C:\Program Files\Python312\python.exe"))) {
      $exe = Get-File "https://www.python.org/ftp/python/3.12.8/python-3.12.8-amd64.exe" "python-3.12.8-amd64.exe"
      Start-Process $exe -ArgumentList "/quiet InstallAllUsers=1 PrependPath=1 Include_launcher=1" -Wait
    }
    RefreshPath
    foreach ($c in @("py", "C:\Program Files\Python312\python.exe", "python")) { if ((Has $c) -or (Test-Path $c)) { $py = $c; break } }
  }
  if ($py) { Ok "Python ($(& $py --version))" } else { throw "Python gagal dipasang. Tutup jendela ini lalu jalankan lagi." }

  if (-not (Has "ffmpeg")) {
    TryWinget "Gyan.FFmpeg" | Out-Null
    if (-not (Has "ffmpeg")) {
      $zip = Get-File "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" "ffmpeg.zip"
      $tmpx = Join-Path $Unduh "ffmpeg-x"
      if (Test-Path $tmpx) { Remove-Item $tmpx -Recurse -Force }
      Expand-Archive $zip -DestinationPath $tmpx
      $inner = Get-ChildItem $tmpx -Directory | Select-Object -First 1
      if (Test-Path "C:\ffmpeg") { Remove-Item "C:\ffmpeg" -Recurse -Force }
      Move-Item $inner.FullName "C:\ffmpeg"
      AddMachinePath "C:\ffmpeg\bin"
    }
  }
  if (Has "ffmpeg") { Ok "FFmpeg" } else { throw "FFmpeg gagal dipasang." }
  $assOk = $false
  try { $assOk = [bool]((cmd /c "ffmpeg -hide_banner -filters 2>nul") | Select-String -Pattern "\bass\b" -Quiet) } catch {}
  if ($assOk) { Ok "FFmpeg punya filter caption (libass)" } else { Write-Host "  PERINGATAN: FFmpeg ini tanpa libass, caption tidak bisa dibakar ke video." -ForegroundColor Red }

  # Python & Node baca/tulis file pakai UTF-8 (caption berisi emoji/huruf Indonesia)
  [Environment]::SetEnvironmentVariable("PYTHONUTF8", "1", "Machine"); $env:PYTHONUTF8 = "1"

  # ---------------------------------------------------------------- 3 (repo dulu, karena font ada di repo)
  Step "2. Repo studio-cerita"
  if (-not (Test-Path (Join-Path $RepoDir ".git"))) { git clone $RepoUrl $RepoDir } else { git -C $RepoDir pull --ff-only }
  Ok "Repo di $RepoDir"

  Step "3. Font Anton + Montserrat"
  $fontDir = "$env:WINDIR\Fonts"
  foreach ($f in Get-ChildItem (Join-Path $RepoDir "aset\fonts") -Filter *.ttf) {
    $dst = Join-Path $fontDir $f.Name
    if (-not (Test-Path $dst)) { Copy-Item $f.FullName $dst }
    $nama = if ($f.Name -like "Anton*") { "Anton (TrueType)" } else { "Montserrat (TrueType)" }
    New-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts" -Name $nama -Value $f.Name -PropertyType String -Force | Out-Null
  }
  Ok "Font terpasang"

  Step "4. Paket Python pembuat video info"
  & $py -m pip install --upgrade pip | Out-Host
  & $py -m pip install -r (Join-Path $RepoDir "vps\requirements-video.txt") | Out-Host
  & $py -c "import faster_whisper, numpy, soundfile, scipy, PIL; print('paket video OK')"
  Write-Host "  menyiapkan model whisper (sekali saja, ~150 MB)..."
  & $py -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8'); print('model whisper OK')"
  Ok "Pembuat video info siap"

  # ---------------------------------------------------------------- 4
  Step "5. flow-mcp (Google Flow / FlowByPak)"
  if (-not (Test-Path (Join-Path $FlowDir ".git"))) { git clone $FlowRepo $FlowDir }
  Push-Location $FlowDir
  git fetch --depth 50 origin
  git checkout -q $FlowCommit
  npm ci --no-audit --no-fund | Out-Host
  npm run build | Out-Host
  Pop-Location
  Ok "flow-mcp di $FlowDir (commit $FlowCommit)"

  Step "6. Claude desktop + daftarkan server flow"
  $claudeAda = (Test-Path (Join-Path $env:APPDATA "Claude")) -or (Test-Path (Join-Path $env:LOCALAPPDATA "AnthropicClaude")) -or (Get-ChildItem (Join-Path $env:LOCALAPPDATA "Packages") -Directory -Filter "Claude_*" -ErrorAction SilentlyContinue)
  if (-not $claudeAda) {
    if (TryWinget "Anthropic.Claude") { Ok "Claude desktop terpasang" }
    else { Write-Host "  Claude desktop belum ada: unduh dari https://claude.ai/download lalu login, kemudian jalankan PASANG-SEMUA.cmd lagi." -ForegroundColor Red }
  }
  $nodeExe = (Get-Command node).Source
  $entry = [pscustomobject]@{ command = $nodeExe; args = @((Join-Path $FlowDir "dist\index.js")); env = [pscustomobject]@{ FLOW_MCP_OUTPUT = $FlowOut } }
  $targets = @((Join-Path $env:APPDATA "Claude"))
  Get-ChildItem (Join-Path $env:LOCALAPPDATA "Packages") -Directory -Filter "Claude_*" -ErrorAction SilentlyContinue | ForEach-Object { $targets += (Join-Path $_.FullName "LocalCache\Roaming\Claude") }
  Get-ChildItem (Join-Path $env:LOCALAPPDATA "Claude-Data") -Directory -Filter "claude_*" -ErrorAction SilentlyContinue | ForEach-Object { $targets += $_.FullName }
  foreach ($t in $targets) {
    New-Item -ItemType Directory -Force -Path $t | Out-Null
    $cfg = Join-Path $t "claude_desktop_config.json"
    $obj = [pscustomobject]@{}
    if (Test-Path $cfg) {
      Copy-Item $cfg "$cfg.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
      $raw = Get-Content $cfg -Raw
      try { if ($raw.Trim()) { $obj = $raw | ConvertFrom-Json } } catch { Write-Host "  config lama rusak, dibuat baru (cadangan disimpan)" }
    }
    if (-not $obj.PSObject.Properties["mcpServers"]) { $obj | Add-Member -NotePropertyName mcpServers -NotePropertyValue ([pscustomobject]@{}) }
    if ($obj.mcpServers.PSObject.Properties["flow"]) { $obj.mcpServers.PSObject.Properties.Remove("flow") }
    $obj.mcpServers | Add-Member -NotePropertyName flow -NotePropertyValue $entry
    [IO.File]::WriteAllText($cfg, ($obj | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))
    Ok "flow terdaftar di $cfg"
  }

  # ---------------------------------------------------------------- 5
  Step "7. Shortcut di Desktop"
  $desk = [Environment]::GetFolderPath("Desktop")
  Copy-Item (Join-Path $RepoDir "tools\4-PEKERJA-PRODUKSI.cmd") (Join-Path $desk "4-PEKERJA-PRODUKSI.cmd") -Force
  Copy-Item (Join-Path $RepoDir "vps\UPDATE-STUDIO.cmd") (Join-Path $desk "UPDATE-STUDIO.cmd") -Force
  Copy-Item (Join-Path $RepoDir "vps\TAMBAH-AKUN-FLOW.cmd") (Join-Path $desk "TAMBAH-AKUN-FLOW.cmd") -Force
  Ok "4-PEKERJA-PRODUKSI.cmd, UPDATE-STUDIO.cmd, TAMBAH-AKUN-FLOW.cmd ada di Desktop"

  # ---------------------------------------------------------------- 6
  Step "8. Login akun Google Flow (akun utama 'main')"
  Write-Host "Jendela Chrome khusus akan terbuka. Login akun Google-mu SENDIRI, buka Google Flow / FlowByPak,"
  Write-Host "buat atau buka satu proyek, lalu biarkan jendelanya terbuka. Tutup jendela itu kalau sudah selesai login."
  $jawab = Read-Host "Login Flow sekarang? (y/n)"
  if ($jawab -eq "y") { Push-Location $FlowDir; npm run login; Pop-Location }

  Step "SELESAI"
  Write-Host "Semua terpasang. Langkah terakhir:" -ForegroundColor Green
  Write-Host "  1. Buka Claude desktop, login, keluar (Quit) lalu buka lagi supaya server 'flow' terbaca."
  Write-Host "  2. Di Claude desktop: menu + -> Add folder -> pilih C:\StudioCerita dan folder Downloads."
  Write-Host "  3. Klik dua kali 4-PEKERJA-PRODUKSI.cmd di Desktop (pertama kali minta token GitHub, disimpan di VPS saja)."
  Write-Host "  4. Kembali ke chat Claude dan bilang 'VPS sudah terpasang'."
} catch {
  Write-Host ""; Write-Host "GAGAL: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Log lengkap: $Log  (kirim screenshot pesan ini ke Claude)"
} finally {
  Stop-Transcript | Out-Null
  Read-Host "Tekan Enter untuk menutup"
}
