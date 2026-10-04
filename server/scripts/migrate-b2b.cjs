// Pokreni iz glavnog foldera projekta: node server/scripts/migrate-b2b.cjs
// Za podkategorije: node server/scripts/migrate-b2b.cjs --subcategories
// Cita server/.env i izvrsava samo prilozeno dodavanje cetiri B2B tabele.
// Ne pokrece backend i ne cita ostale aplikacione tajne.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');
const dotenv = require('dotenv');

const TABLES = ['b2b_accounts', 'b2b_product_rules', 'b2b_invitations', 'b2b_order_details'];
const BASE_TABLES = ['users', 'product', 'orders'];

async function ask(question) {
  if (!process.stdin.isTTY) {
    throw new Error('Pokreni skriptu rucno u terminalu Visual Studio Code.');
  }
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

async function run({
  serverDir = path.resolve(__dirname, '..'),
  checkOnly = false,
  migration = "b2b",
  connect = (options) => require('mysql2/promise').createConnection(options),
  prompt = ask,
  log = console.log,
} = {}) {
  if (!['b2b', 'subcategories'].includes(migration)) throw new Error('Nepoznata migracija.');
  const subcategories = migration === 'subcategories';
  const tableNames = subcategories ? ['product_subcategories', 'product_subcategory_map'] : TABLES;
  const baseTables = subcategories ? ['product', 'product_categories', 'product_category_map'] : BASE_TABLES;
  const fileName = subcategories ? '2026-10-04-add-product-subcategories.sql' : '2026-10-03-add-b2b.sql';
  const envPath = path.join(serverDir, '.env');
  if (!fs.existsSync(envPath)) {
    throw new Error('Nedostaje server/.env. U njega unesi podatke postojece Aiven baze.');
  }
  // Uvek koristi ovaj .env, nezavisno od trenutnog foldera terminala.
  const env = dotenv.parse(fs.readFileSync(envPath));
  for (const key of ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']) {
    if (!env[key] || !env[key].trim()) throw new Error(`Nedostaje ${key} u server/.env.`);
  }
  const port = Number(env.DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT mora biti broj porta iz Aiven podataka za povezivanje.');
  }
  const caPath = path.resolve(serverDir, env.DB_SSL_CA_FILE || 'ca.pem');
  if (!fs.existsSync(caPath)) {
    throw new Error('Nedostaje CA sertifikat. Na Aivenu preuzmi CA Certificate i sacuvaj ga kao server/ca.pem.');
  }
  const sqlPath = path.resolve(serverDir, '../db/migrations', fileName);
  if (!fs.existsSync(sqlPath)) throw new Error(`Nedostaje db/migrations/${fileName} iz ZIP-a.`);
  const statements = fs.readFileSync(sqlPath, 'utf8').replace(/^\s*--.*$/gm, '')
    .split(';').map((sql) => sql.trim()).filter(Boolean);
  if (statements.length !== tableNames.length || statements.some((sql, i) =>
    !new RegExp(`^CREATE TABLE IF NOT EXISTS ${tableNames[i]}\\s*\\(`, 'i').test(sql))) {
    throw new Error('SQL fajl nije ocekivana migracija. Koristi originalni fajl iz ZIP-a.');
  }

  let connection;
  let started = false;
  try {
    connection = await connect({
      host: env.DB_HOST.trim(), port, user: env.DB_USER.trim(),
      password: env.DB_PASSWORD, database: env.DB_NAME.trim(),
      ssl: { ca: fs.readFileSync(caPath), rejectUnauthorized: true, verifyIdentity: true },
      multipleStatements: false, connectTimeout: 15000,
    });
    const query = (sql, values = []) => connection.query({ sql, timeout: 30000 }, values);
    const [databaseRows] = await query('SELECT DATABASE() AS database_name');
    const database = databaseRows[0]?.database_name;
    if (database !== env.DB_NAME.trim()) throw new Error('Povezana baza ne odgovara DB_NAME iz server/.env.');
    const [tlsRows] = await query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    if (!tlsRows[0]?.Value) throw new Error('Nije uspostavljena SSL veza. Migracija je prekinuta.');
    const [baseRows] = await query(
      'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?, ?, ?)', baseTables);
    const missing = baseTables.filter((table) => !baseRows.some((row) => row.name === table));
    if (missing.length) throw new Error(`U izabranoj bazi nedostaju postojece tabele: ${missing.join(', ')}. Proveri DB_NAME.`);
    log(`Povezano sa: ${env.DB_HOST.trim()}:${port}`);
    log(`Baza: ${database}`);
    const getB2bTables = async () => {
      const [rows] = await query(
        `SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${tableNames.map(() => '?').join(', ')})`, tableNames);
      return tableNames.filter((table) => rows.some((row) => row.name === table));
    };
    if (checkOnly) {
      const tables = await getB2bTables();
      log(`Provera zavrsena. ${subcategories ? "Podkategorije" : "B2B tabele"}: ${tables.length}/${tableNames.length}. Baza nije menjana.`);
      return false;
    }
    log(subcategories ? 'Proveri da je ovo baza tvog live sajta. Skripta dodaje dve tabele podkategorija.' : 'Proveri da je ovo baza tvog live sajta. Skripta dodaje cetiri B2B tabele.');
    const confirmation = await prompt(`Za pokretanje upisi ime baze (${database}): `);
    if (confirmation.trim() !== database) {
      log('Prekinuto. Baza nije menjana.');
      return false;
    }
    started = true;
    for (let i = 0; i < statements.length; i++) {
      await query(statements[i]);
      log(`OK: ${tableNames[i]}`);
    }
    const tables = await getB2bTables();
    if (tables.length !== tableNames.length) throw new Error('Provera nije pronasla sve potrebne tabele.');
    log(subcategories ? 'GOTOVO: podkategorije su spremne. Sada proveri build i objavi backend i frontend.' : 'GOTOVO: sve 4 B2B tabele postoje. Sada proveri build i objavi novi kod.');
    return true;
  } catch (error) {
    const message = String(error.message || 'Nepoznata greska.').split(env.DB_PASSWORD).join('[skriveno]');
    const suffix = started
      ? ' SQL dodavanje je mozda delimicno izvrseno. Nemoj objavljivati kod dok se greska ne resi; ovu migraciju mozes ponoviti.'
      : '';
    throw new Error(`${message}${suffix}`);
  } finally {
    if (connection) {
      try { await connection.end(); } catch { /* Ne sakrivaj prvobitnu gresku. */ }
    }
  }
}

module.exports = { run };
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.some((arg) => !['--check', '--subcategories'].includes(arg))) {
    console.error('Upotreba: node server/scripts/migrate-b2b.cjs [--check] [--subcategories]');
    process.exitCode = 1;
  } else {
    run({ checkOnly: args.includes('--check'), migration: args.includes('--subcategories') ? 'subcategories' : 'b2b' }).catch((error) => {
      console.error(`GRESKA: ${error.message}`);
      process.exitCode = 1;
    });
  }
}
