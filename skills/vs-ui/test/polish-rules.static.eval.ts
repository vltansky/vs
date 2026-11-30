import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(__dirname, '..', path), 'utf8');

// These rules were ported from standalone polish skills (better-ui,
// make-interfaces-feel-better, transitions-polish, frontend-skill) so those
// can be uninstalled; losing one here silently drops the guidance entirely.

it('typography covers balance limits and font smoothing', () => {
  const skill = read('SKILL.md');
  expect(skill).toMatch(/Chromium\s+only\s+balances\s+blocks\s+of\s+6\s+lines\s+or\s+fewer/);
  expect(skill).toMatch(/-webkit-font-smoothing:\s+antialiased/);
});

it('motion covers open/close asymmetry, stagger cap, and first render', () => {
  const skill = read('SKILL.md');
  expect(skill).toMatch(/Never\s+delay\s+a\s+close\s+or\s+a\s+hover-out/);
  expect(skill).toMatch(/peer\s+states\s+\(tabs,\s+accordions,\s+page\s+slides\)\s+keeps\s+the\s+same\s+timing/);
  expect(skill).toMatch(/total\s+under\s+~300ms/);
  expect(skill).toMatch(/AnimatePresence\s+initial=\{false\}/);
});

it('interaction suppresses transitions on theme switch', () => {
  expect(read('SKILL.md')).toMatch(/force\s+a\s+reflow[\s\S]{0,80}remove\s+it\s+on\s+the\s+next\s+frame/);
});

it('surfaces cover dark-mode outlines and icon stroke and swap recipes', () => {
  const skill = read('SKILL.md');
  expect(skill).toMatch(/in\s+dark\s+mode\s+use\s+`rgb\(255\s+255\s+255\s+\/\s+\.1\)`/);
  expect(skill).toMatch(/Stroke\s+1\.5px\s+beside\s+regular\s+\(400\)\s+text,\s+2px\s+beside\s+semibold\s+\(600\)/);
  expect(skill).toMatch(/opacity\s+0→1,\s+scale\s+0\.25→1,\s+blur\s+4px→0/);
  expect(skill).toMatch(/cubic-bezier\(0\.2,\s+0,\s+0,\s+1\)/);
});

it('product register asks for utility copy with a scan test', () => {
  const product = read('references/product.md');
  expect(product).toMatch(/utility\s+copy,\s+not\s+marketing\s+copy/);
  expect(product).toMatch(/scanning\s+only\s+headings,\s+labels,\s+and\s+numbers/);
});
