"use strict";

(() => {
  const layout = new URLSearchParams(location.search).get("layout");
  if (layout !== "a" && layout !== "b") return;

  const find = (id) => document.getElementById(id);
  const product = find("product-form");
  const quantity = find("quantity");
  const review = find("order-review");
  const openReview = find("open-review");
  const checkout = find("checkout-form");
  const email = find("demo-email");
  const place = find("place-order");
  const error = find("checkout-error");
  const confirmation = find("order-confirmation");
  const savedOrderLink = find("saved-order-link");
  const sizes = [...product.querySelectorAll('input[name="size"]')];
  const unitCents = Number(find("unit-price").dataset.cents);
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });
  const storageKey = "common-canvas-demo-orders-v1";
  let selection = null;
  let reviewing = layout === "b";
  let storageAvailable = true;
  let orders = [];

  const total = (cents) => money.format(cents / 100);
  const describe = ({ size, count, cents }) =>
    `White T-shirt · Size ${size} · Quantity ${count} · ${total(cents)}`;
  const showError = (message) => {
    error.hidden = !message;
    error.textContent = message;
  };
  const readOrders = () => {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    const validOrder = (order) =>
      order &&
      typeof order.reference === "string" &&
      sizes.some((size) => size.value === order.size) &&
      Number.isInteger(order.count) &&
      Number.isSafeInteger(order.cents);
    if (!Array.isArray(saved) || !saved.every(validOrder))
      throw new Error("Invalid order history");
    return saved;
  };
  const renderHistory = () => {
    const list = find("history-list");
    list.replaceChildren(
      ...[...orders].reverse().map((order) => {
        const row = document.createElement("li");
        row.id = `order-${order.reference}`;
        row.tabIndex = -1;
        row.textContent = `${order.reference} · ${describe(order)}`;
        return row;
      }),
    );
    find("history-status").textContent = storageAvailable
      ? orders.length
        ? "Saved in this browser."
        : "No demo orders yet."
      : "Order history is unavailable. Enable browser storage to save demo orders.";
  };
  const render = (message) => {
    find("bag-count").textContent = String(selection?.count ?? 0);
    find("bag-status").textContent = message;
    const items = find("bag-items");
    items.replaceChildren();
    if (selection) {
      const item = document.createElement("li");
      item.textContent = describe(selection);
      items.append(item);
    }
    find("bag-total").textContent =
      `Demo total: ${total(selection?.cents ?? 0)}`;
    find("clear-bag").disabled = !selection;
    openReview.disabled = !selection;
    place.disabled = !selection || !storageAvailable;
    review.hidden = !reviewing;
    find("review-summary").textContent = selection
      ? describe(selection)
      : "Add a shirt to your demo bag to continue.";
  };

  find("checkout-mode").hidden = false;
  find("layout-name").textContent =
    layout === "a"
      ? "Layout A · Guided checkout"
      : "Layout B · One-page checkout";
  const switchLayout = find("switch-layout");
  switchLayout.href = layout === "a" ? "?layout=b" : "?layout=a";
  switchLayout.textContent = layout === "a" ? "Try Layout B" : "Try Layout A";
  find("quantity-control").hidden = false;
  find("legacy-disclaimer").hidden = true;
  find("legacy-bag-help").hidden = true;
  find("bag-total").hidden = false;
  find("order-history").hidden = false;
  openReview.hidden = layout === "b";
  try {
    orders = readOrders();
  } catch {
    storageAvailable = false;
  }
  renderHistory();
  render("Your demo bag is empty. Choose a size and quantity.");

  if (layout === "b") {
    find("demo-bag").after(review);
  } else {
    find("style-ideas").after(review);
  }

  product.addEventListener("submit", (event) => {
    event.preventDefault();
    const size = sizes.find((input) => input.checked);
    const count = quantity.valueAsNumber;
    const validQuantity = Number.isInteger(count) && count >= 1 && count <= 10;
    find("size-error").hidden = Boolean(size);
    sizes.forEach((input) =>
      size
        ? input.removeAttribute("aria-invalid")
        : input.setAttribute("aria-invalid", "true"),
    );
    find("quantity-error").hidden = validQuantity;
    if (validQuantity) quantity.removeAttribute("aria-invalid");
    else quantity.setAttribute("aria-invalid", "true");
    if (!size || !validQuantity) {
      (size ? quantity : sizes[0]).focus();
      return;
    }

    selection = { size: size.value, count, cents: unitCents * count };
    reviewing = layout === "b";
    confirmation.hidden = true;
    savedOrderLink.hidden = true;
    showError("");
    find("product-feedback").textContent =
      `Demo bag updated: size ${size.value}, quantity ${count}.`;
    render("Selection saved to your demo bag.");
    (layout === "a" ? openReview : find("review-title")).focus();
  });

  openReview.addEventListener("click", () => {
    reviewing = true;
    render("Review your size, quantity and total.");
    find("review-title").focus();
    find("review-title").scrollIntoView({ block: "start" });
  });
  find("edit-order").addEventListener("click", () => {
    (sizes.find((input) => input.checked) ?? sizes[0]).focus();
    if (layout === "a" && selection) {
      reviewing = false;
      render("Update your selection, then reopen review.");
    }
  });
  find("clear-bag").addEventListener("click", () => {
    selection = null;
    reviewing = layout === "b";
    showError("");
    render("Your demo bag is empty. Choose a size and quantity.");
    (sizes.find((input) => input.checked) ?? sizes[0]).focus();
  });
  checkout.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selection || !storageAvailable) return;
    const fakeEmail =
      email.validity.valid &&
      /^[^@\s]+@example\.test$/i.test(email.value.trim());
    if (!fakeEmail) {
      email.setAttribute("aria-invalid", "true");
      showError("Enter a fake example.test email, such as demo@example.test.");
      email.focus();
      return;
    }
    let order;
    try {
      order = {
        ...selection,
        reference: `CC-${layout.toUpperCase()}-${crypto.randomUUID().split("-").slice(0, 2).join("-").toUpperCase()}`,
      };
      const next = [...readOrders(), order];
      localStorage.setItem(storageKey, JSON.stringify(next));
      orders = next;
    } catch {
      showError(
        "The demo order could not be saved. Check browser storage and try again.",
      );
      return;
    }
    selection = null;
    email.value = "";
    email.removeAttribute("aria-invalid");
    showError("");
    render("Demo order saved. Your bag is empty.");
    renderHistory();
    confirmation.textContent = `Demo order saved · ${order.reference} · ${total(order.cents)}`;
    confirmation.hidden = false;
    savedOrderLink.href = `#order-${order.reference}`;
    savedOrderLink.hidden = false;
    confirmation.focus();
  });
})();
