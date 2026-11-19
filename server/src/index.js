import config from './config.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(
    `Meridiem API listening on http://localhost:${config.port} (${config.nodeEnv})`,
  );
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${config.port} is already in use. Is another server still running?`,
    );
  } else {
    console.error(error);
  }
  process.exit(1);
});

// Close cleanly on Ctrl+C or when a host stops the process. The timer is a
// safety net so a stuck connection cannot keep the process alive forever.
function shutdown(signal) {
  console.log(`\n${signal} received, shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
