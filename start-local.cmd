@echo off
rem Локальный запуск CarAero: API + собранная статика на одном порту.
rem Пароль администратора ниже — демонстрационный (AeroTest-2024).
rem Для реального использования задайте свой: npm run hash-password -- "пароль"
setlocal
cd /d "%~dp0"

if not exist node_modules (
  echo Устанавливаю зависимости...
  call npm install --no-audit --no-fund || exit /b 1
)

if not exist dist\index.html (
  echo Собираю клиент...
  call npm run build || exit /b 1
)

if not exist dist-server\server.mjs (
  echo Собираю API...
  call npm run build:server || exit /b 1
)

if not exist data\models.json (
  call npm run seed:presets
)

set NODE_ENV=development
set PORT=8787
set ADMIN_USERNAME=admin
set ADMIN_PASSWORD_HASH=scrypt$ad54addbb8c56b45217dca3a05e4b4b2$6f8188f3c0ac1b8a8815b7063109bd6a4f88ea17ea75f1e028adc83d6d3c60e0d273e6017bec78a8edc04dddce285242c35f3f37241bd5220139468ef881a4ac
set SESSION_SECRET=local-demo-secret-0123456789abcdef0123456789
set ALLOWED_ORIGINS=http://127.0.0.1:8787,http://localhost:8787
set COOKIE_SECURE=false
set STATIC_DIR=./dist

echo.
echo CarAero: http://127.0.0.1:8787/   (админка: /admin, логин admin / AeroTest-2024)
echo Остановить — Ctrl+C
echo.
start "" http://127.0.0.1:8787/
node dist-server/server.mjs
