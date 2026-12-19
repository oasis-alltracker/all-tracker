// Builds privacy.html from the app's privacy policy, so the website and the app
// say exactly the same thing. The page's frame (header, footer, fonts) comes
// from our-story.html.
//
//   Run it on a branch that has the policy you want to publish:
//   node web-app/landing/build-privacy.mjs \
//     mobile-app/src/screens/Contract/Agreement/PrivacyPolicy.js web-app/landing
//
import fs from "fs";
const [src, dir] = process.argv.slice(2);
const js = fs.readFileSync(src, "utf8");
const story = fs.readFileSync(dir + "/our-story.html", "utf8");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clean = (s) => s.replace(/\{" "\}/g, "").replace(/\s+/g, " ").trim();
const title = js.match(/<LegalPage title="([^"]+)">/)[1];
const blocks = [...js.matchAll(/<Legal(Heading|Text)>([\s\S]*?)<\/Legal\1>/g)].map(([, k, t]) => [k, clean(t)]);
if (blocks.some(([, t]) => /[{}<>]/.test(t))) throw new Error("unexpected markup in policy text");
const body = blocks.map(([k, t]) => k === "Heading" ? `    <h2>${esc(t)}</h2>` : `    <p>${esc(t)}</p>`).join("\n");
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error("not found once: " + a.slice(0, 60)); return s.replace(a, () => b); };
const between = (s, a, b, n) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return s.slice(0, i) + n + s.slice(j); };

let h = story.slice(0, story.indexOf("<main>")) + `<main>
  <article id="policy">
    <p class="eyebrow">Privacy</p>
    <h1>${esc(title)}</h1>
${body}
  </article>
</main>
` + story.slice(story.indexOf("<footer>"));
h = between(h, "<title>", "</title>", "<title>Privacy Policy — Oasis");
h = between(h, '<meta name="description" content="', '">', '<meta name="description" content="How Oasis collects, uses and protects your information. No AI reads your journal, and your data is never sold.');
h = between(h, '<meta property="og:title" content="', '">', '<meta property="og:title" content="Privacy Policy — Oasis');
h = between(h, '<meta property="og:description" content="', '">', '<meta property="og:description" content="How Oasis collects, uses and protects your information.');
h = one(h, '<meta property="og:type" content="article">', '<meta property="og:type" content="website">');
h = one(h, "oasis-lifestyle.com/our-story.html", "oasis-lifestyle.com/privacy.html");
h = between(h, "<!--\n  Oasis \"Our story\"", "-->", `<!--
  Oasis privacy policy, generated from mobile-app/src/screens/Contract/Agreement/PrivacyPolicy.js
  so the website and the app say exactly the same thing. Change the policy in the app first,
  then regenerate this page. Never edit the policy wording here alone.
`);
// Story-only styles out, legal styles in.
h = between(h, "  .thesis {", "\n\n  .cta {", `  article > h2 { font-family: var(--sans); font-size: 18px; font-weight: 500; letter-spacing: .02em; margin: 44px 0 12px; }
  article > h1 { margin-bottom: 36px; }
  article > p { margin: 0 0 1.1em; text-wrap: pretty; }`);
h = h.replace(/\n  \.author \{[\s\S]*?\.signoff \.role \{[^\n]*\}/, "");
h = one(h, '<a class="skip" href="#story">Skip to the story</a>', '<a class="skip" href="#policy">Skip to the policy</a>');
h = one(h, '<li><a href="our-story.html" aria-current="page">Our story</a></li>', '<li><a href="our-story.html">Our story</a></li>');
h = one(h, '<li><a href="privacy.html">Privacy</a></li>', '<li><a href="privacy.html" aria-current="page">Privacy</a></li>');
fs.writeFileSync(dir + "/privacy.html", h);
console.log("ok", blocks.length, "blocks,", h.length, "bytes");
