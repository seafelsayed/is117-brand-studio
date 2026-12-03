"use strict";

const find = (id) => document.getElementById(id);
const compact = new URLSearchParams(location.search).get("layout") === "b";
const form = find("outfit-form");
const selectionPanel = find("selection-panel");
const summaryPanel = find("summary-panel");
const sizeInput = find("shirt-size");
const quantityInput = find("shirt-quantity");
const confirmation = find("confirmation");
const savedList = find("saved-list");
const savedStatus = find("saved-status");
const saveError = find("save-error");
const unitCents = Number(find("unit-price").dataset.cents);
const storageKey = "common-canvas-group-plans-v1";
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const sizes = new Set(["S", "M", "L", "XL"]);
const styles = new Map([
  ["", "None"],
  ["easy", "Keep it easy"],
  ["layer", "Leave it open"],
  ["extra", "A little bit of you"],
]);
const money = (cents) => currency.format(cents / 100);
const rowId = (reference) => `plan-${reference}`;
const validQuantity = (value) =>
  Number.isInteger(value) && value >= 1 && value <= 5;
const describe = (plan) =>
  `${plan.reference} · Size ${plan.size} · Quantity ${plan.quantity} · ${styles.get(plan.style)} · ${money(plan.totalCents)}`;
let plans = [];

function readPlans() {
  const stored = localStorage.getItem(storageKey);
  if (!stored) return [];
  const data = JSON.parse(stored);
  if (
    data?.version !== 1 ||
    !Array.isArray(data.plans) ||
    !data.plans.every(
      (plan) =>
        plan &&
        /^CC-G-[A-F0-9]{12}$/.test(plan.reference) &&
        sizes.has(plan.size) &&
        validQuantity(plan.quantity) &&
        styles.has(plan.style) &&
        Number.isSafeInteger(plan.unitCents) &&
        plan.unitCents > 0 &&
        Number.isSafeInteger(plan.totalCents) &&
        plan.totalCents === plan.unitCents * plan.quantity,
    )
  ) {
    throw new Error("Invalid saved plan data");
  }
  return data.plans;
}

function replacePlans(next) {
  if (next.length)
    localStorage.setItem(
      storageKey,
      JSON.stringify({ version: 1, plans: next }),
    );
  else localStorage.removeItem(storageKey);
  plans = next;
}

function renderPlans(message) {
  savedList.replaceChildren();
  for (const plan of [...plans].reverse()) {
    const row = document.createElement("li");
    row.id = rowId(plan.reference);
    row.tabIndex = -1;
    const details = document.createElement("p");
    details.textContent = describe(plan);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = `Clear plan ${plan.reference}`;
    remove.addEventListener("click", () => {
      try {
        replacePlans(
          readPlans().filter(({ reference }) => reference !== plan.reference),
        );
        if (find("saved-plan-link").hash === `#${row.id}`)
          confirmation.hidden = true;
        renderPlans("Demo plan cleared.");
        find("saved-title").focus();
      } catch {
        savedStatus.textContent = "Could not clear the saved plan. Try again.";
      }
    });
    row.append(details, remove);
    savedList.append(row);
  }
  savedStatus.textContent =
    message ??
    (plans.length ? "Saved in this browser." : "No saved outfit plans yet.");
}

function choices() {
  const quantity = quantityInput.valueAsNumber;
  return {
    size: sizeInput.value,
    quantity,
    style: form.elements.styling.value,
    unitCents,
    totalCents: quantity * unitCents,
  };
}

function renderSummary() {
  const current = choices();
  find("summary-size").textContent = current.size || "Choose a size";
  find("summary-quantity").textContent = validQuantity(current.quantity)
    ? current.quantity
    : "Enter 1–5";
  find("summary-style").textContent = styles.get(current.style);
  find("summary-total").textContent = validQuantity(current.quantity)
    ? money(current.totalCents)
    : "—";
}

function setInvalid(input, messageId, invalid) {
  find(messageId).hidden = !invalid;
  if (invalid) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function showSelection() {
  selectionPanel.hidden = false;
  summaryPanel.hidden = !compact;
}

function validate() {
  const invalidSize = !sizes.has(sizeInput.value);
  const invalidQuantity = !validQuantity(quantityInput.valueAsNumber);
  setInvalid(sizeInput, "size-error", invalidSize);
  setInvalid(quantityInput, "quantity-error", invalidQuantity);
  if (!invalidSize && !invalidQuantity) return true;
  showSelection();
  (invalidSize ? sizeInput : quantityInput).focus();
  return false;
}

if (compact) {
  find("main").classList.add("planner-inline");
  find("layout-label").textContent = "Layout B · One-page planner";
  find("other-layout").textContent = "Try Layout A";
  find("other-layout").href = "?layout=a";
  find("review-plan").hidden = true;
  find("jump-to-save").hidden = false;
  find("edit-plan").hidden = true;
}
showSelection();
form.hidden = false;
renderSummary();
try {
  plans = readPlans();
  renderPlans();
} catch {
  renderPlans("Saved plans are unavailable in this browser.");
}

form.addEventListener("input", () => {
  if (sizes.has(sizeInput.value)) setInvalid(sizeInput, "size-error", false);
  if (validQuantity(quantityInput.valueAsNumber))
    setInvalid(quantityInput, "quantity-error", false);
  renderSummary();
  saveError.hidden = true;
  confirmation.hidden = true;
});
find("review-plan").addEventListener("click", () => {
  if (!validate()) return;
  renderSummary();
  selectionPanel.hidden = true;
  summaryPanel.hidden = false;
  find("summary-title").focus();
});
find("jump-to-save").addEventListener("click", () => {
  if (!validate()) return;
  renderSummary();
  find("summary-title").focus();
});
find("edit-plan").addEventListener("click", () => {
  showSelection();
  sizeInput.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validate()) return;
  if (!compact && summaryPanel.hidden) {
    find("review-plan").click();
    return;
  }
  const reference = `CC-G-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
  const plan = { ...choices(), reference };
  try {
    replacePlans([...readPlans(), plan]);
  } catch {
    saveError.textContent =
      "The plan could not be saved in this browser. Your choices are still here.";
    saveError.hidden = false;
    return;
  }
  form.reset();
  renderSummary();
  showSelection();
  renderPlans();
  saveError.hidden = true;
  find("confirmation-details").textContent = describe(plan);
  find("saved-plan-link").href = `#${rowId(reference)}`;
  confirmation.hidden = false;
  find("confirmation-title").focus();
});

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  try {
    plans = readPlans();
    renderPlans();
    if (
      !plans.some(
        ({ reference }) =>
          find("saved-plan-link").hash === `#${rowId(reference)}`,
      )
    )
      confirmation.hidden = true;
  } catch {
    plans = [];
    renderPlans("Saved plans are unavailable in this browser.");
  }
});
