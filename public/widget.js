/* Chat button for a business's website. Loaded by one line of code:
 *   <script src="https://APP/widget.js" data-business="SLUG" async></script>
 *
 * It only adds a button and an iframe. The chat runs inside the iframe, on our
 * own address, so the website cannot read the chat and we cannot read the
 * website. Plain JavaScript with no build step, because it runs on any site.
 */
(() => {
  const script = document.currentScript;
  const slug = script?.dataset.business;
  if (!slug || document.getElementById("customer-bot")) return;
  const app = new URL(script.src).origin;

  // "all: initial" keeps the website's own styles from changing our button.
  // Styles are set from code, which also works on sites that block inline CSS.
  const add = (tag, css, parent) => {
    const element = document.createElement(tag);
    element.style.cssText = `all: initial; ${css}`;
    parent.append(element);
    return element;
  };

  function start() {
    const root = add("div", "position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;", document.body);
    root.id = "customer-bot";

    const button = add(
      "button",
      `display: flex; align-items: center; justify-content: center; width: 56px; height: 56px;
       border-radius: 50%; background: #1f49d6; cursor: pointer; box-shadow: 0 4px 16px rgb(0 0 0 / 0.25);`,
      root,
    );
    button.type = "button";
    // "all: initial" also removes the ring that shows keyboard users where they are.
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) button.style.outline = "3px solid #111";
      button.style.outlineOffset = "2px";
    });
    button.addEventListener("blur", () => (button.style.outline = "none"));

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.style.cssText = "width: 26px; height: 26px; fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;";
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    icon.append(path);
    button.append(icon);

    let frame;
    const isOpen = () => frame !== undefined && frame.style.display !== "none";

    function show(open) {
      if (open && !frame) {
        // Made on the first tap, so the chat never slows the website down.
        frame = add(
          "iframe",
          `position: fixed; right: 16px; bottom: 88px; width: min(380px, calc(100vw - 32px));
           height: min(600px, calc(100vh - 104px)); height: min(600px, calc(100dvh - 104px));
           border-radius: 16px; background: #fff; box-shadow: 0 8px 32px rgb(0 0 0 / 0.25);`,
          root,
        );
        frame.title = "Chat";
        frame.src = `${app}/widget/${encodeURIComponent(slug)}`;
      }
      if (frame) frame.style.display = open ? "block" : "none";
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Close chat" : "Chat with us");
      path.setAttribute(
        "d",
        open ? "M18 6 6 18M6 6l12 12" : "M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z",
      );
    }

    function close() {
      show(false);
      button.focus();
    }

    show(false);
    button.addEventListener("click", () => show(!isOpen()));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) close();
    });
    // The page cannot see keys pressed inside the chat, so the chat says so.
    window.addEventListener("message", (event) => {
      if (event.origin === app && event.source === frame?.contentWindow && event.data === "customer-bot:close") close();
    });
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
