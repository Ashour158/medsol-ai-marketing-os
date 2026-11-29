export function optionalFieldRule(input: string): unknown {
 if (!input.trim()) return null;
 try {
  const value: unknown = JSON.parse(input);
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
 } catch {
  throw new Error("Enter valid JSON for the conditional requirement.");
 }
 throw new Error("The conditional requirement must be a JSON object.");
}
