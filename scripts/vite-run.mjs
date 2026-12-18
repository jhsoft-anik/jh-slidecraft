import './android-dlopen.cjs';

// Vite's CLI reads process.argv. Present the same shape it would see when
// invoked directly, then hand over to the CLI.
process.argv = [process.argv[0], 'vite', ...process.argv.slice(2)];

await import(new URL('../node_modules/vite/bin/vite.js', import.meta.url).href);
