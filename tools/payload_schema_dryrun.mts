// Сухий прогін схеми Payload (ЛИШЕ ЧИТАННЯ): що drizzle push хотів би змінити в базі під поточний код.
// apply() НЕ викликається. Push у Payload вимкнено (PAYLOAD_DB_PUSH=off ставить обгортка до імпорту конфіга).
// Запуск з теки проєкту: pwsh with-dummy-blob.ps1 npx tsx --env-file=.env.local <цей файл>
if (process.env.PAYLOAD_DB_PUSH !== 'off') { console.error('STOP: PAYLOAD_DB_PUSH не off'); process.exit(2) }
const { getPayload } = await import('payload')
const config = (await import('../payload.config.ts')).default
const payload = await getPayload({ config })
const a: any = payload.db
console.error('schemaName =', a.schemaName ?? '(public)')
const { pushSchema } = a.requireDrizzleKit()
const { extensions = {}, tablesFilter } = a
const res = await pushSchema(a.schema, a.drizzle, a.schemaName ? [a.schemaName] : undefined, tablesFilter, extensions.postgis ? ['postgis'] : undefined)
console.log(JSON.stringify({ hasDataLoss: res.hasDataLoss, warnings: res.warnings, statements: res.statementsToExecute }, null, 2))
process.exit(0)
