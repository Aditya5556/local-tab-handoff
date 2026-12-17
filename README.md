# local-tab-handoff

Zero-dependency (~1.8 KB) library for passing binary `Blob` / `File` objects across pages in a multi-page web app via ephemeral **IndexedDB**—with **0 bytes uploaded** to any server.

## Why?
In a multi-page static site (e.g., `/merge-pdf` → `/compress-pdf` → `/sign-pdf`), `sessionStorage` and `localStorage` fail on binary files above ~5 MB due to Base64 bloat and string quotas.

`local-tab-handoff` writes the raw binary `Blob` into an ephemeral IndexedDB record, navigates to the next page, injects the `File` straight into the destination `<input type="file">` via `DataTransfer`, and **immediately deletes** the temporary record on arrival (plus a 5-minute TTL fallback).

## Live Production Demo
Used in production across 149 browser-local document & image studios on **[PaperTape](https://papertape.org)**:
1. Open [Merge PDF Files](https://papertape.org/tools/merge-pdf-files) and click **Try 2 sample PDFs** → **Merge**.
2. Click **Compress PDF →** in the bottom `Continue in:` bar.
3. Watch the merged PDF auto-load locally inside [Compress PDF](https://papertape.org/tools/compress-pdf) with 0 network upload requests.

## Usage

### Source Page
```js
import { handoffFile } from "./local-tab-handoff.js";

await handoffFile(mergedPdfBlob, "merged.pdf", "/tools/compress-pdf");
```

### Destination Page
```js
import { autoAttachHandoff } from "./local-tab-handoff.js";

const file = await autoAttachHandoff('input[type="file"]');
if (file) console.log("Received locally:", file.name);
```

## Honest Limits
- **Same-origin only:** IndexedDB is scoped to a single origin (`https://example.com`).
- **Tab RAM ceiling:** Best for files under ~400 MB depending on device memory.
- **Private/Incognito quota:** Some browsers cap IndexedDB storage more tightly in private windows.

## License
MIT
