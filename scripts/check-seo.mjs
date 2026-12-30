// 검색에 필요한 항목 점검. 읽기만 한다.
// 사용법: npm run seo:check -- https://hanapage.co.kr
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const FORBIDDEN = [/복합기/, /CCTV/i, /\[지역/, /\[확인 필요\]/, /O만원/, /1위\s*보장/, /무조건\s*노출/, /최저가/];

const get = async (path) => {
  const res = await fetch(base + path, { redirect: "manual" });
  return { status: res.status, header: res.headers.get("x-robots-tag") ?? "", body: await res.text() };
};
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (html, tag, key, value, want) => {
  for (const [el] of html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "gi"))) {
    if (new RegExp(`\\b${key}="${value}"`, "i").test(el)) return decode(new RegExp(`\\b${want}="([^"]*)"`, "i").exec(el)?.[1] ?? "");
  }
  return "";
};

const problems = [];
const fail = (path, message) => problems.push(`${path}: ${message}`);

const robots = await get("/robots.txt");
if (robots.status !== 200) fail("/robots.txt", `열리지 않습니다(${robots.status}).`);
const disallow = [...robots.body.matchAll(/^Disallow:\s*(\S+)/gim)].map((m) => m[1]);

const map = await get("/sitemap.xml");
if (map.status !== 200) fail("/sitemap.xml", `열리지 않습니다(${map.status}).`);
const locs = [...map.body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => decode(m[1]));
if (locs.length === 0) console.log("sitemap에 페이지가 없습니다. 업체 정보와 지역 페이지를 공개하기 전이면 정상입니다.\n");

const rows = [];
const titles = new Map();
const linked = new Set();
for (const loc of locs) {
  const path = new URL(loc).pathname;
  const { status, header, body } = await get(path);
  if (status !== 200) {
    fail(path, `sitemap에 있지만 열리지 않습니다(${status}).`);
    continue;
  }
  const title = decode(/<title>(.*?)<\/title>/s.exec(body)?.[1] ?? "");
  const description = attr(body, "meta", "name", "description", "content");
  const canonical = attr(body, "link", "rel", "canonical", "href");
  const robotsMeta = attr(body, "meta", "name", "robots", "content");
  const visible = body.replace(/<script\b.*?<\/script>|<style\b.*?<\/style>/gs, " ");
  const h1 = [...visible.matchAll(/<h1\b[^>]*>(.*?)<\/h1>/gs)].map((m) => decode(m[1].replace(/<[^>]*>/g, "")));
  const length = [...description].length;

  if (disallow.some((d) => path.startsWith(d))) fail(path, "robots.txt에서 막혀 있습니다.");
  if (/noindex/i.test(robotsMeta + header)) fail(path, "noindex가 있어 검색에 나오지 않습니다.");
  if (canonical.replace(/\/$/, "") !== loc.replace(/\/$/, "")) fail(path, `canonical이 자기 주소가 아닙니다(${canonical || "없음"}).`);
  if (!title) fail(path, "title이 없습니다.");
  if (titles.has(title)) fail(path, `title이 ${titles.get(title)}와 같습니다.`);
  titles.set(title, path);
  if (length < 80 || length > 120) fail(path, `설명이 ${length}자입니다(80~120자).`);
  if (h1.length !== 1) fail(path, `h1이 ${h1.length}개입니다.`);
  for (const [img] of visible.matchAll(/<img\b[^>]*>/g)) if (!/\balt="[^"]+"/.test(img)) fail(path, "사진 설명(alt)이 비어 있습니다.");
  for (const pattern of FORBIDDEN) if (pattern.test(visible + title + description)) fail(path, `쓰면 안 되는 문구가 있습니다(${pattern.source}).`);
  for (const [, json] of body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
    try {
      JSON.parse(json);
    } catch {
      fail(path, "JSON-LD가 깨져 있습니다.");
    }
  }
  for (const [, href] of visible.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)/g)) if (href !== path) linked.add(href);
  rows.push({ 주소: path, title, 설명글자수: length, h1: h1.join(" / "), canonical, robots: robotsMeta });
}
for (const loc of locs) {
  const path = new URL(loc).pathname;
  if (path !== "/" && !linked.has(path)) fail(path, "다른 페이지에서 오는 링크가 없습니다.");
}

for (const row of rows) console.log(Object.entries(row).map(([k, v]) => `${k}: ${v}`).join("\n") + "\n");
if (problems.length > 0) {
  console.error(`문제 ${problems.length}개\n- ${problems.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log(`페이지 ${rows.length}개에서 문제를 찾지 못했습니다.`);
}
