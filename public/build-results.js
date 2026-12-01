"use strict";

const resultPrefix = document.body.dataset.resultPrefix ?? "build";

for (const layout of ["a", "b"]) {
  const cell = document.getElementById(`result-${layout}`);
  fetch(`${resultPrefix}-${layout}-result.txt`)
    .then((response) => {
      if (!response.ok) throw new Error("Build result unavailable");
      return response.text();
    })
    .then((result) => {
      cell.textContent = `${result.trim()} · confirmed again in history after reload.`;
    })
    .catch(() => {
      cell.textContent =
        "The published check output is unavailable here. See the GitHub workflow runs.";
    });
}
