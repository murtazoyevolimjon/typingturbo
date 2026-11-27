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
    if (err.code === 'EADDRINUSE') console.error(`Port ${PORT} band. Boshqa port: PORT=3001 npm start`);
    else console.error(err);
    process.exit(1);
  });
