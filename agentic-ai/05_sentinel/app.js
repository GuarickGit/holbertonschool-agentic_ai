"use strict";

// Données relevées le 14/12/2026 avec l'outil MCP fetch_github_issues
// (microsoft/vscode). La page n'appelle pas l'API GitHub.
const issues = [
  {
    number: 353428,
    title: "Changed file not listed when agent changes source via shell command; restore fails to revert edits",
    state: "open",
    labels: [],
    author: "DioF",
    created_at: "2026-12-14T08:20:17Z",
    url: "https://github.com/microsoft/vscode/issues/353428"
  },
  {
    number: 353426,
    title: "Copilot with custom endpoint Claude Opus 5.5 struggles identity crisis",
    state: "open",
    labels: [],
    author: "aol-nnov",
    created_at: "2026-12-14T06:30:48Z",
    url: "https://github.com/microsoft/vscode/issues/353426"
  },
  {
    number: 353425,
    title: "file management panel",
    state: "open",
    labels: ["info-needed"],
    author: "sammy1607",
    created_at: "2026-12-14T05:58:53Z",
    url: "https://github.com/microsoft/vscode/issues/353425"
  },
  {
    number: 353424,
    title: "Show last interaction time instead of creation time in Chat Sessions",
    state: "open",
    labels: [],
    author: "StefanOroel",
    created_at: "2026-12-14T05:51:11Z",
    url: "https://github.com/microsoft/vscode/issues/353424"
  },
  {
    number: 353420,
    title: "Expose Reload Window and Restart Extension Host where they can be reached when an extension wedges the window",
    state: "open",
    labels: [],
    author: "Sergey-Bar",
    created_at: "2026-12-14T04:22:10Z",
    url: "https://github.com/microsoft/vscode/issues/353420"
  }
];

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC"
});

// Les titres, labels et auteurs viennent de tiers : ils sont toujours insérés
// avec textContent, jamais avec innerHTML.
function createElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) {
    element.textContent = text;
  }
  if (className) {
    element.className = className;
  }
  return element;
}

function createCell(label, className, ...children) {
  const cell = createElement("td", undefined, className);
  cell.dataset.label = label;
  cell.append(...children);
  return cell;
}

function createLink(url, text) {
  const link = createElement("a", text);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function createLabels(labels) {
  if (labels.length === 0) {
    return [createElement("span", "Aucun", "muted")];
  }
  return labels.map((label) => createElement("span", label, "label"));
}

function createRow(issue) {
  const row = document.createElement("tr");
  const stateText = issue.state === "open" ? "Ouverte" : "Fermée";

  row.append(
    createCell("N°", "cell-number", `#${issue.number}`),
    createCell("Titre", "cell-title", createLink(issue.url, issue.title)),
    createCell("État", "", createElement("span", stateText, `state state-${issue.state}`)),
    createCell("Labels", "", ...createLabels(issue.labels)),
    createCell("Auteur", "", issue.author),
    createCell("Créée le (UTC)", "cell-date", dateFormatter.format(new Date(issue.created_at)))
  );
  return row;
}

function renderDashboard() {
  document.getElementById("stat-total").textContent = issues.length;
  document.getElementById("stat-unlabeled").textContent =
    issues.filter((issue) => issue.labels.length === 0).length;
  document.getElementById("stat-info-needed").textContent =
    issues.filter((issue) => issue.labels.includes("info-needed")).length;

  document.getElementById("issues-body").append(...issues.map(createRow));
}

renderDashboard();
