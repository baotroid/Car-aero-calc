# Архитектура CarAero

## Границы и поток данных

```
Пользователь
   │
   ▼
Статический клиент (React, dist/) ─────────────────────────────────┐
   │  ввод параметров                                             │
   ▼                                                              │
src/core (чистое TS-ядро, без DOM и сети)                          │
   ├── air.ts        ρ(T, p)                                        │
   ├── area.ts       A = k_fill·W·H (габариты/фото/вручную)         │
   ├── cd.ts         C_d = clamp(base + ΣΔ, 0.18, 0.75)             │
   ├── forces.ts     F_d, P_d, F_r, F_s, P_wheel, P_req             │
   ├── consumption.ts расход ДВС/EV, доля аэро                      │
   ├── speed.ts      P_avail(v) = v·F(v) → v_max (бисекция)         │
   └── vehicle.ts    валидация + сборка CalcResult                  │
   │                                                               │
   ├── src/data/presets.json  (локальный справочник, офлайн)  ◀─────┤ админ-экспорт
   └── src/state/shareUrl.ts  (параметры → base64url в #p=)          │
                                                                   │
Защищённый API (server/, dist-server/server.mjs) ──────────────────┘
   auth (scrypt, сессии, CSRF) → routes → store (JSON/SQL)
```

Ключевое свойство: расчёт полностью выполняется в браузере. Недоступность API не мешает считать,
админ-панель при этом честно сообщает об ошибке доступа.

## Модули клиента

| Модуль | Ответственность | Побочные эффекты |
|---|---|---|
| `core/*` | физика и валидация | нет (чистые функции, бросают `RangeError`) |
| `core/messages.ts` | коды сообщений и предупреждений | нет |
| `i18n/*` | словари RU/EN/ES, `t()`/`tm()`, локализованные числа | `localStorage`, `document.lang` |
| `theme.tsx` | тёмная/светлая тема | `localStorage`, `data-theme` на `<html>` |
| `data/presets.json` | справочник моделей | нет |
| `api/presets.ts` | поиск, маппинг пресета в `VehicleParams`, сопоставление записи | нет |
| `api/client.ts` | HTTP-клиент админки, CSRF, cookie | сеть |
| `data/vehicleEvidence.ts` | источники по комплектациям и фото с сопоставлением по поколению и году | статические данные, фото с Wikimedia |
| `state/shareUrl.ts` | сериализация параметров в ссылку | `window.location`, `btoa` |
| `components/SearchStep` | поиск локально + подсказки API, иллюстрация | сеть (health/search) |
| `components/ConfirmStep` | ввод, источник данных, фото, навигация по разделам | нет |
| `components/PhotoArea` | оценка миделя по фото (canvas, drag) | файл пользователя, не уходит на сервер |
| `components/ResultStep` | KPI, баланс сил, расход, чувствительность | нет |
| `components/ForceChart` | SVG-графики F(v), P(v) | нет |
| `components/ShareActions` | карточка PNG (canvas), ссылка, текст | clipboard, share API |
| `components/AeroMark` | иллюстрация «автомобиль в потоке» (шапка и первый экран) | нет |
| `components/AreaDiagram` | разрез миделя A для «Методики» | нет |
| `components/AdminPage` | вход, CRUD, импорт/экспорт | сеть |
| `App.tsx` | шаги, hash-ссылки, `/admin`, провайдеры | `history`, `hashchange` |

## Схема данных

`VehicleParams` (СИ) — единственный вход ядра: габариты (м), масса (кг), клиренс (м), `cd` и
`cdOverride` (паспорт/ручной), `cdBaseOverride` (база оценки), `frontalAreaM2` + `areaMode`,
флаги обвеса, `powertrain`/`fuel`, `rollingResistance`, `drivetrainEff`, `engineEff`, `evEff`,
`availablePowerKw` (**на колёсах**), `speedKmh`, `slopeDeg`, `airTempC`, `airPressureKPa`,
`useStandardAir`.

`CalcResult` — итог: `cd` + `cdSource` + `cdEstimate` (разбивка поправок), `areaM2` + `areaMode`,
`rho`, `speedKmh/ms`, `forces{dragN, rollingN, slopeN, totalN, aeroPowerW, wheelPowerW, requiredPowerW}`,
`consumption{iceL100, evKwh100, energyMj100}`, `shares{aeroPct, rollingPct, slopePct}`,
`vmax{solved, speedMs, speedKmh, iterations, residualW, message}`, `sensitivity`, `warnings`.

Серверная запись (`StoredModel`) совпадает с пресетом справочника плюс `updatedAt`; `id` — slug
`марка-модель-год` (латиница, цифры, дефис), при коллизии добавляется суффикс.

## Локализация, темы и внешние данные

- Ядро не содержит текста: предупреждения и ошибки возвращаются как `{ code, params }`
  (`core/messages.ts`), UI подставляет перевод через `tm()`. Поэтому добавление языка не требует
  править физику, а полнота словарей проверяется тестом (`i18n.test.ts`).
- Языки: `ru` (источник истины), `en`, `es`; выбор хранится в `localStorage` (`caraero.locale`),
  числа форматируются через `Intl.NumberFormat`, дата сессии — через локаль браузера.
- Тема: атрибут `data-theme` на `<html>`, значение `caraero.theme` по умолчанию `dark`.
  Все цвета — CSS-переменные (включая цвета иллюстраций, графиков и разреза миделя).
- Источник формы (`manual`, `shared`, `catalog`) хранится отдельно от чисел. Каталожный источник
  включает исходную запись и снимок подставленных значений; при редактировании поля ссылка на документ
  для изменённого числа снимается. Ручная смена идентификации сбрасывает характеристики машины,
  но сохраняет режим поездки. Неподтверждённое имя или год не запускают сетевой поиск фото.
  Для закреплённых фото Wikimedia CSP хостинга должен разрешать `img-src https://upload.wikimedia.org`.
- Ссылка `#p=` собирается из `location.origin + pathname`; для `localhost`/`file://`
  в интерфейсе показывается предупреждение, что она локальная.

## Расчётные решения

- **C_d**: аддитивные поправки с ограничением коридора; клиренс нормируется на эталон кузова,
  поэтому один и тот же «лишний» сантиметр даёт разный ΔC_d у седана и внедорожника.
- **Мидель**: `k_fill` по типу кузова (0.78…0.85); фото-режим восстанавливает масштаб по одному
  известному габариту и всегда помечается предупреждением.
- **Расход EV**: формула даёт Вт·ч/100 км, в интерфейс выводится кВт·ч/100 км (деление на 1000).
- **Расход ICE**: постоянные КПД двигателя и трансмиссии; при `v = 0` возвращается `null`, а не `Infinity`.
- **v_max**: `f(v) = P_avail − v·F(v)` монотонно убывает; бисекция с расширением верхней границы
  до 150 м/с, допуск 1e-6 м/с; при `P_avail ≤ 0` — честный отказ без числа.
- **Единый источник мощности**: `availablePowerKw` — уже мощность на колёсах, КПД трансмиссии
  повторно не применяется (регрессионный тест это фиксирует).

## API-контракты

```
POST /api/auth/login    {username, password}      → 200 {user, csrfToken, expiresAt} + Set-Cookie
                                                  → 400 невалидная схема, 401 неверные данные, 429 лимит
GET  /api/auth/me                                 → 200 {user, csrfToken, expiresAt} | 401
POST /api/auth/logout                             → 204 | 401 | 403 (CSRF)
GET  /api/models/search?q=&limit=                 → 200 {items[]} | 400
GET  /api/models/:id                              → 200 model | 400 | 404
GET  /api/admin/architecture?lang=ru              → 200 {title,intro,points[]} | 401 | 403 (no-store)
GET  /api/admin/models                            → 200 {items[]} | 401 | 403
POST /api/admin/models    {model}                 → 201 model | 400 | 401 | 403
PUT  /api/admin/models/:id {patch}                → 200 model | 400 | 401 | 403 | 404
POST /api/admin/models/:id/verify {verified}      → 200 model | 400 | 401 | 403 | 404
DELETE /api/admin/models/:id                      → 204 | 401 | 403 | 404
GET  /api/admin/export                            → 200 {meta, cars[]} (attachment)
POST /api/admin/import {cars[], mode}             → 200 {imported, total, mode} | 400 | 403
```

Формат ошибок: `{ "error": "сообщение" }`; для валидации — `{ "error", "details": [{path, message}] }`.
Все ответы API — `application/json`, кроме 204.

## Хранилище

- `MemoryModelStore` — для тестов.
- `FileModelStore` — JSON-файл, сериализация изменений через очередь промисов, атомарная запись
  (temp + rename), seed-набор при первом старте.
- Для нескольких инстансов или высокой нагрузки реализуется тот же интерфейс `ModelStore` поверх
  PostgreSQL/KV; маршруты и валидация не меняются.

## Безопасность по слоям

1. Транспорт: HTTPS (HSTS в production), строгий CORS.
2. Аутентификация: scrypt-хэш, сравнение за постоянное время, единый ответ на неудачу, rate limit.
3. Сессия: случайный 32-байтный токен, HttpOnly/SameSite=Strict/Secure, серверный TTL.
4. Авторизация: роль проверяется на сервере для каждого админ-маршрута.
5. CSRF: `X-CSRF-Token` + SameSite cookie.
6. Ввод: zod `.strict()`, диапазоны физических величин, санитизация URL фото (только https).
7. Вывод: CSP без `unsafe-eval`, запрет фреймов, `nosniff`, `no-referrer`, ошибки без стека.
