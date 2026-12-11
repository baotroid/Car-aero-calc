import { assertProductionReady, loadConfig } from './config';
import { createApp } from './app';
import { networkInterfaces } from 'node:os';

const config = loadConfig();
const problems = assertProductionReady(config);

if (problems.length > 0) {
  if (config.nodeEnv === 'production') {
    console.error('Не удалось запустить API:');
    for (const problem of problems) console.error(`  • ${problem}`);
    process.exit(1);
  }
  console.warn('Проблемы конфигурации (в development сервер продолжает работу):');
  for (const problem of problems) console.warn(`  • ${problem}`);
}

if (config.adminPasswordHash.startsWith('plain:')) {
  console.warn('⚠ Пароль администратора хранится в открытом виде. Допустимо только локально: npm run hash-password');
}

const { app, sessions } = createApp({ config });

const wildcard = config.host === '0.0.0.0' || config.host === '::';
const server = app.listen(config.port, config.host, () => {
  console.log(`CarAero API слушает ${config.host}:${config.port} (${config.nodeEnv})`);
  if (wildcard) console.log(`  • на этом компьютере: http://127.0.0.1:${config.port}/`);
  console.log(`  • данные: ${config.dataFile}`);
  console.log(`  • CORS: ${config.allowedOrigins.length ? config.allowedOrigins.join(', ') : 'только same-origin'}`);
  console.log(`  • статика: ${config.staticDir ?? 'не раздаётся (используйте статический хостинг)'}`);
  if (wildcard) {
    for (const [name, list] of Object.entries(networkInterfaces())) {
      for (const item of list ?? []) {
        if (item.family === 'IPv4' && !item.internal) {
          console.log(`  • в локальной сети: http://${item.address}:${config.port}/ (${name})`);
        }
      }
    }
  }
});

// Понятное сообщение вместо стека: порт занят, адрес не принадлежит машине и т.п.
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Порт ${config.port} уже занят. Остановите другой экземпляр или задайте другой PORT.`);
  } else if (error.code === 'EADDRNOTAVAIL' || error.code === 'ENOTFOUND') {
    console.error(`Не удалось привязаться к ${config.host}: такого адреса нет на этом компьютере.`);
  } else {
    console.error(`Не удалось запустить API на ${config.host}:${config.port}: ${error.message}`);
  }
  process.exit(1);
});

const shutdown = (signal: string) => {
  console.log(`\n${signal}: останавливаем API…`);
  sessions.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
