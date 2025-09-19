import express from "express";
import { Pool } from "pg";
import fs from "fs";
import path from "path";

const app = express();
const PORT = 8094;

// const pool = new Pool({
//   host: "localhost",
//   user: "postgres", // PostgreSQL user
//   password: "abcd1234", // tumhara password
//   database: "domain_tracker",
//   port: 5432,
// });
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
pool.connect()
  .then(() => console.log("✅ Connected to PostgreSQL Database!"))
  .catch((err) => {
    console.error("❌ Database connection error:", err.message);
    process.exit(1);
  });
console.log("✅ Connected to PostgreSQL Database!");

const folderPath = process.cwd();
let files = fs.readdirSync(folderPath).filter((f) => f.endsWith(".json"));

// Sort numerically by number in filename
files.sort((a, b) => {
  const aNumMatch = a.match(/\d+/);
  const bNumMatch = b.match(/\d+/);
  const aNum = aNumMatch ? parseInt(aNumMatch[0]) : 0;
  const bNum = bNumMatch ? parseInt(bNumMatch[0]) : 0;
  return aNum - bNum;
});

const importDomains = async () => {
  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];

    // Dynamic category_id from filename (domains171.json → 171)
    const match = file.match(/\d+/);
    const categoryId = match ? parseInt(match[0]) : null;

    if (!categoryId) {
      console.warn(`⚠️ Could not determine category_id for file: ${file}`);
      continue;
    }

    const filePath = path.join(folderPath, file);
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));

    console.log(`📂 Processing file: ${file} (category_id: ${categoryId})`);

    for (let rowIndex = 0; rowIndex < data.length; rowIndex++) {
      const item = data[rowIndex];
      const normalizedItem = { ...item, category_id: categoryId };

      // --- Numeric normalization ---
      // --- Numeric normalization safe ---
      const numericFields = [
        "length",
        "backlinks",
        "domainpop",
        "aentries",
        "globalrank",
        "statusid",
        "majesticCF",
        "majesticTF",
        "majesticTR",
        "majesticBL",
        "majesticIndexed",
        "majesticCrawledUrls",
        "majesticDomainPop",
        "majesticIpPop",
        "majesticClassCPop",
        "majesticOutDomainsExternal",
        "majesticOutLinksExternal",
        "majesticOutLinksInternal",
        "majesticOutLinksPages",
        "majesticRefDomainTypeLive",
        "majesticRefDomainTypeFollow",
        "majesticRefDomainTypeHomepage",
        "majesticRefDomainTypeDirect",
        "majesticRefDomainTypeHttps",
        "majesticLangTotalPages",
        "majesticRefLangTotalPages",
        "majesticEduPop",
        "majesticEduBL",
        "majesticEduPopE",
        "majesticEduBLE",
        "majesticGovPop",
        "majesticGovBL",
        "majesticGovPopE",
        "majesticGovBLE",
        "searchesGlobal",
        "competition",
        "semrushRank",
        "semrushKeywords",
        "semrushTraffic",
        "semrushCost",
        "category_id",
      ];

      for (const key in normalizedItem) {
        let val = normalizedItem[key];

     if (numericFields.includes(key)) {
  if (typeof val === "string") {
    val = val.replace(/,/g, ""); 
    if (/K$/i.test(val)) val = parseFloat(val) * 1000;
    else if (/M$/i.test(val)) val = parseFloat(val) * 1000000;
    else if (val === "" || val === "-") val = 0;
    else val = parseFloat(val) || 0;
  } else if (typeof val !== "number") {
    val = 0;
  }
  // ROUND the number for INT fields
  val = Math.round(val);
}

        normalizedItem[key] = val;
      }
      // --- End safe normalization ---

      // --- End normalization ---

      const keys = Object.keys(normalizedItem).join(", ");
      const placeholders = Object.keys(normalizedItem)
        .map((_, i) => `$${i + 1}`)
        .join(", ");
      const values = Object.values(normalizedItem);

      try {
        await pool.query(
          `INSERT INTO domains (${keys}) VALUES (${placeholders}) ON CONFLICT (domain) DO NOTHING`,
          values
        );
        console.log(`✅ Inserted or skipped ${normalizedItem.domain}`);
      } catch (err) {
        console.error(
          `❌ Error inserting ${normalizedItem.domain}:`,
          err.message
        );
        console.error("❌ Import stopped due to error.");
        process.exit(1);
      }
    }

    console.log("🎉 Finished file:", file);
  }

  console.log("🚀 All JSON files imported!");
};

importDomains().catch(console.error);

app.listen(PORT, () => {
  console.log("🚀 Server running on", `http://localhost:${PORT}`);
});
