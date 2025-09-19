import dotenv from "dotenv";
import { Pool } from "pg";
import { Client } from "@opensearch-project/opensearch";

dotenv.config();

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// OpenSearch connection
const osClient = new Client({
  node: process.env.OPENSEARCH_URL || "https://opensearch:9200",
  auth: {
    username: process.env.OPENSEARCH_USER || "admin",
    password: process.env.OPENSEARCH_PASS || "ChangeMe123!",
  },
  ssl: {
    rejectUnauthorized: false,
  },
});

// Index name
const INDEX_NAME = "domains_index";

async function init() {
  try {
    // 1️⃣ Check if index exists
    const exists = await osClient.indices.exists({ index: INDEX_NAME });
    if (!exists.body) {
      console.log(`📌 Creating index: ${INDEX_NAME}`);

      await osClient.indices.create({
        index: INDEX_NAME,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
          },
          mappings: {
            properties: {
              id: { type: "integer" },
              domain: { type: "text" },
              created_at: { type: "date" },
            },
          },
        },
      });
      console.log("✅ Index created!");
    } else {
      console.log("ℹ️ Index already exists");
    }

    // 2️⃣ Fetch data from Postgres
    const result = await pool.query("SELECT id, domain, created_at FROM domains LIMIT 5000");
    console.log(`📦 Fetched ${result.rows.length} rows from PostgreSQL`);

    // 3️⃣ Bulk insert into OpenSearch
    const body = result.rows.flatMap((doc) => [
      { index: { _index: INDEX_NAME, _id: doc.id } },
      doc,
    ]);

    if (body.length > 0) {
      const bulkResponse = await osClient.bulk({ refresh: true, body });

      if (bulkResponse.body.errors) {
        console.error("❌ Bulk indexing errors:", bulkResponse.body.items);
      } else {
        console.log(`✅ Successfully indexed ${result.rows.length} documents into OpenSearch!`);
      }
    }
  } catch (err) {
    console.error("❌ Init error:", err.message);
  } finally {
    await pool.end();
  }
}

init();
