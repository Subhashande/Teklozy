$exclude = @('node_modules', '.git', 'dist', '.env', 'teklozy-hackathon-Page.zip', 'teklozy-updated-hackathon-project.zip')
$destination = 'teklozy-updated-hackathon-project.zip'
if (Test-Path $destination) { Remove-Item $destination -Force }

$items = Get-ChildItem -Path . | Where-Object { $exclude -notcontains $_.Name }
Compress-Archive -Path $items.FullName -DestinationPath $destination -CompressionLevel Optimal
$sizeMB = ((Get-Item $destination).Length / 1MB).ToString('F2')
Write-Output "ZIP created: $destination ($sizeMB MB)"
