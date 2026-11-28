// For generated source code, use a download-only binary Blob, never an
// active HTML/SVG URL in a preview, iframe, link target or application route.
export function downloadText(text: string, name: string, type = 'application/octet-stream') {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text], { type }));
  try {
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
