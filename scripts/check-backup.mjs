// backup_before_delete.json 검사. 사용법: npm run backup:check
// 내용은 화면에 출력하지 않고 개수와 의심 항목 이름만 보여 준다.
import { readFileSync } from "node:fs";

const FILE = process.argv[2] ?? "backup_before_delete.json";
const REQUIRED = ["landing_pages", "landing_products", "landing_features", "landing_faqs", "landing_page_seo_settings"];
const MUST_HAVE = ["yeongdeung-bokhapgi", "jeonju-bokhapgi", "jeonju-cctv"];
const FORBIDDEN_KEYS = ["phone", "address", "kakao_url", "representative_name", "business_number", "email", "customer_center", "address_detail"];
const PATTERNS = [
  ["이메일", /[\w.%+-]+@[\w-]+(\.[\w-]+)+/],
  ["전화번호", /(?<![0-9a-zA-Z-])(0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|1\d{3}-\d{4})(?![0-9a-zA-Z-])/],
  ["사업자번호", /(?<![0-9a-zA-Z-])\d{3}-\d{2}-\d{5}(?![0-9a-zA-Z-])/],
  ["키나 토큰", /eyJ[\w-]{10,}\.|sb_(secret|publishable)_|sk-[\w-]{10,}|re_[A-Za-z0-9_]{16,}|service_role/],
];

let data;
try {
  data = JSON.parse(readFileSync(FILE, "utf8").replace(/^\uFEFF/, ""));
} catch (error) {
  console.error(`${FILE} 파일을 읽지 못했습니다. ${error.code === "ENOENT" ? "파일이 없습니다." : "JSON 형식이 아닙니다."}`);
  process.exit(1);
}
// SQL Editor의 "Copy as JSON"은 [{ "backup": {...} }] 모양이다.
if (Array.isArray(data)) data = data[0];
if (data?.backup) data = typeof data.backup === "string" ? JSON.parse(data.backup) : data.backup;

const problems = [];
for (const table of REQUIRED) if (!Array.isArray(data?.[table])) problems.push(`${table} 데이터가 없습니다.`);
const pages = Array.isArray(data?.landing_pages) ? data.landing_pages : [];
for (const slug of MUST_HAVE) if (!pages.some((p) => p.slug === slug)) problems.push(`/${slug} 글이 백업에 없습니다.`);

function walk(value, path) {
  if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.includes(key)) problems.push(`${path}.${key}: 빼야 하는 칸입니다.`);
      walk(child, `${path}.${key}`);
    }
    return;
  }
  if (typeof value !== "string") return;
  for (const [name, pattern] of PATTERNS) if (pattern.test(value)) problems.push(`${path}: ${name}(으)로 보이는 글자가 있습니다.`);
}
for (const [table, rows] of Object.entries(data ?? {})) if (Array.isArray(rows)) walk(rows, table);

for (const [table, rows] of Object.entries(data ?? {})) if (Array.isArray(rows)) console.log(`${table}: ${rows.length}건`);
console.log(`글 주소: ${pages.map((p) => `/${p.slug}`).join(", ") || "없음"}`);
if (problems.length > 0) {
  console.error(`\n문제 ${problems.length}개\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("\n통과: 필요한 글이 있고, 전화·이메일·키로 보이는 글자가 없습니다. 사람 이름은 자동으로 찾지 못하니 눈으로 한 번 봐 주세요.");
