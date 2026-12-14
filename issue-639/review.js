// Local design study. All choices, checks and outcomes stay in this tab.
const nav = document.querySelector("nav");
const main = document.querySelector("main");
const view = document.body.dataset.view;
const params = new URLSearchParams(location.search);
let stepped = view === "stepped" || (view === "showcase" && params.get("view") === "stepped");
let multiple = params.get("state") === "multiple";
document.documentElement.dataset.theme = params.get("theme") === "dark" ? "dark" : "light";

const icons = {
  account: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  route: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  group: '<path d="M3 21V8l9-5 9 5v13ZM7 21V11h10v10M7 14h10M7 17h10"/>',
  commitment: '<path d="m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 4.5l9 5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h3"/>',
  cashback: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M20 4 4 20"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  edit: '<path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/>',
  later: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  mark: Array.from({ length: 8 }, (_, i) =>
    `<path transform="rotate(${i * 45} 12 12)" d="M12 8.4C12 6.2 12.5 4.5 13.9 3.5C14.9 2.8 16 3.5 15.5 4.5"/>`
  ).join("") + '<circle cx="12" cy="12" r="3.2" fill="var(--violet)" stroke="none"/>',
};
const icon = name => `<svg class="${name}" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const key = label => `<kbd aria-hidden="true">${label}</kbd>`;
const shortcut = label => stepped ? key(label) : "";
const figure = value => `<span class="tabular-nums">${value}</span>`;
const item = "Orbit Wireless Earbuds";
const rates = ["5%", "6%", "7%", "8%", "10%", "Custom", "Review later"];
const matches = [
  { code: "DL-2048 · CM-3182", payout: "$84.00", left: "3 units left" },
  { code: "DL-2063 · CM-3240", payout: "$82.50", left: "1 unit left" },
];
const labels = {
  account: "Retailer account", route: "Destination", group: "Buyer group account",
  commitment: "Item & commitment", card: "Payment card", cashback: "Cashback",
};
const sections = Object.keys(labels);
const questions = {
  account: "Which Amazon account placed this order?",
  route: "Where will Amazon send the item?",
  group: "Which buyer group account is this for?",
  commitment: "Which commitment should this item use?",
  card: "Which card did you use?",
  cashback: "What cashback rate applies to this order?",
};
const dot = '<span class="separator">·</span>';
let choices, selected, active, searching, dirty, checking, checkTimer;

function reset() {
  clearTimeout(checkTimer);
  choices = {
    account: multiple ? ["Amazon Personal", "Amazon Business"] : ["Amazon Personal"],
    route: ["Ship direct to buyer group", "Reship from my address"],
    group: ["Main (Buying Group)"],
    commitment: multiple ? matches : matches.slice(0, 1),
    card: ["Prime Visa •••• 4821", "Skip payment card"],
    cashback: rates,
  };
  // No remembered account in the multiple-account example. ZIP, product,
  // last four digits and the rate on the receipt resolve the other choices.
  selected = { account: multiple ? -1 : 0, route: 0, group: 0, commitment: 0, card: 0, cashback: 0, custom: "" };
  active = stepped ? (multiple ? "account" : "cashback") : null;
  searching = dirty = checking = false;
  controls();
  render();
}

function controls() {
  const dark = document.documentElement.dataset.theme === "dark";
  const toggle = (id, label, on) => `<button data-action="${id}" aria-pressed="${on}">${label}</button>`;
  nav.innerHTML = `
    <div class="brand">${icon("mark")}stocktopus</div>
    ${view === "showcase" ? `<div role="group" aria-label="Design">
      ${toggle("flat", "One-shot", !stepped)}${toggle("steps", "Stepped", stepped)}</div>` : ""}
    <div role="group" aria-label="Order example">
      ${toggle("single", "Routine", !multiple)}${toggle("multi", "Multiple options", multiple)}
    </div>
    <button data-action="theme">${dark ? "Light" : "Dark"} theme</button>
    <button data-action="reset">Reset</button>`;
}

function header() {
  return `<header>
    ${icon("mark")}
    <div class="identity">
      <h1>Review order${stepped ? dot + item : ""}</h1>
      <small>Amazon${dot}${figure("112-4091823-7741205")}${dot}Dec 12, 2026</small>
    </div>
    <div class="total"><small>Order total</small>${figure("$79.99 USD")}</div>
    <button class="plain" aria-label="Close review" data-action="discard">${icon("close")}</button>
  </header>`;
}

function summary(id) {
  if (id === "account" && selected.account < 0) return "Choose an account";
  if (id === "commitment") {
    const deal = matches[selected.commitment];
    return deal ? `${figure(deal.code)}${dot}1 unit at ${figure(deal.payout)}` : "Link later";
  }
  if (id === "cashback") {
    if (selected.card === 1) return "Payment deferred";
    if (selected.cashback === 5) return validCustom() ? figure(selected.custom + "%") : "Enter a rate";
    if (selected.cashback === 6) return "Review later";
    return figure(rates[selected.cashback]) + dot + rateSource();
  }
  return choices[id][selected[id]];
}

function rateSource() {
  if (selected.explicitRate) return "This order only";
  return multiple ? "Wallet default" : "Shown by Amazon";
}

function buttons(id) {
  return `<div class="choices ${id}-choices" role="group" aria-label="${labels[id]}">
    ${choices[id].map((label, i) => {
      const chosen = selected[id] === i;
      const preset = id === "cashback" && i < 5;
      return `<button data-choice="${id}" data-index="${i}" aria-pressed="${chosen}">
        ${i < 5 ? shortcut(i + 1) : ""}
        ${!stepped && chosen ? icon("check") : ""}
        ${preset ? figure(label) : label}
      </button>`;
    }).join("")}
  </div>`;
}

function commitment() {
  const deal = matches[selected.commitment];
  const current = deal ? `<div class="match">
    <span class="tick">${icon("check")}</span>
    <div><strong>Matched commitment</strong> &nbsp;${figure(deal.code)}
      <small>1 of 1 unit allocated${dot}${deal.left} after this order</small>
    </div>
    <div class="payout"><small>Payout / unit</small>${figure(deal.payout)}</div>
  </div>` : "<small>No commitment linked. You can link this item later.</small>";
  return `${!stepped ? `<div class="item"><strong>${item}</strong>${figure("1 × $79.99")}</div>` : ""}
    ${current}
    <div class="links">
      <button class="link" data-action="search" aria-expanded="${searching}">${icon("edit")}
        ${searching ? "Cancel search" : deal ? "Change" : "Find commitment"} ${searching ? "" : shortcut("C")}</button>
      ${deal ? `<button class="link" data-action="later">${icon("later")}Link later</button>` : ""}
    </div>
    ${searching ? `<label for="search">Search deals or commitments</label>
      <input id="search" type="search" placeholder="Deal or commitment code" autocomplete="off">
      <div class="results">${choices.commitment.map((entry, i) =>
        `<button data-choice="commitment" data-index="${i}" aria-pressed="${entry === deal}">
          ${figure(entry.code)} · ${figure(entry.payout)} / unit ${entry === deal ? icon("check") : ""}
        </button>`).join("")}
        <small hidden>No matching commitments. Try another code or link later.</small>
      </div>` : ""}`;
}

function fields(id) {
  switch (id) {
    case "account":
      return buttons(id) + (multiple ? "" : "<small>Only Amazon account</small>");
    case "route":
      return buttons(id) + (selected.route === 0 ? "<small>Shipping ZIP matches the buyer group warehouse.</small>"
        : "<small>Amazon ships to you first. You send the item to the buyer group.</small>");
    case "group":
      return buttons(id);
    case "commitment":
      return commitment();
    case "card":
      return buttons(id) + (selected.card === 0 ? "<small>Matched in Wallet</small>" : "");
    case "cashback":
      if (selected.card === 1) return "<small>Choose a payment card to set cashback.</small>";
      return buttons(id) + (selected.cashback === 5 ? `
        <div class="custom"><label for="rate">Cashback percentage</label>
          <input id="rate" inputmode="decimal" aria-describedby="rate-error" autocomplete="off"> %
          <small id="rate-error" class="error"></small></div>` : "")
        + `<small>${selected.cashback === 6 ? "Review the rate later in Order Details." :
          "Amazon Visa" + dot + rateSource()}</small>`;
  }
}

function flatRow(id) {
  return `<section class="row">
    <h2>${icon(id)}${labels[id]}</h2>
    <div class="fields">${fields(id)}</div>
  </section>`;
}

function step(id) {
  const open = id === active;
  const complete = !(id === "account" && selected.account < 0) && !(id === "cashback" && !validCustom());
  return `<section class="step ${open ? "open" : ""}">
    <button class="summary" data-step="${id}" aria-expanded="${open}">
      <span class="node">${open ? icon(id) : complete ? icon("check") : icon(id)}</span>
      <span class="label">${labels[id]}</span>
      <span class="value">${open ? "" : summary(id)}</span>
      ${!open && id === "commitment" ? key("C") : ""}${icon("down")}
    </button>
    ${open ? `<div class="expanded">
      <h2>${questions[id]}</h2>
      ${fields(id)}
      <div class="advance"><button data-action="next">Continue ${key("Enter")}</button></div>
    </div>` : ""}
  </section>`;
}

function render(focus) {
  const top = main.querySelector(".body")?.scrollTop || 0;
  main.innerHTML = `<article role="dialog" aria-label="Review order" class="${stepped ? "stepped" : "one-shot"}">
    ${header()}
    <div class="body">${sections.map(stepped ? step : flatRow).join("")}</div>
    ${stepped ? `<div class="shortcuts">
      <span>${key("↑")} ${key("↓")} Move</span><span>${key("1")}–${key("5")} Choose</span>
      <span>${key("C")} Change commitment</span><span>${key("Esc")} Close</span>
    </div>` : ""}
    <footer>
      <button data-action="discard">Discard edits</button>
      <span role="status"></span>
      <button class="primary" data-action="save">Save order ${shortcut(navigator.platform.includes("Mac") ? "⌘ ↵" : "Ctrl ↵")}</button>
    </footer>
  </article>`;
  const input = document.querySelector("#rate");
  if (input) input.value = selected.custom;
  validate();
  main.querySelector(".body").scrollTop = top;
  if (focus) main.querySelector(focus)?.focus();
}

function validCustom() {
  return selected.card === 1 || selected.cashback !== 5 ||
    (/^\d+(\.\d+)?$/.test(selected.custom) && Number(selected.custom) <= 100);
}

function validate() {
  const error = validCustom() ? "" : "Enter a cashback rate from 0 to 100%.";
  const reason = selected.account < 0 ? "Choose a retailer account." : checking ? "Checking account…" : error;
  const save = main.querySelector('[data-action="save"]');
  if (!save) return;
  save.disabled = Boolean(reason);
  main.querySelector('[role="status"]').textContent = reason;
  const next = main.querySelector('[data-action="next"]');
  if (next) next.disabled = (active === "account" && selected.account < 0) || (active === "cashback" && !!error);
  const rate = document.querySelector("#rate");
  if (rate) {
    rate.setAttribute("aria-invalid", String(!!error));
    document.querySelector("#rate-error").textContent = error;
  }
}

function openStep(id) {
  active = id;
  searching = false;
  render(id ? `[data-step="${id}"]` : '[data-action="save"]');
  main.querySelector(".open")?.scrollIntoView({ block: "nearest" });
}

function advance() {
  if (main.querySelector('[data-action="next"]')?.disabled) return;
  // The ZIP and card are already matched. Skip resolved rows on Enter.
  if (selected.account < 0) openStep("account");
  else if (active !== "cashback" && selected.card === 0) openStep("cashback");
  else openStep(null);
}

function choose(id, index) {
  if (id === "account" && selected.account !== index) {
    checking = true;
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      checking = false;
      validate();
    }, 350);
  }
  if (id === "cashback") selected.explicitRate = true;
  if (selected[id] !== index || id === "cashback") dirty = true;
  selected[id] = index;
  searching = false;
  if (id === "commitment") render(stepped ? '[data-step="commitment"]' : '[data-action="search"]');
  else if (id === "cashback" && index === 5) render("#rate");
  else render(`[data-choice="${id}"][data-index="${index}"]`);
}

function search() {
  if (stepped) active = "commitment";
  searching = !searching;
  render(searching ? "#search" : '[data-action="search"]');
}

function finish(saved) {
  if (saved && !main.querySelector('[data-action="save"]:enabled')) return;
  if (!saved && dirty && !confirm("Discard your unsaved edits?")) return;
  main.innerHTML = `<article class="outcome">
    ${icon("mark")}<h1>${saved ? "Order saved in this demo" : "Review closed"}</h1>
    <p>No information was sent to Stocktopus.</p>
    <button data-action="reset">Reopen review</button>
  </article>`;
  main.querySelector("button").focus();
}

nav.addEventListener("click", event => {
  const action = event.target.closest("button")?.dataset.action;
  if (!action) return;
  if (action === "theme") {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    controls();
  } else {
    if (action === "steps" || action === "flat") stepped = action === "steps";
    if (action === "multi" || action === "single") multiple = action === "multi";
    reset();
  }
  if (stepped && active && action !== "theme") {
    main.querySelector(".open .summary").focus({ preventScroll: true });
  } else nav.querySelector(`[data-action="${action}"]`).focus();
});

main.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { step, choice, index, action } = button.dataset;
  if (step) openStep(step === active ? null : step);
  if (choice) choose(choice, Number(index));
  if (action === "search") search();
  if (action === "later") choose("commitment", -1);
  if (action === "next") advance();
  if (action === "save" || action === "discard") finish(action === "save");
  if (action === "reset") reset();
});

main.addEventListener("input", ({ target }) => {
  if (target.id === "rate") {
    selected.custom = target.value.trim();
    validate();
  }
  if (target.id === "search") {
    const query = target.value.trim().toLowerCase();
    const rows = main.querySelectorAll(".results button");
    rows.forEach(row => { row.hidden = !row.textContent.toLowerCase().includes(query); });
    main.querySelector(".results small").hidden = !!main.querySelector(".results button:not([hidden])");
  }
});

document.addEventListener("keydown", event => {
  if (!main.querySelector("footer") || event.altKey || event.isComposing) return;
  const { key, target, shiftKey } = event;
  if (event.ctrlKey || event.metaKey) {
    if (key === "Enter" && stepped) {
      event.preventDefault();
      finish(true);
    }
    return;
  }
  if (key === "Escape") {
    event.preventDefault();
    if (searching) search();
    else if (active) openStep(null);
    else finish(false);
    return;
  }
  if (target.id === "search" || target.closest(".results")) {
    const results = [...main.querySelectorAll(".results button:not([hidden])")];
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const next = results.indexOf(target) + (key === "ArrowDown" ? 1 : -1);
      (results[next] || document.querySelector("#search")).focus();
    } else if (key === "Enter" && target.id === "search") {
      event.preventDefault();
      results[0]?.click();
    }
    return;
  }
  if (target.id === "rate" && key !== "Enter") return;
  if (!stepped) return;
  const back = key === "Tab" && shiftKey && (target.closest(".open") || target === document.body);
  if (key === "ArrowUp" || key === "ArrowDown" || back) {
    event.preventDefault();
    const down = key === "ArrowDown";
    const index = active ? sections.indexOf(active) + (down ? 1 : -1) : down ? 0 : sections.length - 1;
    openStep(sections[(index + sections.length) % sections.length]);
  } else if (key.toLowerCase() === "c") {
    event.preventDefault();
    search();
  } else if (/^[1-5]$/.test(key) && active) {
    event.preventDefault();
    main.querySelector(`[data-choice="${active}"][data-index="${Number(key) - 1}"]`)?.click();
  } else if (key === "Enter" && active && !target.closest("nav, footer, header, .links, .results")
      && (!target.dataset.step || target.dataset.step === active)) {
    // Enter on a tabbed-to option selects it before the next Enter advances.
    if (target.matches('[data-choice][aria-pressed="false"]')) return;
    event.preventDefault();
    advance();
  }
});

reset();
