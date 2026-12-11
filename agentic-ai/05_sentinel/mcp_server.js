import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Le token est lu dans l'environnement (fichier .env chargé au lancement), jamais écrit dans le code
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

// 1. Identité du serveur
const server = new Server(
  { name: "github-ops", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// 2. La notice : ce que l'IA peut utiliser (réponse à tools/list)
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "fetch_github_issues",
      description:
        "Récupère les 5 dernières issues ouvertes (hors pull requests) d'un dépôt GitHub public : numéro, titre, état, labels, auteur, date de création et lien.",
      inputSchema: {
        type: "object",
        properties: {
          owner: {
            type: "string",
            description: "Propriétaire du dépôt (utilisateur ou organisation), ex. : facebook",
          },
          repo: {
            type: "string",
            description: "Nom du dépôt, ex. : react",
          },
        },
        required: ["owner", "repo"],
      },
    },
  ],
}));

// 3. L'exécution : ce que l'IA peut faire (réponse à tools/call)
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== "fetch_github_issues") {
    throw new Error(`Outil inconnu : ${request.params.name}`);
  }

  const { owner, repo } = request.params.arguments;

  // Les paramètres viennent de l'IA : on les encode avant de les placer dans l'URL
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?per_page=100`;

  // Panne réseau : fetch échoue sans recevoir aucune réponse (pas d'Internet, DNS, coupure)
  let response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: "application/vnd.github.v3+json",
      },
    });
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Erreur réseau : impossible de joindre l'API GitHub (${error.message}).`,
        },
      ],
      isError: true,
    };
  }

  // Erreur HTTP : GitHub a répondu, mais avec un code d'erreur (401, 403, 404...)
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    return {
      content: [
        {
          type: "text",
          text: `Erreur GitHub ${response.status} pour ${owner}/${repo} : ${errorBody.message || "aucun détail fourni"}.`,
        },
      ],
      isError: true,
    };
  }

  const data = await response.json();

  // L'API renvoie aussi les pull requests : on les écarte, puis on garde les 5 plus récentes
  const issues = data
    .filter((item) => !item.pull_request)
    .slice(0, 5)
    .map((issue) => ({
      number: issue.number,
      title: issue.title,
      state: issue.state,
      labels: issue.labels.map((label) => label.name),
      author: issue.user.login,
      created_at: issue.created_at,
      url: issue.html_url,
    }));

  return {
    content: [{ type: "text", text: JSON.stringify(issues, null, 2) }],
  };
});

// 4. Démarrage sur stdio
await server.connect(new StdioServerTransport());
