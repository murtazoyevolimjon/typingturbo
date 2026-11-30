import { createApp, lanAddresses } from './app.js';

const PORT = Number(process.env.PORT) || 3000;

createApp()
  .listen(PORT)
  .then(() => {
    console.log('\n  Turbo Qurt ishga tushdi\n');
    console.log(`  Shu kompyuterda:   http://localhost:${PORT}`);
    for (const ip of lanAddresses()) console.log(`  O'quvchilar uchun: http://${ip}:${PORT}`);
    console.log('');
  })
  .catch((err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n  Port ${PORT} band: Turbo Qurt allaqachon ishlab turgan bo'lishi mumkin (http://localhost:${PORT} ni oching).`);
      console.error(`  Boshqa portda ochish: PowerShell'da  $env:PORT=${PORT + 1}; npm start\n`);
    }
    else console.error(err);
    process.exit(1);
  });
