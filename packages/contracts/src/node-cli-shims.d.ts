// Minimal ambient declarations for the Node built-ins the pack-validation CLI test uses.
// packages/contracts deliberately carries no @types/node, so the surface is declared here
// rather than widening the package's type environment.
declare module 'node:child_process' {
 export function execFileSync(file: string, args: readonly string[], options: {encoding: 'utf8'; cwd?: string}): string;
}
declare module 'node:fs' {
 export function mkdtempSync(prefix: string): string;
 export function existsSync(path: string): boolean;
 export function writeFileSync(file: string, data: string): void;
}
declare module 'node:os' {
 export function tmpdir(): string;
}
declare module 'node:path' {
 export function join(...parts: string[]): string;
}
declare const process: {execPath: string; cwd(): string};
