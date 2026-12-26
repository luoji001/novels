function fallbackCopy(text: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  const previous = document.activeElement as HTMLElement | null;
  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
    previous?.focus?.();
  }
}

export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback (e.g. non-HTTPS or restricted context).
    }
  }
  return fallbackCopy(text);
}

export async function copyAsyncText(
  load: () => Promise<string>,
): Promise<boolean> {
  const loaded = load();
  if (
    typeof ClipboardItem !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.write === "function"
  ) {
    try {
      const item = new ClipboardItem({
        "text/plain": loaded.then(
          (text) => new Blob([text], { type: "text/plain" }),
        ),
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch {
      // Fall through: ensure load error propagates, otherwise try writeText/execCommand.
    }
  }
  const text = await loaded;
  return copyText(text);
}
