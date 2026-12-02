// Guards blocks/whats-on.html against brand-law and secret slips before it is pasted into Squarespace.
import { readFileSync } from "node:fs";

const file = process.argv.slice(2).find((a) => !a.startsWith("--")) || "blocks/whats-on.html";
const html = readFileSync(file, "utf8");
const problems = [];

// Visitor-facing text and code: strip HTML comments and /* */ comments first (em dashes are allowed in comments only).
const code = html.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/[^\n]*/g, "$1");

if (/—|&mdash;|&#8212;/.test(code)) problems.push("em dash in visitor-facing code or copy");
if (/font-family/.test(code)) problems.push("font-family");
if (/!important/.test(code)) problems.push("!important");
if (/\bhashtag|#\w+\s*<\/(p|h\d)>/.test(code)) problems.push("possible hashtag in copy");
if (/Come for Yoga, Stay for Family/i.test(html)) problems.push("retired line");
if (/token\s*[:=]\s*["'][A-Za-z0-9]{6,}["']/.test(html) || /momence\.com\/_api/.test(html)) problems.push("Momence token or API url in the block");
if (/REPLACE-WITH-WORKER-URL/.test(html) && process.argv.includes("--ready")) problems.push("endpoint placeholder still set");

const allowed = new Set(["#FFFDEB", "#F5F0E8", "#EDE5D5", "#FFFFFF", "#5A162F", "#3A0D1F", "#9B1823", "#EB9000"]);
const hexes = [...new Set((code.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).map((h) => h.toUpperCase()))];
const offPalette = hexes.filter((h) => !allowed.has(h)).filter((h) => !/^#[0-9A-F]{3}$/.test(h) || true);
// ids like #ra-whats-on are not hex colours (they contain non-hex letters), so any remaining hit is a real colour.
if (offPalette.length) problems.push("colours outside the eight-colour palette: " + offPalette.join(", "));

if (problems.length) { console.error("check-block FAILED:\n - " + problems.join("\n - ")); process.exit(1); }
console.log("check-block ok: " + file);
