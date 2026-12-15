// Тема до первой отрисовки: сохранённый выбор, иначе системная настройка.
// Отдельный файл, а не инлайн: CSP разрешает только свои скрипты.
try {
  var savedTheme = localStorage.getItem('caraero.theme');
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme =
    savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : prefersDark ? 'dark' : 'light';
} catch (e) {
  /* останется тёмная тема по умолчанию */
}
