const PREFIX = "skillmodule";

export function info(message: string): void {
  console.log(`  ${message}`);
}

export function success(message: string): void {
  console.log(`  ✅ ${message}`);
}

export function warn(message: string): void {
  console.warn(`  ⚠️  ${message}`);
}

export function error(message: string): void {
  console.error(`  ❌ ${message}`);
}

export function heading(message: string): void {
  console.log(`\n  ${PREFIX} — ${message}\n`);
}

export function tree(label: string, depth: number, isLast: boolean): void {
  const indent = "    ".repeat(depth);
  const connector = depth === 0 ? "" : isLast ? "└── " : "├── ";
  console.log(`  ${indent}${connector}${label}`);
}
