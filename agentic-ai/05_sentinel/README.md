# Opération Sentinel : l'agent d'audit autonome

Projet final de la semaine 1 (Agentic Ops). Notions vues dans ce projet : ce que c'est, à quoi ça sert, et une analogie tirée de **Final Fantasy VII** quand elle aide à s'en souvenir.

> **Note :** projet réalisé avec **Claude Code** (extension VS Code, sous WSL) à la place de GitHub Copilot. Les instructions de l'agent sont donc dans `CLAUDE.md` au lieu de `.github/copilot-instructions.md`. Le serveur MCP est déclaré dans `.mcp.json` (pour Claude Code), en plus de `.vscode/mcp.json` (le livrable demandé).

## L'univers des analogies

| Notion                                      | Image FFVII                                                                                         |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Instructions persistantes (`CLAUDE.md`)     | Le **briefing d'Avalanche**, relu au QG avant chaque mission                                        |
| Token et moindre privilège                  | Une **carte d'accès de la tour Shinra** : gardée sur soi, et qui n'ouvre que les étages nécessaires |
| `isError: true`                             | Le **« Miss »** affiché en combat                                                                   |
| La boucle ReAct                             | La **jauge ATB** : observer, choisir une action, voir le résultat                                   |
| Corriger le contexte plutôt que le résultat | Changer les **Matérias** avant de repartir, plutôt que rejouer chaque combat                        |

---

## 1. Les instructions persistantes : le cerveau de l'agent

Un LLM est **amnésique** (_stateless_). Ses poids sont figés, et il ne garde rien d'une conversation à l'autre. Pour qu'un agent retrouve ses règles à chaque session, on les écrit dans un fichier que l'outil charge automatiquement.

| Copilot                           | Claude Code                                      |
| --------------------------------- | ------------------------------------------------ |
| `.github/copilot-instructions.md` | `CLAUDE.md` (à la racine) ou `.claude/CLAUDE.md` |
| Lu à chaque requête `@workspace`  | Chargé au début de chaque conversation           |

Ces fichiers sont versionnés avec le code. Toute l'équipe a donc le même agent, avec le même persona, les mêmes règles et les mêmes standards : c'est la **standardisation**.

**L'import `@fichier`** : dans `CLAUDE.md`, la mention `@CODING_STANDARDS.md` est remplacée par le contenu de ce fichier. Les standards sont chargés avec les règles, sans que l'agent ait à penser à les ouvrir.

- Le chemin part du fichier qui contient l'import.
- Un import écrit entre backticks ou dans un bloc de code est **ignoré**.
- Pour vérifier : `/context` liste les fichiers mémoire chargés. Un import raté ne provoque aucune erreur.

**Séparer comportement et standards** : `CLAUDE.md` dit qui est l'agent et ce qu'il doit faire. `CODING_STANDARDS.md` dit comment écrire le code. Chaque règle n'est écrite qu'à un seul endroit, pour que deux versions ne finissent pas par se contredire.

> **Attention :** une règle écrite est une consigne, pas un verrou. Rien n'empêchait techniquement l'agent de lire `.env` (Task 2).

> **Analogie :** le briefing d'Avalanche au QG. Chaque membre le relit avant de partir : le nom de l'opération, l'objectif, ce qui est interdit. Sans lui, chacun improvise.

---

## 2. Le serveur MCP : donner des mains à l'agent

- **Tool** : une action que l'IA peut déclencher, avec des paramètres qu'elle choisit.
- **Resource** : des données en lecture seule, sans paramètres à remplir.

Un serveur MCP en Node (SDK 1.x, avec la classe `Server`) se compose de 4 blocs :

| Bloc                       | Rôle                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| Identité                   | Le nom, la version, et `capabilities: { tools: {} }`                     |
| La notice (`tools/list`)   | `name`, `description` (ce que l'IA lit pour décider) et `inputSchema`    |
| L'exécution (`tools/call`) | Un seul handler pour tous les appels, aiguillé par `request.params.name` |
| Le démarrage               | `server.connect(new StdioServerTransport())`                             |

**`inputSchema`** : le JSON Schema des **arguments** (leurs types, ceux qui sont obligatoires). Il force l'IA à envoyer exactement ce dont l'outil a besoin. Il ne décrit pas la réponse.

**stdio** : le client lance le serveur comme un processus enfant et lui parle en JSON-RPC par l'entrée et la sortie standard. Aucun port réseau n'est ouvert : c'est le transport recommandé en local.

- `console.log()` est **interdit** : la sortie standard est le canal du protocole, et du texte brut le corromprait. Pour déboguer, on utilise `console.error()`, qui écrit sur un canal séparé.

**Brancher le serveur :**

|                       | VS Code (Copilot)             | Claude Code             |
| --------------------- | ----------------------------- | ----------------------- |
| Fichier               | `.vscode/mcp.json`            | `.mcp.json` à la racine |
| Clé de premier niveau | `servers`                     | `mcpServers`            |
| Vérification          | Liste des Tools du mode Agent | `/mcp`                  |

- `/usr/bin/env node` convient quand l'outil tourne sous Linux (VS Code connecté à WSL). `wsl.exe` ne sert que si l'outil tourne côté Windows et le serveur côté WSL.
- Le serveur lit son code et son `.env` **au lancement**. Après une modification : `/mcp` > le serveur > **Reconnect**.

---

## 3. Les secrets : le token hors du code

La règle : le token ne doit **jamais** être écrit dans le code ni poussé sur GitHub.

| Élément                    | Rôle                                                                             |
| -------------------------- | -------------------------------------------------------------------------------- |
| `.gitignore`               | Contient `.env` : Git ne voit jamais ce fichier. À créer **avant** `.env`.       |
| `.env`                     | `GITHUB_TOKEN=...`, sans espace ni guillemets                                    |
| `node --env-file=.env`     | Node place les variables du fichier dans `process.env` avant de lancer le script |
| `process.env.GITHUB_TOKEN` | Le code utilise le token sans le contenir                                        |

- `--env-file` se place **avant** le chemin du script. Après, il serait transmis au script comme un simple argument.
- Il ne remplace pas une variable déjà définie dans l'environnement.
- Les lignes qui commencent par `#` sont ignorées.
- `.gitignore` protège de Git, pas de l'agent, qui peut lire le fichier. On ne colle jamais un token dans un prompt.

**Le moindre privilège** : un token classic avec le scope `repo` donne un contrôle total, en lecture **et** en écriture, y compris sur les dépôts privés. Pour lire les issues d'un dépôt public, un token **sans aucun scope** suffit. S'il fuit, il ne permet rien d'autre.

> **Analogie :** une carte d'accès de la tour Shinra. Tu la gardes sur toi (dans `.env`), tu ne la scotches pas sur la porte (dans le code). Et pour aller dans le hall, tu ne prends pas celle qui ouvre l'étage du Président.

---

## 4. Appeler une API depuis un outil

```javascript
const response = await fetch(url, {
  headers: {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: "application/vnd.github.v3+json",
  },
});
```

- **`await`** : on attend la réponse du réseau sans bloquer Node.
- **Les pull requests** : pour l'API GitHub, chaque pull request est aussi une issue. L'endpoint `/issues` renvoie donc les deux, et une pull request se repère à sa clé `pull_request`. On en demande davantage (`per_page=100`), on retire les pull requests, puis on garde les 5 premières.
- **Ne renvoyer que l'utile** : tout ce que l'outil renvoie entre dans le contexte de l'IA, donc coûte des tokens. On garde 7 champs par issue, au lieu des dizaines que renvoie GitHub. Face à une grosse source (500 000 lignes), c'est au **serveur** de limiter sa réponse : pagination, filtres, champs utiles.
- **Zero Trust** : les paramètres viennent de l'IA. `encodeURIComponent` les encode avant de les placer dans l'URL : `o/../x` devient `o%2F..%2Fx` et reste un simple nom.
- **Les redirections** : `facebook/react` a renvoyé des liens vers `react/react`. GitHub redirige les anciennes adresses d'un dépôt déplacé, et `fetch` suit les redirections tout seul.

---

## 5. Gérer les erreurs : le Self-Healing

**Point clé : `fetch` ne lève pas d'erreur sur un 401 ou un 404.** Pour lui, le serveur a bien répondu. Il ne lève une erreur que s'il n'obtient **aucune** réponse.

| Cas                                 | Détection                                                     |
| ----------------------------------- | ------------------------------------------------------------- |
| Erreur HTTP (401, 403, 404…)        | `if (!response.ok)`. `ok` vaut vrai pour les codes 200 à 299. |
| Panne réseau (pas d'Internet, DNS…) | Un `try/catch` autour du `fetch` seul                         |

**`isError: true`**, au même niveau que `content`, est le nom exact du standard MCP. Sans lui, l'IA prend le texte d'erreur pour une donnée valide. `error: true`, `success: false` ou `status: 500` seraient ignorés.

| `throw new Error(...)`                              | `return { content, isError: true }`            |
| --------------------------------------------------- | ---------------------------------------------- |
| Erreur du **protocole** : l'appel lui-même a échoué | **Résultat** de l'outil, marqué comme un échec |
| Pour un outil inconnu                               | Pour une API en erreur ou une erreur métier    |

**Le Test du Chaos (token saboté) :**

- **Avant** : `data.filter is not a function`. Node ne plante pas, car le SDK attrape l'erreur. Mais l'agent ne comprend pas la cause et doit enquêter seul.
- **Après** : `Erreur GitHub 401 pour facebook/react : Bad credentials.` La pastille passe au rouge dans Claude Code, l'agent comprend tout de suite et n'invente rien, et le serveur reste **Connected**.

Un agent qui tourne en boucle d'erreurs reçoit le plus souvent des messages inexploitables. Un bon message est **précis** (le code, la cause, une piste), sans exposer de détails internes du serveur.

**La syntaxe :**

- `let response;` avant le `try` : une variable déclarée entre les accolades n'existerait plus après elles.
- `.catch(() => ({}))` : si le corps de l'erreur n'est pas du JSON, on le remplace par un objet vide. Les parenthèses autour de `{}` indiquent un objet, et non le bloc d'une fonction.

> **Analogie :** le « Miss » en combat. Si le jeu affichait juste « 0 », tu croirais que l'attaque a touché pour zéro dégât. `isError` est le « Miss » : il dit que l'action a échoué, pas qu'elle a donné un résultat vide.

---

## 6. L'agent au travail

**Assistant ou agent** : un assistant répond. Un agent **planifie** une suite d'actions et **agit** avec des outils.

**La boucle ReAct** (_Reasoning + Acting_) : raisonner, agir (appeler un outil), observer le résultat, puis recommencer. Dans Claude Code, les « Thought for… » sont les phases de raisonnement, et les blocs `Bash` ou `Github-ops` sont les actions.

**Le mode Agent** : sous Copilot, il faut le choisir pour que l'IA puisse utiliser des outils et créer des fichiers. Dans Claude Code, c'est le fonctionnement par défaut. Le bouton **Manual / Auto** ne règle pas ce que l'agent _peut_ faire : il règle s'il demande la permission avant d'agir.

**HITL (Human-In-The-Loop)** : une action critique attend l'approbation d'un humain avant de s'exécuter. Le mode Manual a montré le script qui lisait `.env` **avant** qu'il s'exécute.

Ce que l'agent a fait de lui-même à la Task 3 :

- le navigateur headless de WSL ne démarrait pas, alors il est passé par Edge côté Windows pour vérifier le rendu ;
- il a évité `innerHTML` : les titres d'issues sont écrits par n'importe qui sur GitHub, et un titre piégé pourrait exécuter du code dans la page.

> **Analogie :** la jauge ATB. À chaque tour, on observe le combat, on choisit une action, on voit le résultat, puis on recommence avec ce qu'on a appris.

---

## 7. Task 3 : on a corrigé le contexte, pas le résultat

Le prompt de l'énoncé est volontairement ultra-concis :

```
Récupère les issues du projet microsoft/vscode via ton outil, puis génère le dashboard comme défini dans tes instructions.
```

**Le premier essai**, avec les seules instructions de la Task 0 : l'agent a créé les fichiers dans un sous-dossier `dashboard/`, avec un quatrième fichier, `data.js`, pour les données. Ses choix étaient défendables, mais ils ne correspondaient pas aux livrables : `index.html`, `app.js` et `style.css` dans `05_sentinel/`, avec les données injectées dans ces fichiers.

**La cause** : les instructions ne définissaient pas le dashboard, puisque la Task 0 ne le demandait pas. La solution officielle a le même manque : ses instructions imposent l'ordre des actions (l'outil d'abord), mais ne nomment jamais les fichiers.

**Notre correction** : on a ajouté une section « Dashboard de suivi » à `CLAUDE.md`. Elle précise l'outil à utiliser, les 3 fichiers à créer à la racine et rien d'autre, les données dans `app.js`, et interdit le token comme les appels à l'API depuis la page. On a supprimé le premier résultat, puis relancé **exactement le même prompt**. Les 3 fichiers attendus ont été créés à la racine.

**Pourquoi corriger le contexte et pas le résultat** : déplacer les fichiers à la main n'aurait réglé que cette fois-là. Avec le contexte corrigé, le même prompt court donne le bon résultat à chaque génération. C'est la démonstration de l'ingénierie de contexte : un prompt ultra-concis ne fonctionne que si le contexte fait le travail.

> **Analogie :** quand un coéquipier rate un combat, on ne rejoue pas chaque tour à sa place. On change ses Matérias avant de repartir, et le nouvel équipement vaut pour tous les combats suivants.

---

## 8. Comparaison avec la solution officielle

Le squelette du serveur est le même (`Server`, la notice, l'exécution, stdio), tout comme le principe de la gestion d'erreur (`!response.ok`, `isError`, `try/catch`). Les différences :

| Point                 | Solution officielle                                          | Notre version                                           |
| --------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| Token                 | Écrit en dur dans le code                                    | Dans `.env`, chargé avec `--env-file` et ignoré par Git |
| Pull requests         | Non filtrées                                                 | Retirées                                                |
| Données renvoyées     | Les issues brutes                                            | 7 champs par issue                                      |
| Paramètres dans l'URL | Insérés tels quels                                           | Encodés avec `encodeURIComponent`                       |
| Version du SDK        | `latest`                                                     | Fixée (`1.32.2`)                                        |
| Message d'erreur      | Code HTTP + conseil (« Vérifie le token ou le nom du repo ») | Code HTTP + message de GitHub (`Bad credentials`)       |

---

## 9. Rappels du quiz de la semaine

| Notion                      | L'essentiel                                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tarification                | Les tokens d'output coûtent plus cher que ceux d'input, car la réponse se génère un token à la fois         |
| Amnésie native              | Le contexte doit être renvoyé en entier à chaque requête                                                    |
| Zero-shot / Few-shot        | Une question sans exemple / avec 2 ou 3 exemples dans le prompt                                             |
| Chain-of-Thought            | Demander au modèle de raisonner étape par étape                                                             |
| Fine-tuning                 | Réentraîner le modèle, ce qui modifie ses poids : ce n'est pas du prompt engineering                        |
| Fenêtre de contexte saturée | Hallucinations, consignes du début oubliées, code tronqué                                                   |
| `@workspace`                | Une indexation locale : seuls les fragments pertinents partent dans le contexte                             |
| Zero Trust en écriture      | Des outils au périmètre restreint (`update_status` plutôt que `execute_sql`) et une validation côté serveur |
| FinOps, première étape      | L'observabilité : mesurer les tokens consommés par chaque outil avant d'optimiser                           |

---

## 10. À retenir

- Un LLM est amnésique : les règles de l'agent vivent dans un fichier d'instructions persistantes, rechargé à chaque conversation.
- Un prompt court ne fonctionne que si le **contexte** fait le travail. Quand l'agent dévie, on corrige ses instructions, pas seulement son résultat.
- Une règle écrite est une consigne, pas un verrou.
- Un Tool MCP, c'est une notice (`description`, `inputSchema`) et une exécution. En stdio, jamais de `console.log()`.
- Le token vit dans `.env`, ignoré par Git, avec le minimum de droits.
- `fetch` ne lève pas d'erreur sur un 404 : on vérifie `response.ok`.
- Une erreur d'outil se renvoie avec `isError: true` et un message exploitable, pour que l'agent puisse se corriger.
- Tout ce que renvoie un outil coûte des tokens : on filtre et on réduit côté serveur.
- Les paramètres qui viennent de l'IA ne sont jamais dignes de confiance (Zero Trust).
