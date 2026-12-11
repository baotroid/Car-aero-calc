# Как оценивать C_d без заводского значения: седаны и SUV

**Решение: не включать модель по пропорциям в приложение.** Заводское значение для совпадающей версии, затем ручное значение; при отсутствии обоих — типовой сценарий по кузову, не прогноз. Постоянная поправка выиграла на новых кузовах, но её величину не следует переносить на весь парк по этой небольшой целевой выборке.

## Проверка

В выборке 9 седанов и 9 кроссоверов/SUV, одна запись на модельное семейство. Это не выборка рамных внедорожников/пикапов (`offroad`) и не случайная выборка автопарка. Сравнивались исходная база кузова (0,310 для седана и 0,370 для SUV), база плюс подбираемый постоянный сдвиг и та же база плюс сдвиг и гребневая регрессия по L/H и W/H. Для каждой строки исключали всё её модельное семейство, включая C_d; параметры обучали заново. В таблице — MAE (средняя абсолютная ошибка C_d; меньше лучше). Расчёт использует тот же код, что и первичная валидация CarAero; прогнозы приведены для всех контрольных точек, без фильтра применимости, и не являются рабочими прогнозами приложения.

| Выборка и способ обучения | Групп | Исходная база | База + постоянная поправка | База + поправка по пропорциям |
|---|---:|---:|---:|---:|
| Седаны, отдельно | 9 | 0,05667 | **0,02575** | 0,03206 |
| SUV, отдельно | 9 | 0,06467 | **0,03217** | 0,03286 |
| Седаны + SUV, общая модель | 18 | 0,06067 | **0,02843** | 0,03021 |
| Седаны + SUV, исключение целых автогрупп | 5 | 0,05913 | **0,02931** | 0,02994 |
| Только записи с явно оговорённой шириной без зеркал | 6 | 0,06333 | **0,03333** | 0,04512 |
| Исходная калибровка + новые кузова | 28 | 0,04804 | 0,02732 | **0,02611** |
| Исходная калибровка | 10 | 0,02530 | **0,01322** | 0,01415 |

На новых кузовах геометрия уступила постоянной поправке и при раздельном, и при совместном обучении. После добавления прежней выборки геометрия оказалась лучше поправки на 4,44% — меньше порога 5%; при этом MAE строк с разными тестовыми выборками напрямую сравнивать нельзя. В проверке по автогруппам каждая группа имеет один вес в обучении и MAE; Volkswagen Group включает Audi, Porsche и VW, Hyundai Motor Group — Hyundai и Kia. Это проверка чувствительности, не дополнительная независимая выборка. В строгом поднаборе 1 седан и 5 SUV — это не отдельная оценка для седанов.

У большинства выбранных машин C_d ниже исходной базы, поэтому подгонка одного сдвига уже даёт большой выигрыш. Выборка смещена к моделям с доступными документами и включает несколько марок одного автоконцерна. Заводские условия измерений не унифицированы. Сходные L/H и W/H не описывают задний скат, днище, шины и вентиляционные заслонки. Перед изменением типовых значений нужны отдельные проверочные выборки, сбалансированные по кузову, классу, силовой установке и производителю.

Воспроизведение из корня проекта после установки зависимостей: `npx tsx scripts/evaluate-shape-body-types.ts`. [Исходные данные и ссылки](../scripts/shape-body-types.json). Первичный контроль Toyota Yaris/VW Golf в расширенную калибровку не включён.

## Расчёты по автомобилям

Ниже — прогнозы общей модели седанов и SUV, каждый раз без семейства из этой строки. † В исходной таблице ширина обозначена как габаритная или ширина кузова без явной оговорки о зеркалах; запись исключена из строгой проверки. Дюймы переведены в мм множителем 25,4, без повышения точности источника. *C_d* в первом числовом столбце опубликован производителем; ссылки на доп. документы о размерах — в JSON.

| Версия (заводской источник) | Кузов | Д × Ш × В, мм | Заводской C_d | База + постоянная поправка | База + поправка по пропорциям |
|---|---|---|---:|---:|---:|
| [Nissan Sentra S (US, MY2026)](https://usa.nissannews.com/en-US/releases/2026-nissan-sentra-press-kit) † | Седан | 4656 × 1816 × 1450 | 0,2680 | 0,2518 | 0,2563 |
| [Nissan Altima 2.5 SV (US, MY2018)](https://usa.nissannews.com/en-US/releases/us-2018-nissan-altima-specifications) † | Седан | 4874 × 1829 × 1468 | 0,2650 | 0,2519 | 0,2533 |
| [Volkswagen Jetta 1.4T (US, MY2019)](https://media.vw.com/assets/documents/original/8684-2019VolkswagenJettaTechnicalSpecifications.pdf) † | Седан | 4702 × 1799 × 1458 | 0,2700 | 0,2516 | 0,2530 |
| [Lexus ES 300h 160 kW (UK, 2024)](https://media.lexus.co.uk/wp-content/uploads/sites/3/pdf/240206-ES-Press-Pack.pdf) † | Седан | 4975 × 1865 × 1445 | 0,2600 | 0,2522 | 0,2595 |
| [Audi A4 30 TDI 100 kW S tronic (DE, 2019)](https://media.audi.com/is/content/audi/nemo/ee/Mudelikataloogid/tehniline_info/Tehniline%20info%20A4%20Limousine_1.pdf) | Седан | 4762 × 1847 × 1431 | 0,2500 | 0,2528 | 0,2632 |
| [BMW 520i G30 LCI 135 kW (May 2020)](https://www.drive.gr/sites/default/files/node-files/attachments/news/2020/05/The_new_BMW_5_Series_Sedan_Specifications.pdf) † | Седан | 4963 × 1868 × 1479 | 0,2300 | 0,2540 | 0,2599 |
| [BMW M3 Competition Sedan M xDrive (May 2021)](https://www.motorshow.me/uploadImages/GalleryDocs/Doc7649.pdf) † | Седан | 4794 × 1903 × 1434 | 0,3400 | 0,2475 | 0,2434 |
| [BMW i7 xDrive60 400 kW (April 2022)](https://www.invelt.com/UserFiles/File/1669723243Nov-BMW-ady-7-Technick-daje-.PDF) † | Седан | 5391 × 1950 × 1544 | 0,2400 | 0,2534 | 0,2582 |
| [Hyundai IONIQ 6 DYNAMIQ RWD 168 kW (AU, 2023)](https://www.hyundai.com/au/en/news/press-room/ioniq-6-prophecy-realised) † | Седан | 4855 × 1880 × 1495 | 0,2170 | 0,2548 | 0,2611 |
| [Audi Q4 e-tron 35 125 kW (DE, 2021)](https://media.audi.com/is/content/audi/nemo/ee/Mudelikataloogid/tehniline_info/Tehniline_info_Q4_e-tron.pdf) | SUV | 4588 × 1865 × 1632 | 0,2800 | 0,3146 | 0,3099 |
| [Porsche Macan 4 Electric (DE, 2024)](https://newsroom.porsche.com/dam/jcr:62d2acd3-1245-45a7-ab4c-86388a44e0fd/pag-macan-4-electric-td-en.pdf) | SUV | 4784 × 1938 × 1622 | 0,2500 | 0,3164 | 0,3174 |
| [Audi RS Q3 TFSI (DE, 2022; not Sportback)](https://uploads.audi-mediacenter.com/system/production/car_motorizations/26/file_en/fc0d762d53ae0fe9dea53b8e100d016491f25ed8/eTD_Audi_RS_Q3_TFSI_221104.pdf?1698933681=&disposition=attachment) | SUV | 4506 × 1851 × 1602 | 0,3500 | 0,3105 | 0,3032 |
| [Audi Q5 Sportback 45 TFSI 195 kW (DE, 2020)](https://media.audi.com/is/content/audi/nemo/ee/Mudelikataloogid/tehniline_info/Tehniline_info_Q5%20Sportback.pdf) | SUV | 4689 × 1893 × 1660 | 0,3100 | 0,3128 | 0,3053 |
| [Porsche Cayenne V6 Turbo 250 kW (EU)](https://newsroom.porsche.com/dam/jcr:a7b7aa00-be73-4e93-b87c-6bf6cedf0313/PAG_Cayenne_TD_EN.pdf) | SUV | 4918 × 1983 × 1696 | 0,3400 | 0,3111 | 0,3064 |
| [Kia EV9 Light RWD (US, MY2024)](https://www.kiamedia.com/us/en/media/pressreleases/21253/all-new-2024-kia-ev9-starts-at-549001) † | SUV | 5010 × 1980 × 1750 | 0,2800 | 0,3146 | 0,3073 |
| [Hyundai IONIQ 5 DYNAMIQ 2WD 160 kW (AU, 2022)](https://www.hyundai.com/content/dam/hyundai/au/en/models/ioniq5/images/IONIQ5_Spec-Table_July_2022.pdf) † | SUV | 4635 × 1890 × 1605 | 0,2880 | 0,3141 | 0,3128 |
| [Nissan Ariya Engage FWD (US, MY2025)](https://usa.nissannews.com/en-US/releases/2025-ariya-press-kit) † | SUV | 4646 × 1900 × 1661 | 0,3000 | 0,3134 | 0,3078 |
| [Lexus NX 350h, 18-inch wheels, non-F Sport (CA, MY2026)](https://toyotacanada.scene7.com/is/content/toyotacanada/2026%20Lexus%20NX%20specifications%20ENpdf?bfc=off&cdh=attachment) † | SUV | 4660 × 1865 × 1680 | 0,3500 | 0,3105 | 0,2915 |
