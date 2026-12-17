#!/usr/bin/env node
/**
 * Textes à traduire du site (langues autres que FR / EN).
 *
 *   node scripts/i18n.mjs extract   → lib/locales/source.json (texte anglais + français en regard)
 *   node scripts/i18n.mjs check     → ce qui manque / ce qui ne sert plus dans chaque dictionnaire
 *   node scripts/i18n.mjs prune     → retire des dictionnaires les entrées qui ne servent plus
 *
 * Règle d'extraction : tout objet qui a une clé `fr` ET une clé `en` (objets
 * `{ fr, en }` du code, tables `{ fr: {...}, en: {...} }`, textes de
 * lib/plugins.json). Toutes les chaînes du côté `en` sont à traduire.
 * Restent en FR / EN seulement : l'admin, les emails, l'API, le mini-jeu.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES = path.join(ROOT, 'lib/locales');
const EXTRA = ['es', 'de', 'it', 'pt'];

const SKIP = [
  /^app\/admin\//,
  /^app\/api\//,
  /^app\/dev\//,
  /^app\/play\//,
  /^components\/admin\//,
  /^components\/email\//,
  /^components\/minigame\//,
  /^lib\/minigame\//,
  /^lib\/email\.ts$/,
  /^lib\/connect\.ts$/,
  /^lib\/locales\//,
];

/** en → { fr, where } */
const found = new Map();
function add(en, fr, where) {
  if (typeof en !== 'string') return;
  const s = en.trim() ? en : '';
  if (!s || !/\p{L}/u.test(s)) return; // rien à traduire (vide, chiffres, symboles)
  if (/^(https?:|mailto:|\/)/.test(s)) return; // liens
  if (!found.has(s)) found.set(s, { fr: typeof fr === 'string' ? fr : undefined, where });
}

/* ------------------------------------------------------------ JSON */
function walkJson(v, where) {
  if (Array.isArray(v)) return v.forEach((x) => walkJson(x, where));
  if (!v || typeof v !== 'object') return;
  if ('fr' in v && 'en' in v) pairJson(v.en, v.fr, where);
  for (const [k, x] of Object.entries(v)) if (!(k === 'fr' || k === 'en') || !('fr' in v && 'en' in v)) walkJson(x, where);
}
function pairJson(en, fr, where) {
  if (typeof en === 'string') return add(en, fr, where);
  if (Array.isArray(en)) return en.forEach((x, i) => pairJson(x, Array.isArray(fr) ? fr[i] : undefined, where));
  if (en && typeof en === 'object') for (const [k, x] of Object.entries(en)) pairJson(x, fr?.[k], where);
}

/* -------------------------------------------------------------- TS */
const propName = (p) =>
  p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : undefined;

function unwrap(n) {
  while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression?.(n))) n = n.expression;
  return n;
}

/** Valeur « statique » d'un nœud : chaîne, tableau, objet (le reste → undefined). */
function staticOf(n) {
  n = unwrap(n);
  if (!n) return undefined;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isArrayLiteralExpression(n)) return n.elements.map(staticOf);
  if (ts.isObjectLiteralExpression(n)) {
    const o = {};
    for (const p of n.properties) {
      const k = propName(p);
      if (k !== undefined && ts.isPropertyAssignment(p)) o[k] = staticOf(p.initializer);
    }
    return o;
  }
  return undefined;
}

/** Chaînes d'un nœud, y compris les morceaux fixes des gabarits `…${x}…` (signalés). */
function collectNode(n, frStatic, where, file) {
  n = unwrap(n);
  if (!n) return;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return add(n.text, frStatic, where);
  if (ts.isArrayLiteralExpression(n))
    return n.elements.forEach((e, i) => collectNode(e, Array.isArray(frStatic) ? frStatic[i] : undefined, where, file));
  if (ts.isObjectLiteralExpression(n)) {
    for (const p of n.properties) {
      const k = propName(p);
      if (ts.isPropertyAssignment(p)) collectNode(p.initializer, frStatic?.[k], where, file);
    }
    return;
  }
  if (ts.isTemplateExpression(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) {
    dynamic.push(`${where}  ${n.getText(file).slice(0, 90).replace(/\s+/g, ' ')}`);
  }
}

const dynamic = [];

function scanTs(rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const file = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map();
      for (const p of node.properties) if (ts.isPropertyAssignment(p) && propName(p)) props.set(propName(p), p.initializer);
      if (props.has('fr') && props.has('en')) {
        const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        collectNode(props.get('en'), staticOf(props.get('fr')), `${rel}:${line}`, file);
        // les objets { fr, en } imbriqués côté `en` ont déjà été pris ; on visite le reste
        for (const [k, v] of props) if (k !== 'en' && k !== 'fr') ts.forEachChild(v, visit);
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
}

function listFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(rel));
    else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(rel);
  }
  return out;
}

function extract() {
  found.clear();
  dynamic.length = 0;
  for (const rel of ['app', 'components', 'lib'].flatMap(listFiles)) if (!SKIP.some((r) => r.test(rel))) scanTs(rel);
  walkJson(JSON.parse(fs.readFileSync(path.join(ROOT, 'lib/plugins.json'), 'utf8')), 'lib/plugins.json');
  return found;
}

const readDict = (l) => {
  const p = path.join(LOCALES, `${l}.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
};

const cmd = process.argv[2] ?? 'check';
const src = extract();

if (cmd === 'extract') {
  const list = [...src].map(([en, { fr, where }]) => ({ en, fr, where }));
  fs.writeFileSync(path.join(LOCALES, 'source.json'), JSON.stringify(list, null, 1) + '\n');
  console.log(`${list.length} textes → lib/locales/source.json`);
  if (dynamic.length) {
    console.log(`\n${dynamic.length} textes construits par du code (non extraits, restent en anglais) :`);
    for (const d of dynamic) console.log('  ' + d);
  }
} else if (cmd === 'check' || cmd === 'prune') {
  let bad = false;
  for (const l of EXTRA) {
    const dict = readDict(l);
    const missing = [...src.keys()].filter((k) => typeof dict[k] !== 'string' || !dict[k].trim());
    const extra = Object.keys(dict).filter((k) => !src.has(k));
    console.log(`${l}: ${src.size - missing.length}/${src.size} traduits, ${missing.length} manquants, ${extra.length} inutilisés`);
    if (missing.length) bad = true;
    if (process.argv.includes('-v')) for (const m of missing) console.log(`   - ${m.slice(0, 100)}`);
    if (cmd === 'prune' && extra.length) {
      for (const k of extra) delete dict[k];
      fs.writeFileSync(path.join(LOCALES, `${l}.json`), JSON.stringify(dict, null, 1) + '\n');
    }
  }
  process.exitCode = bad && process.argv.includes('--strict') ? 1 : 0;
} else {
  console.error('usage : node scripts/i18n.mjs extract | check [-v] [--strict] | prune');
  process.exitCode = 2;
}
