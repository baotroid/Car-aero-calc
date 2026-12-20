/**
 * Обезличенная статистика GoatCounter (без cookie).
 *
 * Сам скрипт count.js подключается только на опубликованном сайте (index.html:
 * не на localhost/127.0.0.1). Здесь — отправка события «выполнен расчёт», чтобы
 * в дашборде GoatCounter было видно не только заходы, но и сколько раз считали.
 * Перед передачей никаких введённых пользователем данных не отправляется.
 */
declare global {
  interface Window {
    goatcounter?: {
      count?: (options: { path: string; title?: string; event?: boolean }) => void;
    };
  }
}

export const ANALYTICS_SITE = 'https://baotroid.goatcounter.com';

/** Отметить событие «выполнен расчёт». Локально или без счётчика — тихо ничего не делает. */
export function trackCalculation(): void {
  try {
    window.goatcounter?.count?.({ path: 'calculation', title: 'Расчёт выполнен', event: true });
  } catch {
    /* счётчик не должен ломать приложение */
  }
}
