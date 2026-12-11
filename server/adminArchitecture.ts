// Technical documentation is intentionally kept out of the public client bundle.
const architecture = {
  ru: {
    title: 'Безопасность и архитектура',
    intro: 'Статика отделена от защищённого API.',
    points: [
      'Фронтенд — статическая сборка; расчёты выполняются локально в браузере, без обязательной БД.',
      'Пароли и проверка прав администратора существуют только на сервере: scrypt-хэш в переменных окружения.',
      'Сессия — HttpOnly + SameSite=Strict cookie, CSRF-токен для изменяющих запросов, rate limiting на логин.',
      'Строгий CORS по списку origin, заголовки безопасности (CSP, X-Frame-Options, nosniff, Referrer-Policy).',
      'Все входные данные админки валидируются схемой (zod), URL фото допускается только https и санитизируется.',
    ],
  },
  en: {
    title: 'Security and architecture',
    intro: 'The static frontend is separated from the protected API.',
    points: [
      'The frontend is a static build; calculations run locally in the browser with no database required.',
      'Passwords and admin authorisation exist only on the server: a scrypt hash in environment variables.',
      'Session — HttpOnly + SameSite=Strict cookie, CSRF token for mutations, rate limiting on login.',
      'Strict CORS allow-list and security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy).',
      'All admin input is validated by a zod schema; photo URLs must be https and are sanitised.',
    ],
  },
  es: {
    title: 'Seguridad y arquitectura',
    intro: 'El frontend estático está separado de la API protegida.',
    points: [
      'El frontend es una compilación estática; los cálculos se ejecutan en el navegador sin base de datos obligatoria.',
      'Las contraseñas y la autorización de administrador existen solo en el servidor: hash scrypt en variables de entorno.',
      'Sesión con cookie HttpOnly + SameSite=Strict, token CSRF para cambios y límite de intentos de inicio de sesión.',
      'CORS estricto por lista de orígenes y cabeceras de seguridad (CSP, X-Frame-Options, nosniff, Referrer-Policy).',
      'Toda entrada del panel se valida con un esquema zod; la URL de la foto debe ser https y se sanea.',
    ],
  },
};

export function getAdminArchitecture(language: unknown) {
  if (language === 'en' || language === 'es') return architecture[language];
  return architecture.ru;
}
