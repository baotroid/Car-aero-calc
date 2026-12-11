import { assertProductionReady, loadConfig } from './config';
import { createApp } from './app';

const config = loadConfig();
const problems = assertProductionReady(config);

if (problems.length > 0) {
  console.error('Не удалось запустить API:');
  for (const problem of problems) console.error(`  • ${problem}`);
  if (config.nodeEnv === 'production') process.exit(1);
}

if (config.adminPasswordHash.startsWith('plain:')) {
  console.warn('⚠ Пароль администратора хранится в открытом виде. Допустимо только локально: npm run hash-password');
}

const { app, sessions } = createApp({ config });

const server = app.listen(config.port, () => {
  console.log(`CarAero API слушает http://127.0.0.1:${config.port} (${config.nodeEnv})`);
  console.log(`  • данные: ${config.dataFile}`);
  console.log(`  • CORS: ${config.allowedOrigins.length ? config.allowedOrigins.join(', ') : 'только same-origin'}`);
  console.log(`  • статика: ${config.staticDir ?? 'не раздаётся (используйте статический хостинг)'}`);
});

const shutdown = (signal: string) => {
  console.log(`\n${signal}: останавливаем API…`);
  sessions.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
