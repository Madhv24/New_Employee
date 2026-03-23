export async function getObjectUrlWithAuth(url: string, token: string): Promise<{ href: string; mime: string }> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Failed to fetch file (${res.status})`);
  const mime = res.headers.get('content-type') || 'application/octet-stream';
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  return { href, mime };
}

export function revokeObjectUrl(href?: string) {
  if (href) URL.revokeObjectURL(href);
}


