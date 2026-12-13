// Shared (server + browser safe) list of tools that process files on the server.
export const SUPPORTED_SERVER_TOOLS = [
  "pdf-merge",
  "pdf-split",
  "pdf-rotate",
  "pdf-page-reorder",
  "images-to-pdf",
];

export function isServerProcessable(tool: { slug: string } | undefined): boolean {
  return Boolean(tool && SUPPORTED_SERVER_TOOLS.includes(tool.slug));
}
