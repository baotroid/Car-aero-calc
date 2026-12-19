# Деплой CarAero

Приложение состоит из двух независимых частей:

1. **Статический клиент** (`dist/`) — размещается на любом статическом хостинге.
2. **Защищённый API** (`dist-server/server.mjs`) — VPS или serverless-функции.

Клиент работает и без API (расчёты локальные), API нужен только для админ-панели и серверного
справочника. API можно также раздавать статику сам (переменная `STATIC_DIR`) — удобно для одного VPS.

---

## 1. Статический клиент

```bash
npm ci
npm run build          # dist/
```

Если API живёт на другом домене, задайте его при сборке:

```bash
VITE_API_BASE_URL=https://api.example.com npm run build
```

`VITE_API_BASE_URL` — публичный адрес, не секрет. Без него клиент обращается к `/api` на том же origin.

### SPA-fallback обязателен

Маршрут `/admin` обслуживается на клиенте, поэтому хостинг должен отдавать `index.html` для
неизвестных путей.

- **Netlify** — `netlify.toml` и `public/_redirects` уже в проекте (`/* /index.html 200`).
- **Vercel** — `vercel.json` в корне (rewrite на `/index.html`, кроме `/api/*`).
- **Cloudflare Pages** — `public/_redirects` попадает в `dist/`.
- **nginx / Apache** — `try_files $uri /index.html;` / `FallbackResource /index.html`.
- **GitHub Pages** — серверного fallback нет; `npm run build:pages` дублирует `dist/index.html` в `dist/404.html` и кладёт `.nojekyll` (см. раздел ниже).

Кэширование: `index.html` — `no-cache`, файлы `assets/*` — `immutable` (у Vite хэш в имени).

### Публикация только статики на GitHub Pages (бесплатно)

В статической сборке работают расчёты, справочник из 152 моделей, фото, темы,
языки и ссылки `#p=` — всё в браузере, без сервера. Админка и серверный поиск по
справочнику требуют API; без него пункт «Админка» скрыт, а `/admin` показывает
пояснение. Серверную часть можно позже развернуть локально (`start-local.cmd`)
или на VPS (разделы 2–3), не пересобирая статику.

Готовый workflow — `.github/workflows/deploy-pages.yml`:

1. Создайте публичный репозиторий на GitHub (для бесплатных Pages репозиторий
   должен быть публичным). Секретов в репозитории нет; `.env`, `dist/`, `data/models.json`
   уже в `.gitignore`.
2. Отправьте ветку (`master` или `main`) — workflow сам соберёт и опубликует сайт:
   `npm ci` → `npm run build:pages` → upload artifact → deploy.
3. В Settings → Pages → Build and deployment → Source: **GitHub Actions**
   (workflow пытается включить это сам через `actions/configure-pages`, но может
   потребоваться ручное подтверждение в настройках репозитория).
4. Адрес: `https://<логин>.github.io/<репозиторий>/`. Пересборка — на каждый push
   в `master`/`main` или вручную через Actions → Run workflow.

Что делает `npm run build:pages`: обычный `npm run build` (`tsc --noEmit && vite build`)
плюс `scripts/prepare-pages.mjs` — копия `index.html` в `404.html` (SPA-fallback для
`/repo/admin` и других неизвестных путей) и пустой `.nojekyll`.

Особенности GitHub Pages: нет настройки заголовков кэша (страницы обновляются
с задержкой до ~10 минут), мягкий лимит трафика 100 ГБ/мес, исходники должны быть
публичными. Если нужны заголовки кэша/безопасности, приватный репозиторий или свой
домен без CNAME — та же статика без изменений работает на Cloudflare Pages
(`public/_redirects` уже в проекте).

Ссылка `#p=` работает от текущего адреса: на GitHub Pages она получится вида
`https://<логин>.github.io/<репозиторий>/#p=…` и открывается у любого получателя.

> Если позже подключить API на другом домене (`VITE_API_BASE_URL=https://api.example.com npm run build`):
> добавьте точный origin статики в `ALLOWED_ORIGINS`, держите API на HTTPS — cookie
> сессии `Secure` + `SameSite=Strict`; при разных сайтах (`*.github.io` и `api.example.com`)
> браузер не отправит Strict-cookie, поэтому админка с внешнего API работает только
> на том же сайте (например, `aero.example.com` + `api.aero.example.com` за одним прокси).

### Фото автомобилей и CSP хостинга

На шаге 2 используются только заранее сопоставленные фото (`src/data/vehicleEvidence.ts`).
Для внешних изображений Wikimedia разрешите `https://upload.wikimedia.org` в `img-src`;
сетевой поиск по Wikipedia больше не используется. Если фото нет или файл не загружается,
интерфейс оставляет эмблему и пояснение — расчёт от фото не зависит.

---

## 2. API на VPS

Требования: Node.js ≥ 20, 256 МБ RAM достаточно для справочника на тысячи записей.

```bash
git clone <repo> /opt/caraero && cd /opt/caraero
npm ci
npm run seed:presets                 # data/models.seed.json → первичная «база»
npm run hash-password -- "надёжный-пароль-админа"
npm run build:server                 # dist-server/server.mjs
```

`/etc/caraero/api.env` (права `600`, владелец сервисного пользователя):

```ini
NODE_ENV=production
PORT=8787
HOST=127.0.0.1
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=scrypt$<salt>$<key>
SESSION_SECRET=<32+ случайных символа>
SESSION_TTL_MINUTES=120
ALLOWED_ORIGINS=https://aero.example.com
COOKIE_SECURE=true
# За API стоит nginx/Caddy: берём адрес клиента из X-Forwarded-For.
TRUST_PROXY=true
DATA_FILE=/var/lib/caraero/models.json
SEED_FILE=/opt/caraero/data/models.seed.json
# STATIC_DIR=/opt/caraero/dist          # если API раздаёт статику сам
```

Секрет сессии:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Адрес прослушивания

`HOST` по умолчанию `127.0.0.1`: API доступно только с самой машины, а наружу его выдаёт nginx
из раздела ниже. Не ставьте `HOST=0.0.0.0` на сервере с публичным IP без TLS и файрвола: при
`COOKIE_SECURE=true` браузер не отправит cookie по открытому HTTP, и вход в админку будет молча
не срабатывать.

Если API стоит за прокси, включите `TRUST_PROXY=true`, иначе все клиенты будут выглядеть одним
адресом (адрес прокси), а ограничение попыток входа станет общим для всех. При прямой привязке к
сети оставляйте `TRUST_PROXY=false`: иначе клиент подменит IP заголовком `X-Forwarded-For` и обойдёт
лимит — это проверяется тестом `tests/login-limiter.test.ts`.

Локальный доступ с телефона или планшета (та же сеть, без интернета):

```bash
HOST=0.0.0.0 STATIC_DIR=./dist node --env-file=.env dist-server/server.mjs
# в логе появятся адреса вида http://192.168.1.5:8787/
```

Для обычной локальной проверки по HTTP в `.env` нужны `NODE_ENV=development` и
`COOKIE_SECURE=false`. В Windows то же самое делает `start-local.cmd lan`. Если клиент открыт по
адресу в локальной сети, а API — на другом (например, статика из интернета), добавьте адрес клиента
в `ALLOWED_ORIGINS`, иначе браузер заблокирует запросы CORS.

### systemd

Готовый юнит — `deploy/caraero-api.service`:

```bash
sudo cp deploy/caraero-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now caraero-api
systemctl status caraero-api --no-pager
journalctl -u caraero-api -n 50 --no-pager
```

### nginx + TLS

Готовый конфиг — `deploy/nginx-caraero.conf` (два варианта: только `/api` либо всё приложение на
одном домене). Минимум:

```nginx
server {
  listen 443 ssl http2;
  server_name aero.example.com;
  root /opt/caraero/dist;

  location /api/ {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
  }

  location / { try_files $uri /index.html; }
}
```

Обязательно передавайте `X-Forwarded-Proto: https`, иначе Express не увидит HTTPS
(при `trust proxy` заголовок учитывается).

```bash
sudo certbot --nginx -d aero.example.com
sudo ufw allow 80,443/tcp
```

---

## 3. Проверка после деплоя

```bash
# 1. API живо
curl -s https://aero.example.com/api/health
# → {"status":"ok","time":"…"}

# 2. Заголовки безопасности
curl -sI https://aero.example.com/api/health | grep -Ei 'content-security|x-frame|nosniff|referrer'

# 3. CORS: свой origin разрешён, чужой — нет
curl -sI -H 'Origin: https://aero.example.com' https://aero.example.com/api/health | grep -i access-control

# 4. Публичный справочник
curl -s 'https://aero.example.com/api/models/search?q=camry' | head -c 300

# 5. Админка закрыта без сессии
curl -s -o /dev/null -w '%{http_code}\n' https://aero.example.com/api/admin/models   # 401
```

В браузере: открыть `/admin`, войти, отредактировать запись, выйти и убедиться, что вход требуется
снова. Затем пройти расчёт, скачать карточку PNG и открыть ссылку `#p=` в новой вкладке.

Проверка тем и языков: переключить `RU / EN / ES` и солнце/луну в шапке — выбор сохраняется
после перезагрузки; числа меняются на локальный формат (1 560 / 1,560).

Ссылка `#p=` работает относительно текущего адреса. Если клиент открыт по `http://127.0.0.1:8787`
(локальный сервер), такая ссылка откроется только на этой машине — для внешних получателей
нужен публичный домен статики.

---

## 4. Обновление справочника

1. Правки в админке → «Экспорт JSON».
2. Положить файл в `src/data/presets.json` (структура: `{meta, cars}`) и пересобрать клиент.
3. Обновить seed: `npm run seed:presets` (иначе новые инстансы стартуют со старым набором).
4. Убедиться, что в экспорт не попали внутренние заметки: в схеме только публичные поля.

Рабочая «база» `DATA_FILE` — не файл репозитория: бэкапьте её отдельно (например,
`sqlite`/`pg_dump` не нужны, достаточно `cp` + версионирование):

```bash
install -m 600 /var/lib/caraero/models.json /var/backups/caraero/models-$(date +%F).json
```

---

## 5. Ротация секретов

- Пароль: `npm run hash-password -- "новый-пароль"` → заменить `ADMIN_PASSWORD_HASH` → `systemctl restart caraero-api`.
- `SESSION_SECRET`: замена завершает все активные сессии (это ожидаемо).
- Токены сессий живут в памяти: рестарт API = разлогин всех.

---

## 6. Serverless (Vercel / Cloudflare Workers / Lambda)

`createApp()` из `server/app.ts` — обычное Express-приложение, его можно смонтировать как
serverless-функцию (`export default app` для Vercel / `app` в Workers через адаптер). Что учесть:

- `FileModelStore` требует постоянной файловой системы — замените на реализацию `ModelStore`
  поверх KV/Postgres (интерфейс маленький: `list/search/get/create/update/remove/mergeAll/replaceAll/stats`).
- `SessionStore` хранится в памяти инстанса: при нескольких инстансах нужен внешний store
  (Redis/Upstash) или stateless JWT-сессия с коротким TTL.
- Rate limiting при нескольких инстансах — только внешний (например, Upstash Ratelimit).

---

## 7. Чек-лист production

- [ ] `NODE_ENV=production`, `COOKIE_SECURE=true`, HTTPS работает.
- [ ] `HOST=127.0.0.1` либо явно заданный адрес прокси; порт API не открыт в интернет напрямую.
- [ ] `SESSION_SECRET` ≥ 32 случайных символов, не из репозитория.
- [ ] `ADMIN_PASSWORD_HASH` — scrypt, пароль не короче 12 символов, хранится в менеджере паролей.
- [ ] `ALLOWED_ORIGINS` содержит ровно те домены, где опубликован клиент.
- [ ] `.env`, `data/models.json` и логи не попадают в репозиторий и в архив сборки.
- [ ] Бэкап `DATA_FILE` настроен, восстановление проверено.
- [ ] `curl`-проверки из раздела 3 пройдены на боевом домене.
