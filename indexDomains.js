import { Pool } from "pg";
import axios from "axios";
import "dotenv/config";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
pool
  .connect()
  .then(() => console.log("✅ Connected to PostgreSQL Database!"))
  .catch((err) => {
    console.error("❌ Database connection error:", err.message);
    process.exit(1);
  });

const OPENSEARCH_URL = "https://opensearch:9200";
const INDEX_NAME = "domains_index";
const AUTH = {
  username: "admin",
  password: "ChangeMe123!",
};

async function indexDomains() {
  try {
    // 1. Postgres se sara data lao
    const { rows } = await pool.query("SELECT * FROM domains LIMIT 1000"); 
    console.log(`📌 ${rows.length} records fetched from Postgres`);

    if (!rows.length) {
      console.log("⚠️ No data found in DB.");
      return;
    }

    // 2. Bulk payload banao
    let bulkBody = "";
    rows.forEach((row) => {
      bulkBody += JSON.stringify({ index: { _index: INDEX_NAME, _id: row.domain } }) + "\n";
      bulkBody += JSON.stringify(row) + "\n";
    });

    // 3. Bulk API call
    const response = await axios.post(
      `${OPENSEARCH_URL}/_bulk`,
      bulkBody,
      {
        headers: { "Content-Type": "application/x-ndjson" },
        auth: AUTH,
        httpsAgent: new (await import("https")).Agent({ rejectUnauthorized: false }),
      }
    );

    if (response.data.errors) {
      console.error("❌ Some docs failed to index:", response.data);
    } else {
      console.log(`✅ Successfully indexed ${rows.length} records.`);
    }

    // 4. Count verify karo
    const countRes = await axios.get(
      `${OPENSEARCH_URL}/${INDEX_NAME}/_count`,
      { auth: AUTH, httpsAgent: new (await import("https")).Agent({ rejectUnauthorized: false }) }
    );
    console.log(`📊 Total docs in index now: ${countRes.data.count}`);
  } catch (err) {
    console.error("❌ Error in indexing:", err.message);
  } finally {
    await pool.end();
  }
}

indexDomains();
