import axios from "axios";
import * as cheerio from "cheerio";
import fs from "fs";
import "dotenv/config";
import { Pool } from "pg";
import express from "express";

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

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

const URL =
  "https://member.expireddomains.net/domains/namecomexpired/?start=2&flast24=1&flimit=200&fadult=1&fnoslds=1&fexcludemakeoffer=3&o=majesticseo_refdomaintypefollow&r=d";

const FIELD_MAP = {
  field_domain: "domain",
  field_length: "length",
  field_bl: "backlinks",
  field_domainpop: "domainpop",
  field_creationdate: "creationdate",
  field_abirth: "abirth",
  field_aentries: "aentries",
  field_majestic_globalrank: "globalrank",
  field_dmoz: "dmoz",
  field_statustld_registered: "statusid",
  field_adddate: "adddate",
  field_related_cnobi: "cnobi",
  field_wikipedia_links: "wikipediaLinks",
  field_majesticseo_cf: "majesticCF",
  field_majesticseo_tf: "majesticTF",
  field_majesticseo_tr: "majesticTR",
  field_majesticseo_bl: "majesticBL",
  field_majesticseo_indexed: "majesticIndexed",
  field_majesticseo_crawledurls: "majesticCrawledUrls",
  field_majesticseo_domainpop: "majesticDomainPop",
  field_majesticseo_ippop: "majesticIpPop",
  field_majesticseo_classcpop: "majesticClassCPop",
  field_majesticseo_topicaltrustflow: "majesticTopicalTrustFlow",
  field_majesticseo_outdomainsexternal: "majesticOutDomainsExternal",
  field_majesticseo_outlinksexternal: "majesticOutLinksExternal",
  field_majesticseo_outlinksinternal: "majesticOutLinksInternal",
  field_majesticseo_outlinkspages: "majesticOutLinksPages",
  field_majesticseo_refdomaintypelive: "majesticRefDomainTypeLive",
  field_majesticseo_refdomaintypefollow: "majesticRefDomainTypeFollow",
  field_majesticseo_refdomaintypehomepagelink: "majesticRefDomainTypeHomepage",
  field_majesticseo_refdomaintypedirect: "majesticRefDomainTypeDirect",
  field_majesticseo_refdomaintypeprotocolhttps: "majesticRefDomainTypeHttps",
  field_majesticseo_lang: "majesticLang",
  field_majesticseo_langtotalpages: "majesticLangTotalPages",
  field_majesticseo_reflang: "majesticRefLang",
  field_majesticseo_reflangtotalpages: "majesticRefLangTotalPages",
  field_majesticseo_edudomainpop: "majesticEduPop",
  field_majesticseo_edubl: "majesticEduBL",
  field_majesticseo_edudomainpope: "majesticEduPopE",
  field_majesticseo_eduble: "majesticEduBLE",
  field_majesticseo_govdomainpop: "majesticGovPop",
  field_majesticseo_govbl: "majesticGovBL",
  field_majesticseo_govdomainpope: "majesticGovPopE",
  field_majesticseo_govble: "majesticGovBLE",
  field_searchesglobal: "searchesGlobal",
  field_competition: "competition",
  field_acpc: "acpc",
  field_semrush_us_organic_rank: "semrushRank",
  field_semrush_us_organic_keywords: "semrushKeywords",
  field_semrush_us_organic_traffic: "semrushTraffic",
  field_semrush_us_organic_cost: "semrushCost",
  field_geo_flag: "geoFlag",
  field_geo_country_code: "geoCountryCode",
  field_geo_details: "geoDetails",
  field_price: "price",
  field_bids: "bids",
  field_changetimer: "changeTimer",
  field_endtime: "endTime",
  field_relatedlinks: "relatedLinks",
};
function cleanValue(key, value) {
  if (value === "" || value === undefined) return null;

  // agar number wali field hai
  const integerFields = [
    "length", "backlinks", "domainpop", "globalrank", "majesticCF",
    "majesticTF", "majesticTR", "majesticBL", "majesticIndexed",
    "majesticCrawledUrls", "majesticDomainPop", "majesticIpPop",
    "majesticClassCPop", "majesticOutDomainsExternal",
    "majesticOutLinksExternal", "majesticOutLinksInternal",
    "majesticOutLinksPages", "majesticRefDomainTypeLive",
    "majesticRefDomainTypeFollow", "majesticRefDomainTypeHomepage",
    "majesticRefDomainTypeDirect", "majesticRefDomainTypeHttps",
    "majesticLangTotalPages", "majesticRefLangTotalPages",
    "majesticEduPop", "majesticEduBL", "majesticEduPopE", "majesticEduBLE",
    "majesticGovPop", "majesticGovBL", "majesticGovPopE", "majesticGovBLE",
    "searchesGlobal", "competition", "acpc", "semrushRank",
    "semrushKeywords", "semrushTraffic", "semrushCost", "bids"
  ];

  if (integerFields.includes(key)) {
    return isNaN(Number(value)) ? null : Number(value);
  }

  return value;
}

async function getDomains() {
  try {
    const { data } = await axios.get(URL, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
        referer: URL,
        cookie: process.env.EXPIREDDOMAINS_COOKIE,
      },
    });

    const $ = cheerio.load(data);
    const domains = [];
    // console.log($);
    // console.log("✅ HTML fetched, parsing...", $("table.base1 tr").length);

    // saari rows ko array me collect karo
    const rows = $("table.base1 tr").toArray();
    let scrapedCount = 0;
    let insertedCount = 0;
    for (const row of rows) {
      const rowData = {};
      for (const [cls, key] of Object.entries(FIELD_MAP)) {
        let value = $(row).find(`td.${cls}`).text().trim();

        if (key === "backlinks") {
          const match = value.match(/^\d+/);
          value = match ? match[0] : "";
        }
        if (key === "price") {
          value = value.replace(/[^\d.]/g, "");
        }

        // ✅ Clean before saving
        rowData[key] = cleanValue(key, value);
      }

      if (rowData.domain) {
        scrapedCount++; // ✅ har valid domain count karo

        try {
          const keys = Object.keys(rowData).join(", ");
          const placeholders = Object.keys(rowData)
            .map((_, i) => `$${i + 1}`)
            .join(", ");
          const values = Object.values(rowData);

          // ✅ yahan await ab safe hai
          const result = await pool.query(
            `INSERT INTO domains (${keys}) VALUES (${placeholders}) ON CONFLICT (domain) DO NOTHING`,
            values
          );

          if (result.rowCount > 0) {
            insertedCount++; // ✅ sirf jab insert hua
            console.log(`✅ Inserted ${rowData.domain}`);
          } else {
            console.log(`⚠️ Skipped (already exists): ${rowData.domain}`);
          }
        } catch (err) {
          console.error(`❌ Error inserting ${rowData.domain}:`, err.message);
        }
      }
    }

    console.log("🎉 Scraping + DB insert finished!");
    console.log("🎉 Scraping + DB insert finished!");
    console.log(`📌 Total scraped: ${scrapedCount}`);
    console.log(`📌 Total inserted: ${insertedCount}`);
    // console.log(`📌 Skipped (duplicates): ${scrapedCount - insertedCount}`);
  } catch (err) {
    console.error("Unable to fetch data:", err);
  }
}

// function ko call karna zaroori hai
getDomains();

// getDomains();
// app.get("/scrape", async (req, res) => {
//   try {
//     await getDomains();
//     res.json({ message: "Scraping + insert finished" });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });
