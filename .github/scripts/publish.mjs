// Decrypts drafts whose time has come and publishes them to main. Never prints titles, text or times of unpublished drafts.
import { execFileSync } from "node:child_process";
import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const git = (...a) => execFileSync("git", a, { maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "pipe"] });
const text = (...a) => git(...a).toString().trim();
const B = "blog/", REF = "refs/remotes/origin/drafts";
const open = (key, b) => {
  const d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]);
};
const used = p => [p.cover, ...[p.body_en, p.body_id].flatMap(b => [...String(b || "").matchAll(/\]\((img\/[\w.-]+)\)/g)].map(m => m[1]))].filter(Boolean);
const SAFE_IMG = /^img\/[\w.-]+$/, SAFE_ID = /^[\w-]+$/;

if (!text("ls-remote", "--heads", "origin", "drafts")) { console.log("No drafts branch yet."); process.exit(0); }
if (!process.env.BLOG_KEY) { console.log("::notice::BLOG_KEY is not set, nothing to do."); process.exit(0); }
git("fetch", "--depth=1", "origin", "+refs/heads/drafts:" + REF);
const files = text("ls-tree", "-r", "--name-only", REF).split("\n").filter(Boolean);
const show = f => git("show", REF + ":" + f);
const meta = JSON.parse(show("key.json"));
const key = pbkdf2Sync(process.env.BLOG_KEY.trim().normalize("NFKC"), Buffer.from(meta.salt, "base64"), meta.iterations, 32, "sha256");
try { if (open(key, Buffer.from(meta.check, "base64")).toString() !== "sleeperer-blog-v1") throw 0; }
catch { console.log("::warning::BLOG_KEY does not match the draft password."); process.exit(0); }

git("config", "user.name", "Blog scheduler");
git("config", "user.email", "github-actions[bot]@users.noreply.github.com");
// pushes a change to the drafts branch without touching the working tree; gives up quietly if the dashboard saved at the same moment (next run retries)
function drafts(change, message) {
  const env = { ...process.env, GIT_INDEX_FILE: ".git/drafts-index" }, g = (a, input) => execFileSync("git", a, { env, input, maxBuffer: 1 << 29 }).toString().trim();
  g(["read-tree", REF]);
  change(g);
  const tree = g(["write-tree"]), c = text("commit-tree", tree, "-p", text("rev-parse", REF), "-m", message);
  try { git("push", "origin", c + ":refs/heads/drafts"); git("update-ref", REF, c); return true; } catch { console.log("Drafts changed meanwhile, will retry next time."); return false; }
}
// tells the dashboard that the secret works
if (!files.includes("ready.json") || JSON.parse(show("ready.json")).salt !== meta.salt)
  drafts(g => { const h = g(["hash-object", "-w", "--stdin"], JSON.stringify({ salt: meta.salt }) + "\n"); g(["update-index", "--add", "--cacheinfo", "100644," + h + ",ready.json"]); }, "Scheduler ready");

const due = [];
for (const f of files.filter(f => f.startsWith("d/"))) {
  let d; try { d = JSON.parse(open(key, show(f)).toString()); } catch { console.log("::warning::A draft could not be opened, skipped."); continue; }
  if (d.at && Date.parse(d.at) <= Date.now() && SAFE_ID.test(d.post.id)) due.push({ f, d });
}
console.log(`${files.filter(f => f.startsWith("d/")).length} drafts, ${due.length} due.`);
if (!due.length) process.exit(0);

const P = B + "posts.json";
let posts = existsSync(P) ? JSON.parse(readFileSync(P, "utf8")).posts : [];
const save = (p, b) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b); };
const before = posts.flatMap(used);
for (const { d } of due) {
  for (const [name, enc] of Object.entries(d.im || {})) if (SAFE_IMG.test(name)) save(B + name, open(key, show(enc)));
  if (d.share) save(B + "share/" + d.post.id + ".html", d.share);
  posts = posts.filter(p => p.id !== d.post.id).concat(d.post);
}
posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
save(P, JSON.stringify({ posts }, null, 2) + "\n");
const keep = new Set(posts.flatMap(used));
for (const i of before) if (!keep.has(i) && SAFE_IMG.test(i)) rmSync(B + i, { force: true });
git("add", "-A", "blog");
if (text("status", "--porcelain", "blog")) {
  git("commit", "-m", "Publish scheduled post");
  git("push", "origin", "HEAD:refs/heads/main");
  // pushes made with the workflow token do not rebuild GitHub Pages by themselves
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/pages/builds`, { method: "POST", headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" } });
    console.log("Pages build requested:", r.status);
    if (!r.ok) process.exitCode = 1;
  }
}
const gone = due.map(x => x.f), imgs = due.flatMap(x => Object.values(x.d.im || {}));
drafts(g => { for (const f of [...gone, ...imgs]) if (files.includes(f)) g(["update-index", "--force-remove", f]); }, "Remove published drafts");
