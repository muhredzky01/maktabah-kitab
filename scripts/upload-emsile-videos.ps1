param(
  [Parameter(Mandatory = $true)]
  [string]$SourceDirectory
)

$ErrorActionPreference = "Stop"
$recordings = @(
  "20.02.25",
  "20.04.41",
  "20.09.56",
  "20.23.02",
  "20.23.03",
  "20.23.021",
  "20.23.022",
  "20.23.024"
)

if (-not (Test-Path -LiteralPath $SourceDirectory -PathType Container)) {
  throw "Folder video tidak ditemukan: $SourceDirectory"
}

$files = @()
foreach ($timestamp in $recordings) {
  $matches = @(Get-ChildItem -LiteralPath $SourceDirectory -File -Filter "*WhatsApp Video 2026-10-27 at $timestamp.mp4")
  if ($matches.Count -ne 1) {
    throw "Diperlukan tepat satu video untuk nama waktu $timestamp; ditemukan $($matches.Count)."
  }
  $files += $matches[0]
}

$totalBytes = ($files | Measure-Object -Property Length -Sum).Sum
if ($totalBytes -ne 250986628) {
  throw "Ukuran total video berubah: $totalBytes byte; diharapkan 250986628 byte."
}

for ($index = 0; $index -lt $files.Count; $index++) {
  $lessonNumber = $index + 1
  $objectKey = "videos/emsile-{0:D2}.mp4" -f $lessonNumber
  Write-Output "Mengunggah Pelajaran $lessonNumber ke $objectKey"
  & npx.cmd --yes wrangler@latest r2 object put "maktabah-emsile-videos/$objectKey" --file $files[$index].FullName --content-type "video/mp4" --remote
  if ($LASTEXITCODE -ne 0) {
    throw "Unggah gagal untuk $($files[$index].Name)."
  }
}
