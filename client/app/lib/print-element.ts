/**
 * Print one part of the page — a report or a ledger shown in a dialog — on a
 * page of its own: a title, then the element's markup with the app's styles,
 * in a hidden frame so nothing else on screen goes to the printer.
 */
export function printElement(element: HTMLElement, title: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }

  const styles = Array.from(
    document.querySelectorAll('style, link[rel="stylesheet"]'),
  )
    .map((node) => node.outerHTML)
    .join("");
  const heading = document.createElement("h1");
  heading.textContent = title;
  doc.open();
  doc.write(
    `<!doctype html><html dir="${document.documentElement.dir}" class="light"><head><meta charset="utf-8"><title></title>${styles}` +
      `<style>body{background:#fff;color:#000;padding:16px;font-size:12px}h1{font-size:16px;font-weight:600;margin-bottom:12px}.overflow-x-auto{overflow:visible!important}</style>` +
      `</head><body>${heading.outerHTML}${element.outerHTML}</body></html>`,
  );
  doc.close();

  const run = () => {
    win.focus();
    win.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // Wait for the copied stylesheets before printing.
  if (doc.readyState === "complete") setTimeout(run, 300);
  else frame.addEventListener("load", run);
}
