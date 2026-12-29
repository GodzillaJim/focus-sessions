/**
 * Keeps the documentation true to the code: links lead somewhere, and the IPC and
 * data-model pages name everything the code has.
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { ipcArgSchemas } from '../electron/main/ipcSchemas';
import { migrate } from '../electron/main/database/migrationRunner';

const root = path.join(__dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const markdownIn = (dir: string): string[] =>
  fs
    .readdirSync(path.join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => path.posix.join(dir, entry.name));

// The ADR template links to a placeholder
const pages = ['.', 'docs', 'docs/adr', '.github']
  .flatMap(markdownIn)
  .filter((page) => page !== 'docs/adr/template.md');

const withoutCode = (markdown: string) =>
  markdown.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');

/** The anchors GitHub gives a page's headings. */
const anchorsOf = (markdown: string): string[] =>
  [...markdown.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) =>
    heading
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .trim()
      .replace(/\s/g, '-'),
  );

/** The part of a page under the heading `title`, up to the next heading of its level or above. */
function section(markdown: string, title: string): string {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => /^#+ /.test(line) && line.replace(/^#+ /, '') === title);
  if (start < 0) return '';
  const level = lines[start].indexOf(' ');
  const length = lines
    .slice(start + 1)
    .findIndex((line) => /^#+ /.test(line) && line.indexOf(' ') <= level);
  return lines.slice(start, length < 0 ? undefined : start + 1 + length).join('\n');
}

describe('documentation', () => {
  it.each(pages)('%s has no broken links to files or headings', (page) => {
    const broken = [...withoutCode(read(page)).matchAll(/\]\(([^)\s]+)\)/g)]
      .map(([, target]) => target)
      .filter((target) => !/^[a-z]+:/i.test(target))
      .filter((target) => {
        const [file, anchor] = target.split('#');
        const full = file ? path.join(root, path.dirname(page), file) : path.join(root, page);
        if (!fs.existsSync(full)) return true;
        return !!anchor && !anchorsOf(fs.readFileSync(full, 'utf8')).includes(anchor);
      });
    expect(broken).toEqual([]);
  });

  it('docs/ipc.md names every channel', () => {
    const page = read('docs/ipc.md');
    expect(
      Object.keys(ipcArgSchemas).filter((channel) => !page.includes(`\`${channel}\``)),
    ).toEqual([]);
  });

  it('docs/data-model.md describes every table and column', () => {
    const page = read('docs/data-model.md');
    const db = new Database(':memory:');
    migrate(db, null);
    const columns = db
      .prepare(
        `SELECT t.name AS "table", c.name AS "column"
         FROM sqlite_master t, pragma_table_info(t.name) c WHERE t.type = 'table'`,
      )
      .all() as { table: string; column: string }[];
    db.close();
    expect(columns.length).toBeGreaterThan(0);
    const missing = columns.filter(
      (c) => !section(page, `\`${c.table}\``).includes(`\`${c.column}\``),
    );
    expect(missing).toEqual([]);
  });
});
