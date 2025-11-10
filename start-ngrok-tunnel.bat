@echo off
echo ================================
echo   NGROK TUNNEL STARTER
echo ================================
echo.

REM Check if ngrok is in PATH or current directory
where ngrok >nul 2>&1
if %errorlevel% equ 0 (
    echo Found ngrok in PATH
    ngrok http 8000
    goto :end
)

REM Check common download locations
if exist "%USERPROFILE%\Downloads\ngrok.exe" (
    echo Found ngrok in Downloads folder
    "%USERPROFILE%\Downloads\ngrok.exe" http 8000
    goto :end
)

if exist "%USERPROFILE%\ngrok\ngrok.exe" (
    echo Found ngrok in user ngrok folder
    "%USERPROFILE%\ngrok\ngrok.exe" http 8000
    goto :end
)

if exist "ngrok.exe" (
    echo Found ngrok in current directory
    ngrok.exe http 8000
    goto :end
)

echo ================================
echo ERROR: Cannot find ngrok.exe
echo ================================
echo.
echo Please download ngrok from: https://ngrok.com/download
echo Extract ngrok.exe to one of these locations:
echo   - %USERPROFILE%\Downloads\
echo   - %USERPROFILE%\ngrok\
echo   - Current directory
echo.
echo Or add ngrok to your PATH
echo.
pause

:end

