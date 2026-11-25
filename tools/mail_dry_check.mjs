/**
 * Перевірка листа-заявки БЕЗ відправки: той самий адаптер Payload (nodemailerAdapter) і той самий
 * виклик sendEmail, що в app/(frontend)/api/lead/route.ts, але transport = jsonTransport
 * (лист лише збирається в JSON, у мережу нічого не йде). Ловить поломки API nodemailer після оновлення.
 * Запуск: node tools/mail_dry_check.mjs
 */
import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import nodemailer from 'nodemailer';

const adapterFactory = await nodemailerAdapter({
  defaultFromAddress: 'site@example.com',
  defaultFromName: 'Родоніт Агро — сайт',
  transport: nodemailer.createTransport({ jsonTransport: true }),
  skipVerify: true,
});
const adapter = adapterFactory({ payload: { logger: console } });
const name = 'Тест «Ім’я» <без> ; коментар (дужки)';
const info = await adapter.sendEmail({
  to: 'manager@example.com',
  subject: `Заявка з сайту: ${name}`,
  text: ['Імʼя: ' + name, 'Телефон: +380000000000', '', 'Картка заявки: /admin/collections/leads/0'].join('\n'),
});
const msg = JSON.parse(info.message);
const okTo = msg.to?.length === 1 && msg.to[0].address === 'manager@example.com';
const okEnv = JSON.stringify(info.envelope?.to) === JSON.stringify(['manager@example.com']);
const okSubj = msg.subject === `Заявка з сайту: ${name}`;
console.log(`nodemailer ${(await import('nodemailer/package.json', { with: { type: 'json' } })).default.version}`);
console.log(`${okTo ? '✓' : '✗'} отримувач у заголовку: ${JSON.stringify(msg.to)}`);
console.log(`${okEnv ? '✓' : '✗'} отримувач у конверті: ${JSON.stringify(info.envelope?.to)}`);
console.log(`${okSubj ? '✓' : '✗'} тема збережена дослівно`);
console.log(`${msg.from?.address === 'site@example.com' ? '✓' : '✗'} відправник: ${JSON.stringify(msg.from)}`);
process.exit(okTo && okEnv && okSubj ? 0 : 1);
