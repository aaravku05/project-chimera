@echo off
echo Requesting Administrative Privileges to Open Firewall Ports...
net session >nul 2>&1
if %errorLevel% == 0 (
    echo Administrator privileges confirmed.
    echo Opening TCP Port 8000 for Backend...
    netsh advfirewall firewall set rule name="Chimera Backend (8000)" new edge=yes >nul 2>&1
    if %errorLevel% neq 0 (
        netsh advfirewall firewall add rule name="Chimera Backend (8000)" dir=in action=allow protocol=TCP localport=8000 edge=yes
    )
    echo Opening TCP Port 5173 for Frontend...
    netsh advfirewall firewall set rule name="Chimera Frontend (5173)" new edge=yes >nul 2>&1
    if %errorLevel% neq 0 (
        netsh advfirewall firewall add rule name="Chimera Frontend (5173)" dir=in action=allow protocol=TCP localport=5173 edge=yes
    )
    echo Firewall rules added successfully!
) else (
    echo Failure: Please right-click this script and select "Run as Administrator".
)
pause
