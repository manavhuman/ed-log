// Clipboard / share helpers (SPEC §8.4). Browser APIs only — no network.

/** Copies text; falls back to a hidden textarea + execCommand. Resolves true on success. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

/** The system share sheet (Android → WhatsApp). Cancelling is not an error. */
export async function shareText(text: string): Promise<void> {
  try {
    await navigator.share({ text });
  } catch {
    // dismissed, or not allowed — nothing to do
  }
}

/** Longest wa.me link we offer (SPEC §8.4: about 6,000 characters). */
export const WA_URL_MAX = 6000;

/** `https://wa.me/?text=…`, or null when the link would be too long. */
export function whatsAppUrl(text: string): string | null {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return url.length > WA_URL_MAX ? null : url;
}

/**
 * Prints the given HTML alone (A4 stylesheet in print.css hides the app while
 * `.printRoot` exists). The node is removed after printing.
 */
export function printHtml(html: string): void {
  const root = document.createElement('div');
  root.className = 'printRoot';
  root.innerHTML = html;
  document.body.appendChild(root);
  const done = () => {
    root.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  // Some browsers don't fire afterprint; print() blocks until the dialog closes anyway.
  setTimeout(done, 1000);
}
