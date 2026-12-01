@echo off
setlocal
set "ISLAND_TOOL=%~dp0decode-local-maps.py"
powershell.exe -NoProfile -STA -Command "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Windows.Forms; $zip=New-Object Windows.Forms.OpenFileDialog; $zip.Title='Select existing Lineage-local-maps.zip'; $zip.Filter='ZIP|*.zip'; if($zip.ShowDialog() -ne 'OK'){exit 1}; $viewer=New-Object Windows.Forms.OpenFileDialog; $viewer.Title='Select installed L1MapViewer executable'; $viewer.Filter='Executable|*.exe'; if($viewer.ShowDialog() -ne 'OK'){exit 1}; $out=Join-Path ([Environment]::GetFolderPath('Desktop')) ('Lineage-island-'+[Guid]::NewGuid().ToString('N').Substring(0,8)); & py.exe -3 $env:ISLAND_TOOL $zip.FileName $out --viewer $viewer.FileName --island; $code=$LASTEXITCODE; if(Test-Path -LiteralPath $out){Invoke-Item -LiteralPath $out}; exit $code"
echo Exit code: %errorlevel%
pause
