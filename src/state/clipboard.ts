/**
 * Копирование текста в буфер обмена с запасным путём.
 *
 * 1. Современный `navigator.clipboard.writeText` — работает в HTTPS/localhost,
 *    но браузер отклоняет его, если вкладка/окно не в фокусе («Document is not focused»)
 *    или нет разрешения на буфер (встроенные браузеры, панели предпросмотра).
 * 2. Запасной путь — выделить текст в поле и вызвать `document.execCommand('copy')`:
 *    он разрешён из обработчика клика и не зависит от фокуса окна.
 *
 * Возвращает true, если текст реально скопирован.
 */
export async function copyToClipboard(getField: () => HTMLTextAreaElement | null): Promise<boolean> {
  const field = getField();
  if (!field) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(field.value);
      return true;
    }
  } catch {
    /* Пробуем запасной путь ниже. */
  }
  try {
    field.focus();
    field.select();
    return typeof document !== 'undefined' && typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    return false;
  }
}
