@echo off
title Create Desktop Shortcut
echo Creating desktop shortcut for Employee Management System...
powershell -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([System.IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), 'OmniWork Employee Management.lnk')); $s.TargetPath = '%~dp0START_HERE.bat'; $s.WorkingDirectory = '%~dp0'; $s.Description = 'Launch Employee Management System & DBMS with AI'; $s.IconLocation = 'shell32.dll,269'; $s.Save()"
echo.
echo Desktop shortcut created successfully!
echo Look for 'OmniWork Employee Management' on your Desktop.
echo.
pause
