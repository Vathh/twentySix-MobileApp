#!/usr/bin/env node
/** Wrapper: deleguje do skryptu CIASTO w backendzie. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(
	mobileRoot,
	'..',
	'twentysix-backend',
	'.cursor',
	'skills',
	'ciasto',
	'scripts',
	'sync-screen-map.mjs',
);

if (!existsSync(script)) {
	console.error('Brak skryptu sync w backendzie:', script);
	process.exit(1);
}

const result = spawnSync(process.execPath, [script], { stdio: 'inherit' });
process.exit(result.status ?? 1);
