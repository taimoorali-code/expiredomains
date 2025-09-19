// server.js
import express from "express";
import { Pool } from "pg";
import dotenv from "dotenv";
import { Client } from "@opensearch-project/opensearch";
import tls from "tls";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// PostgreSQL

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
console.log("OpenSearch URL:", process.env.OPENSEARCH_URL);

pool.connect()
  .then(() => console.log("✅ Connected to PostgreSQL"))
  .catch((err) => console.error("❌ DB Connection Error:", err));

const osClient = new Client({
  node: process.env.OPENSEARCH_URL || "https://opensearch:9200",
  auth: {
    username: process.env.OPENSEARCH_USER || "admin",
    password: process.env.OPENSEARCH_PASS || "ChangeMe123!",
  },
  ssl: { rejectUnauthorized: false }, // self-signed cert bypass
      secureProtocol: 'TLSv1_2_method', // force TLS1.2

});


app.use(express.json());

// --- Example endpoints ---

// Test endpoint
app.get("/", (req, res) => res.send("Server is running!"));

// OpenSearch init
app.post("/opensearch/init", async (req, res) => {
  try {
    const indexName = "domains_index";
    const exists = await osClient.indices.exists({ index: indexName });
    if (exists.body) await osClient.indices.delete({ index: indexName });

    // Build dynamic mapping for all fields as text/keyword
    const properties = {
      domain: { type: "keyword" }, // exact search (no full text analysis)
    };

    // Add other fields dynamically as text
    const fields = [
      "length", "backlinks", "domainpop", "creationdate", "abirth", "aentries",
      "globalrank", "dmoz", "statusid", "adddate", "cnobi", "wikipediaLinks",
      "majesticCF", "majesticTF", "majesticTR", "majesticBL", "majesticIndexed",
      "majesticCrawledUrls", "majesticDomainPop", "majesticIpPop", "majesticClassCPop",
      "majesticTopicalTrustFlow", "majesticOutDomainsExternal", "majesticOutLinksExternal",
      "majesticOutLinksInternal", "majesticOutLinksPages", "majesticRefDomainTypeLive",
      "majesticRefDomainTypeFollow", "majesticRefDomainTypeHomepage", "majesticRefDomainTypeDirect",
      "majesticRefDomainTypeHttps", "majesticLang", "majesticLangTotalPages", "majesticRefLang",
      "majesticRefLangTotalPages", "majesticEduPop", "majesticEduBL", "majesticEduPopE",
      "majesticEduBLE", "majesticGovPop", "majesticGovBL", "majesticGovPopE", "majesticGovBLE",
      "searchesGlobal", "competition", "acpc", "semrushRank", "semrushKeywords",
      "semrushTraffic", "semrushCost", "geoFlag", "geoCountryCode", "geoDetails",
      "price", "bids", "changeTimer", "endTime", "relatedLinks"
    ];

    fields.forEach(f => properties[f] = { type: "text" });

    await osClient.indices.create({
      index: indexName,
      body: { mappings: { properties } },
    });

    res.json({ message: "✅ OpenSearch index created (all fields as text)" });
  } catch (err) {
    console.error("❌ OpenSearch error:", err);
    res.status(500).json({ error: err.message });
  }
});
app.post("/opensearch/search", async (req, res) => {
  try {
    const { filters = {}, page = 1, size = 20 } = req.body;
    const must = [];

    Object.entries(filters).forEach(([field, value]) => {
      if (value === undefined || value === null || value === "") return;

      // --- String Filters ---
      if (typeof value === "string") {
        must.push({ wildcard: { [field]: `*${value.toLowerCase()}*` } });
      }

      // --- Numeric Filters (support exact or range) ---
      else if (typeof value === "number") {
        must.push({ term: { [field]: value } });
      } 
      else if (typeof value === "object") {
        // Range filters { gte, lte, from, to }
        if (value.gte || value.lte) {
          must.push({ range: { [field]: { gte: value.gte, lte: value.lte } } });
        }
        if (value.from || value.to) {
          must.push({ range: { [field]: { gte: value.from, lte: value.to } } });
        }
      }
    });

    const body = {
      query: must.length ? { bool: { must } } : { match_all: {} },
      from: (page - 1) * size,
      size,
    };

    const result = await osClient.search({ index: "domains_index", body });

    res.json({
      total: result.body.hits.total.value,
      hits: result.body.hits.hits.map(h => h._source),
    });
  } catch (err) {
    console.error("❌ OpenSearch search error:", err);
    res.status(500).json({ error: err.message });
  }
});



app.get("/opensearch/ping", async (req, res) => {
  try {
    const ping = await osClient.ping();
    res.json({ success: true, ping });
  } catch (err) {
    console.error("❌ OpenSearch ping error:", err);
    res.status(500).json({ error: err });
  }
});
// Get first 10 domains from OpenSearch
app.get("/opensearch/list", async (req, res) => {
  try {
    const result = await osClient.search({
      index: "domains_index",
      body: {
        query: { match_all: {} },
        size: 10, // only first 10 records
        sort: [{ domain: { order: "asc" } }], // optional sorting
      },
    });

    res.json({
      total: result.body.hits.total.value,
      hits: result.body.hits.hits.map(h => h._source),
    });
  } catch (err) {
    console.error("❌ OpenSearch list error:", err);
    res.status(500).json({ error: err.message });
  }
});


// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
