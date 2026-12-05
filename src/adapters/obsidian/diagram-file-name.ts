export function createDiagramBaseName(sourcePath: string): string {
  const fileName = sourcePath.split(/[\\/]/).pop() ?? "mermaid-diagram";
  return fileName.replace(/\.md$/i, "") || "mermaid-diagram";
}
