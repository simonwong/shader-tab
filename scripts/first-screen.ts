import { mkdir, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Records what a production build loads with the first screen: the packages and
 * source files in the entry chunk and in the chunks it imports statically.
 * `check-build.mjs` holds the list against its rules. It goes next to the
 * extension's directory, not into it, so it never ships.
 */
export function firstScreen(): Plugin {
  return {
    name: 'shader-tab-first-screen',
    apply: (_config, { command, mode }) => command === 'build' && mode !== 'development',
    async generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).filter(item => item.type === 'chunk');
      const entry = chunks.find(chunk => chunk.isEntry && chunk.name === 'newtab');
      if (!entry) return;
      const files = new Set([entry.fileName]);
      // A set also visits what is added while it is being walked.
      for (const file of files)
        chunks.find(chunk => chunk.fileName === file)?.imports.forEach(name => files.add(name));
      const packages = new Set<string>();
      const sources = new Set<string>();
      for (const chunk of chunks.filter(item => files.has(item.fileName)))
        for (const [id, { renderedLength }] of Object.entries(chunk.modules)) {
          if (!renderedLength || id.startsWith('\0')) continue;
          const [, name] = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id) ?? [];
          if (name) packages.add(name);
          else sources.add(relative(process.cwd(), id.split('?')[0]!).replaceAll('\\', '/'));
        }
      await mkdir(resolve('.output'), { recursive: true });
      await writeFile(
        resolve('.output/first-screen.json'),
        JSON.stringify(
          {
            files: [...files],
            packages: [...packages].toSorted(),
            sources: [...sources].toSorted(),
          },
          null,
          2,
        ) + '\n',
      );
    },
  };
}
