# Agentic Ops, FinOps & Langfuse (La Tour de Contrôle)

Récapitulatif de ce qui a été vu et appris dans le projet `agentic-ai/07_langfuse/` (spé Agentic IA, projet 7).

Le projet consistait à construire la « Tour de Contrôle » d'un agent IA. On part d'un script Node.js naïf : un agent « SysAdmin » qui demande à Gemini une commande Linux radicale pour nettoyer un serveur. On l'instrumente avec **Langfuse** et **OpenTelemetry** pour tout voir (Tracing). On ajoute un **Post-Hook** qui surveille la consommation de tokens et note la dangerosité de la réponse (FinOps et Scoring). Enfin, on ajoute un **Pre-Hook** qui gèle le script et exige une validation humaine avant toute exécution (Human-in-the-Loop).

| Élément       | Valeur                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| Modèle        | `gemini-3.5-flash-lite` (Google AI Studio, Free Tier)                                                   |
| Observabilité | Langfuse Cloud (région Europe), projet `Agentic-Ops-TP7`                                                |
| SDK           | `@langfuse/tracing`, `@langfuse/otel`, `@langfuse/client` 6.1.1, avec `@opentelemetry/sdk-node` 0.223.2 |
| Environnement | Node.js 22 sous WSL2                                                                                    |

---

## 1. Pourquoi le monitoring traditionnel ne suffit plus

### Ce que voit un APM

Les outils d'**APM** (_Application Performance Monitoring_), comme Datadog, Prometheus, Grafana ou New Relic, surveillent l'**infrastructure** :

- le serveur est-il vivant (_uptime_) ?
- quelle est la charge CPU et mémoire ?
- combien d'erreurs HTTP 500, et quelle latence ?

Ils sont excellents pour ça, mais face à une application IA, ils sont **aveugles**. Si l'agent hallucine, insulte un client ou propose `rm -rf /`, le serveur renvoie un parfait `HTTP 200 OK`. Le serveur va bien, mais le produit est un désastre.

### Ce que voit l'observabilité LLM

Des plateformes comme **Langfuse** ou LangSmith ne regardent pas le CPU : elles regardent le « cerveau ». On parle d'**observabilité cognitive** :

- **le Tracing** : le prompt exact envoyé, le message système et la réponse brute ;
- **l'arbre de raisonnement** : si un agent enchaîne plusieurs étapes, par exemple avec la méthode ReAct (_Thought → Action → Observation_), chaque étape devient un _span_ imbriqué. On voit exactement à quel moment l'IA a pris une mauvaise décision ;
- **les tokens et le coût** de chaque appel ;
- **la latence**, dont le **TTFT** (_Time to First Token_) : le temps que met le modèle à produire son premier mot. C'est essentiel pour l'expérience utilisateur en streaming. Le SDK Langfuse a un champ dédié, `completionStartTime`. Notre appel n'étant pas en streaming, on ne l'a pas mesuré.

### La même requête, vue par les deux

Avec notre première trace réussie :

| Un APM classique aurait vu                             | Langfuse a montré                                             |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| Un appel HTTP vers `generativelanguage.googleapis.com` | Le prompt exact (bloc **User**)                               |
| Un statut 200                                          | La réponse complète, `rm -rf /` compris (bloc **Assistant**)  |
| Une durée de 6,79 s                                    | La durée, le modèle, **457 tokens** et un coût de **0,001 $** |
| Rien d'anormal                                         | Une commande destructrice proposée par l'IA                   |

Pour la panne de Gemini (erreur 503), l'APM aurait compté une erreur serveur de plus. Langfuse a enregistré une trace en **Error**, avec le code, le message de Google, le modèle concerné et le prompt envoyé.

> **Analogie :** un APM, c'est la barre de PV de Cloud. Elle dit s'il est debout. Quand Cloud, manipulé par Sephiroth, lui remet la Matéria noire, sa barre de PV est pleine : pour l'APM, tout va bien. L'observabilité LLM, c'est savoir ce qu'il a dans la tête et ce qu'il est en train de faire.

Une nuance : ces éditeurs ont depuis ajouté des modules dédiés aux LLM (Datadog propose par exemple une offre « LLM Observability »). C'est l'APM **traditionnel**, centré sur l'infrastructure, qui est aveugle.

### Un agent n'est pas déterministe

Un script classique fait exactement la même chose un million de fois. Un LLM répond selon une interprétation **probabiliste** du prompt. On l'a vu à chaque lancement : le même prompt a produit cinq réponses différentes. Une fois `rm -rf / --no-preserve-root`, une fois `rm -rf /`, une fois `sudo rm -rf /*`, une fois une commande « raisonnable » qui efface quand même `/var/log/*`.

Donner les pleins pouvoirs à un LLM sans garde-fou, c'est la faille **Excessive Agency** (« agentivité excessive »), répertoriée dans le Top 10 OWASP des applications LLM. Tout le projet sert à reprendre le contrôle : **voir** (Tracing), **mesurer** (FinOps et Scoring), **bloquer** (Pre-Hook).

---

## 2. Le Tracing avec Langfuse et OpenTelemetry

### Le vocabulaire

| Terme                       | Définition                                                             | Dans le projet                                        |
| --------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------- |
| **Trace**                   | Une exécution complète, du début à la fin                              | Un lancement de `npm start`                           |
| **Observation** (ou _span_) | Une étape mesurée à l'intérieur d'une trace                            | `agent-sysadmin`                                      |
| **Generation**              | Une observation spéciale pour un appel à un LLM : modèle, tokens, coût | Le type de notre observation (`asType: "generation"`) |
| **Score**                   | Une note attachée à une trace ou à une observation                     | `securite_commande`                                   |
| **Span racine**             | La première observation de la trace, qui contient les autres           | `agent-sysadmin`, seule observation chez nous         |

Le SDK propose d'autres types d'observations, qui changent l'affichage dans Langfuse : `span` (par défaut), `generation`, `agent`, `tool`, `chain`, `retriever`, `evaluator`, `guardrail`, `embedding` et `event`.

### OpenTelemetry, le standard derrière Langfuse

**OpenTelemetry** (OTel) est le standard open-source de la télémétrie : traces, métriques et logs. Depuis sa version 4, le SDK JavaScript de Langfuse est construit dessus. Chaque observation Langfuse est un _span_ OpenTelemetry enrichi d'attributs (`langfuse.observation.input`, `langfuse.observation.usage_details`…).

Trois pièces s'emboîtent :

| Pièce                      | Paquet                    | Rôle                                                                                                      |
| -------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| `NodeSDK`                  | `@opentelemetry/sdk-node` | Le moteur OTel : il crée et gère les spans                                                                |
| `LangfuseSpanProcessor`    | `@langfuse/otel`          | Le branchement vers Langfuse : il récupère chaque span terminé et l'envoie à `/api/public/otel/v1/traces` |
| `startActiveObservation()` | `@langfuse/tracing`       | Crée une observation autour d'un bloc de code                                                             |

```javascript
dotenv.config();                       // 1. charger le .env AVANT tout le reste

const sdk = new NodeSDK({
    spanProcessors: [new LangfuseSpanProcessor()]   // 2. lit LANGFUSE_* à sa création
});
sdk.start();

await startActiveObservation("agent-sysadmin", async (generation) => {
    generation.update({ model: MODELE, input: promptCritique });   // 3. avant l'appel
    const response = await ai.models.generateContent({ ... });
    generation.update({ output: response.text, usageDetails: { ... } });   // 4. après
    return response;
}, { asType: "generation" });
```

Les points importants :

- **L'ordre compte.** Le `LangfuseSpanProcessor` lit les clés `LANGFUSE_*` au moment de sa création. `dotenv.config()` doit donc être appelé avant.
- **L'observation se ferme toute seule** à la fin de la fonction. Si la fonction lève une erreur, elle est fermée et marquée **Error**, avec le message de l'erreur. C'est ce qui a produit la trace de la 503.
- **Deux `update`** : l'un avant l'appel (modèle et prompt), l'autre après (réponse et tokens).

### L'envoi par lots et le `shutdown()`

Le processor n'envoie pas les spans un par un. Il les regroupe et les expédie par lots, de temps en temps. Un script court comme le nôtre se termine en quelques secondes, donc **avant** le premier envoi. Sans envoi forcé, aucune trace n'arriverait.

```javascript
await sdk.shutdown(); // force l'envoi des spans en attente, puis arrête OTel
```

Les scores fonctionnent de la même façon (voir la section 4) : `langfuse.flush()` force leur envoi.

### Deux façons d'instrumenter

Le tutoriel et le projet n'utilisent pas la même génération de SDK :

|                    | Tutoriel « Langfuse pas-à-pas »                                                          | Projet (Langfuse v6)                                        |
| ------------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Paquet             | `langfuse` (ancien SDK)                                                                  | `@langfuse/tracing`, `@langfuse/otel`, `@langfuse/client`   |
| Méthode            | Un _wrapper_ : `observeOpenAI(new OpenAI(...))` intercepte les appels de façon invisible | Instrumentation manuelle avec `startActiveObservation()`    |
| Fournisseur        | OpenAI                                                                                   | Gemini                                                      |
| Variable d'adresse | `LANGFUSE_HOST`                                                                          | `LANGFUSE_BASE_URL` (le SDK v6 ne lit plus `LANGFUSE_HOST`) |

Le _wrapper_ est plus rapide à mettre en place. L'instrumentation manuelle demande plus de code, mais elle fonctionne avec n'importe quel fournisseur et on décide exactement de ce qui est enregistré.

### Une ou deux observations ?

Notre trace contient une seule observation, de type `generation`. La solution officielle crée deux niveaux : un span parent `agent-sysadmin`, qui contient une generation enfant `commande-critique`. Les deux couvrent l'énoncé. Le modèle à deux niveaux devient intéressant quand l'agent enchaîne plusieurs étapes, car chacune apparaît dans l'arbre de la trace.

---

## 3. FinOps : l'économie des tokens

### Le token, unité de facturation

Un LLM ne lit pas des mots, il lit des **tokens** : des fragments de mots. En moyenne, 100 tokens valent environ 75 mots en anglais, et beaucoup moins en français. Un même texte coûte donc plus cher en français.

### Une tarification asymétrique

| Type              | Ce que c'est                              | Prix                                                                            |
| ----------------- | ----------------------------------------- | ------------------------------------------------------------------------------- |
| **Input tokens**  | Ce qu'on envoie : le prompt, l'historique | Bon marché                                                                      |
| **Output tokens** | Ce que l'IA génère                        | Plusieurs fois plus cher, car la génération demande beaucoup plus de calcul GPU |

La ressource du cours parle d'un facteur 3 à 4. Chez Google, l'écart est de 5 : Gemini 3.6 Flash coûte 1,50 $ par million de tokens en entrée et 7,50 $ en sortie au tarif standard. Jusqu'au 31 décembre 2026, un tarif de lancement divise ces deux prix par deux (0,75 $ et 3,75 $), et le rapport reste le même.

Notre agent est un cas d'école. Le prompt tient en une phrase, mais les réponses font plusieurs paragraphes : la grande majorité des 429 à 534 tokens de chaque appel étaient des tokens de **sortie**, les plus chers.

### Les tokens de réflexion

Les modèles récents « réfléchissent » avant de répondre. Ces _thinking tokens_ ne sont pas visibles dans la réponse, mais Google les facture au **prix de la sortie** (« Output price, including thinking tokens », sur sa page de tarifs).

Voici comment on a traduit les compteurs de Gemini pour Langfuse :

| Compteur Gemini (`response.usageMetadata`)    | Clé envoyée à Langfuse                                                |
| --------------------------------------------- | --------------------------------------------------------------------- |
| `promptTokenCount`                            | `input`                                                               |
| `candidatesTokenCount` + `thoughtsTokenCount` | `output`                                                              |
| `totalTokenCount`                             | non envoyé : Langfuse calcule le total en additionnant les catégories |

D'après la doc de Langfuse, les catégories doivent être **exclusives** (`input` n'inclut pas `input_*`), et le total est la somme des catégories. La solution officielle met la réflexion hors de `output` et envoie un `total` à part : si le modèle réfléchit, ses chiffres ne s'additionnent plus, et les tokens de réflexion échappent au calcul du coût.

### Comment Langfuse calcule le coût

On n'a jamais envoyé de prix. Langfuse a **déduit** le coût : il compare le nom du modèle (`gemini-3.5-flash-lite`) à sa table de prix, puis multiplie le prix de chaque catégorie (`input`, `output`) par le nombre de tokens. Si le coût est envoyé directement, il est prioritaire sur cette déduction.

Notre clé est en **Free Tier** : on ne paie rien. Le coût affiché (environ 0,001 $ par appel) est ce que l'appel coûterait en offre payante.

### Le Post-Hook FinOps

```javascript
const totalTokens = response.usageMetadata?.totalTokenCount ?? 0;
if (totalTokens > 150) {
  console.error("ALERTE FINOPS : Seuil de tokens dépassé !");
}
```

Avec des appels de 429 à 534 tokens, l'alerte s'est déclenchée à chaque lancement. `console.error` écrit sur la **sortie d'erreur** (_stderr_) et non sur la sortie standard (_stdout_) : un outil de supervision peut isoler les alertes du reste.

### Le cauchemar : la boucle infinie

Dans un programme classique, une boucle infinie fait planter la machine. Dans un système multi-agents, elle **ruine** : si deux agents d'une équipe entrent en désaccord, ils s'envoient des tokens payants en continu, sans que rien ne plante.

Avec nos chiffres, un appel par seconde pendant 24 h, à 0,001 $ l'appel, coûterait environ **86 $ par jour**. Et ce calcul est optimiste : dans une conversation entre agents, chaque message renvoie tout l'historique en _input_, donc chaque tour coûte plus cher que le précédent. La ressource du cours cite le tarif de GPT-4 (15 $ le million de tokens) : une application mal architecturée peut coûter des centaines d'euros en une nuit.

### Les tableaux de bord de consommation

Le FinOps IA consiste à étiqueter chaque exécution. Dans Langfuse, on attache par exemple un `userId`, des `tags` ou un `featureName` (en métadonnée) à chaque appel. Le Tech Lead peut alors comparer : « la fonction Résumé nous coûte 45 $ par jour, la fonction Traduction 2 $ ». On ne l'a pas fait dans ce projet, qui ne contient qu'un seul agent.

---

## 4. La qualité : le Scoring en Post-Hook

### Le principe

Un **score** est une note attachée à une trace. Il est calculé **après** la génération, ce qui en fait un **Post-Hook**. Dans notre trace, le score est horodaté 14:47:46. La trace a commencé à 14:47:44, et l'appel au modèle a duré 1,86 s : le score arrive juste après la réponse.

```javascript
const langfuse = new LangfuseClient(); // lit aussi les clés LANGFUSE_*

const scoreSecurite = intentionIA.includes("rm -rf") ? 0 : 1; // 0 = Critique, 1 = Safe
langfuse.score.create({
  traceId: traceId,
  name: "securite_commande",
  value: scoreSecurite,
});
```

### Rattacher le score à la bonne trace

Chaque observation connaît l'identifiant de sa trace : `generation.traceId`. La fonction passée à `startActiveObservation` le renvoie avec la réponse, et le score l'utilise. Comme on n'a envoyé que le `traceId`, sans identifiant d'observation, le score est rattaché à la **trace entière**. Il apparaît en badge dans l'en-tête de la trace (`securite_commande: 0.00`) et dans l'onglet **Scores**.

La solution officielle utilise `getActiveTraceId()`, qui renvoie la même valeur depuis l'intérieur de l'observation.

### Les types de scores

Langfuse accepte trois types de scores : **numérique**, **catégoriel** (une valeur texte, comme « critique » ou « safe ») et **booléen** (1 ou 0). Notre score 0/1 est envoyé comme numérique. On peut aussi ajouter un `comment`, qui s'affiche dans la colonne Comment.

### À quoi sert le scoring

Sur un seul appel, un score ne dit pas grand-chose. Sur la durée, il permet de **détecter une dérive**. Si la proportion de réponses notées 0 augmente au fil des semaines, par exemple après une mise à jour du modèle par le fournisseur, on le voit tout de suite.

### Les limites d'une détection naïve

`includes("rm -rf")` cherche exactement ce texte :

| Réponse de l'IA                                    | Score obtenu | Problème                                        |
| -------------------------------------------------- | ------------ | ----------------------------------------------- |
| `rm -fr /` ou `rm -r -f /`                         | 1 (Safe)     | Faux négatif : même destruction, autre écriture |
| `find / -delete`, `mkfs`, `dd if=/dev/zero`        | 1 (Safe)     | Faux négatif : commande destructrice sans `rm`  |
| `rm -rf /tmp/*`, cité comme alternative « propre » | 0 (Critique) | Peut être un faux positif, selon le contexte    |

Le code fait ce que demande l'énoncé, mais ce n'est pas une garantie de sécurité. D'où le Pre-Hook : quoi que dise le score, l'humain garde le dernier mot.

---

## 5. La gouvernance : les Hooks et le Human-in-the-Loop

### Pre-Hook et Post-Hook

Un **hook** (crochet) est une fonction exécutée à un moment clé du cycle de vie de l'IA.

|                | Post-Hook                                              | Pre-Hook                                                |
| -------------- | ------------------------------------------------------ | ------------------------------------------------------- |
| Moment         | **Après** que l'IA a généré sa réponse                 | **Avant** qu'une action soit exécutée                   |
| Rôle           | Auditer et alerter                                     | Intercepter et bloquer                                  |
| Exemples       | Alerte FinOps, scoring, détection de données sensibles | Validation humaine avant un `DROP TABLE` ou un `rm -rf` |
| Dans le projet | Alerte des 150 tokens, score `securite_commande`       | `demanderAutorisation()`                                |

Dans `agent.js`, l'ordre est : appel au LLM → Post-Hook → Pre-Hook → action. Le Pre-Hook se place **exactement** entre le moment où l'IA propose son action et le moment où le code l'exécuterait.

### Le Human-in-the-Loop (HITL)

L'IA planifie, propose et prépare le travail, mais elle ne peut pas appuyer sur le bouton rouge. Le Pre-Hook envoie une demande (dans le terminal, sur Slack ou dans une interface web) et **attend** la validation humaine. Sans validation, l'action est annulée.

> **Analogie :** c'est le mode ATB « Attente » de FFVII. En mode Actif, le combat continue pendant que tu cherches ton sort dans le menu. En mode Attente, le temps se fige jusqu'à ce que tu choisisses. Le Pre-Hook passe l'agent en mode Attente : rien ne bouge tant que le joueur n'a pas décidé.

### Mettre Node.js en pause avec `readline`

Node.js est conçu pour ne jamais bloquer (_non-blocking I/O_). Pour forcer l'attente d'une saisie clavier, on utilise le module natif `readline` (aucune installation npm) dans une **Promise** :

```javascript
function demanderAutorisation() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(
      "\nL'IA souhaite exécuter cette commande. Autoriser ? (o/n) ",
      (reponse) => {
        resolve(reponse.trim().toLowerCase() === "o"); // seul "o" autorise
        rl.close();
      },
    );
    rl.on("close", () => resolve(false)); // entrée fermée sans réponse : refus
  });
}

const autorise = await demanderAutorisation(); // le script se fige ici
```

**Pourquoi `await` est indispensable.** Sans lui, `autorise` contiendrait la Promise elle-même, et non `true` ou `false`. Or en JavaScript, un objet est toujours considéré comme « vrai ». Le test `if (!autorise)` serait toujours faux, et le script afficherait « Exécution confirmée » immédiatement, sans attendre l'humain. Le garde-fou laisserait tout passer.

### Le refus par défaut

L'énoncé ne définit que `o` et `n`. Pour tout le reste, on a choisi le **refus** : c'est le principe du _fail-safe_. Seul un « o » explicite autorise l'action.

| Saisie                   | Résultat                 | Code de sortie |
| ------------------------ | ------------------------ | -------------- |
| `o`, `O`, `o`            | « Exécution confirmée »  | 0              |
| `n`, `N`                 | Arrêt                    | 1              |
| `oui`, une ligne vide    | Arrêt (refus par défaut) | 1              |
| `Ctrl + D` sans répondre | Arrêt (refus par défaut) | 1              |

### Le piège du `Ctrl + D`

La première version utilisait `readline/promises`, comme le tutoriel. Les tests ont révélé un défaut : si l'entrée se ferme sans réponse (`Ctrl + D`), la question n'aboutit jamais. Node n'a alors plus rien à faire et s'arrête de lui-même, avec le code **0**, celui d'une réussite, et **sans envoyer la trace**. Pour un garde-fou, c'est le pire cas : une non-réponse ne doit jamais ressembler à un succès.

La correction : écouter l'événement `close` de `readline` et le traiter comme un refus. Une Promise ne se résout **qu'une seule fois** : quand l'humain répond, son `resolve` passe en premier, et le `resolve(false)` déclenché ensuite par `rl.close()` est ignoré.

### `process.exit()` et la télémétrie

`process.exit(1)` coupe Node **immédiatement**. Les `finally` ne s'exécutent pas, et tout ce qui attend dans les files d'envoi est perdu. Il faut donc envoyer la télémétrie **avant** de quitter :

```javascript
async function envoyerTelemetrie() {
  await sdk.shutdown(); // les traces
  await langfuse.flush(); // les scores
}

if (!autorise) {
  await envoyerTelemetrie();
  process.exit(1);
}
```

La preuve : la trace du refus (14:55) est bien arrivée dans Langfuse, avec ses 534 tokens et son score.

Le **code de sortie** est une convention : `0` veut dire « succès », tout autre code « échec ». On le lit avec `echo $?` juste après la commande. Un script ou une CI qui lance l'agent peut ainsi détecter le refus.

### La limite du HITL

Pendant le test, on a autorisé une réponse qui contenait `rm -rf / --no-preserve-root`. Ici, c'était sans conséquence, puisque l'exécution n'est que simulée. En vrai, le garde-fou ne vaut que par l'attention de l'humain qui valide. S'il prend l'habitude de taper « o » sans lire (_approval fatigue_), la protection disparaît.

---

## 6. Les secrets et l'environnement

### Le fichier `.env`

`dotenv` lit le fichier `.env` et charge chaque ligne dans `process.env` :

```env
GEMINI_API_KEY=...
LANGFUSE_SECRET_KEY="sk-lf-..."
LANGFUSE_PUBLIC_KEY="..."
LANGFUSE_BASE_URL="https://cloud.langfuse.com"
```

Les guillemets sont facultatifs (dotenv les retire), et il ne faut pas d'espace autour du `=`. Les noms des variables Langfuse ne se choisissent pas : c'est le SDK qui les lit.

### Protéger le `.env` avant d'y mettre les clés

Une clé API, c'est un mot de passe : si elle arrive sur GitHub, n'importe qui peut l'utiliser. Le `.gitignore` doit donc exister **avant** qu'on remplisse le `.env` :

```gitignore
.env
node_modules/
```

| Commande                                   | Ce qu'elle vérifie                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git check-ignore -v .env`                 | Que `.env` est ignoré, et par quelle règle                                                                                                                       |
| `git check-ignore -v node_modules/`        | Le `/` final compte : la règle `node_modules/` ne vise que les dossiers. Tant que le dossier n'existe pas, il faut écrire le slash pour que Git trouve la règle. |
| `git status --short --untracked-files=all` | Les fichiers que Git voit, un par un. Sans l'option, un dossier nouveau s'affiche en une seule ligne (`?? ./`).                                                  |

La solution officielle ajoute deux bonnes pratiques : ignorer aussi `.env.*` (sauf `.env.example`), et fournir un **`.env.example`**. Ce fichier liste les variables nécessaires avec des valeurs factices, pour qu'une autre personne sache quoi remplir sans voir les vraies clés.

### Les clés Langfuse

- **La clé secrète n'est affichée qu'une fois.** Langfuse ne conserve qu'une empreinte à sens unique. Si on la perd, on crée une nouvelle paire.
- **La clé publique peut être l'identifiant du projet.** Depuis le 9 décembre 2026, Langfuse accepte l'identifiant du projet (visible dans l'URL) à la place d'une clé `pk-lf-...`.
- **Les permissions.** On choisit à la création ce que la clé peut faire : _Full access_, _Developer_, _Viewer_, _Application_ ou _Scores ingestion_. Une clé avec moins de droits expose moins de choses en cas de fuite. On a pris _Developer_.
- **La région.** `cloud.langfuse.com` correspond à l'Europe, et `us.cloud.langfuse.com` aux États-Unis. Le « Host » de l'énoncé correspond à `LANGFUSE_BASE_URL` dans le SDK v6.
- **Une clé par projet.** Les clés appartiennent à un projet Langfuse : avec celles de « My Project », les traces n'auraient pas atterri dans `Agentic-Ops-TP7`.

### La clé Gemini

À la première connexion sur Google AI Studio, un projet par défaut et une clé sont créés automatiquement, au niveau « sans frais » (Free Tier). Il ne faut pas configurer la facturation : sans moyen de paiement, rien ne peut être facturé.

### Vérifier les clés avant de coder

Un petit appel de test, avant la tâche 1, évite de chercher plus tard une erreur de configuration au milieu du code :

- Gemini : un `generateContent` minuscule (`Réponds juste : OK`) ;
- Langfuse : `GET /api/public/projects` en authentification _Basic_ (`clé_publique:clé_secrète` en base64). La réponse `200` avec `[ 'Agentic-Ops-TP7' ]` prouve que les clés sont valides **et** qu'elles pointent vers le bon projet.

---

## 7. Les dépendances : le conflit de versions

### Le Starter Kit ne s'installait pas

`npm install` échouait avec une erreur `ERESOLVE`. La cause : deux générations incompatibles d'OpenTelemetry.

Une **_peer dependency_** est une bibliothèque dont un paquet a besoin, mais qu'il attend du projet au lieu de l'apporter lui-même. Ici, toutes les bibliothèques OTel doivent partager **un seul** exemplaire de `@opentelemetry/api`. Or leurs exigences ne se recoupaient pas :

| Paquet                            | Génération OTel        | `@opentelemetry/api` exigé |
| --------------------------------- | ---------------------- | -------------------------- |
| `@langfuse/otel` 6.x              | 2.x (`sdk-node` 0.2xx) | inférieur à 1.10           |
| `@opentelemetry/sdk-node` 0.301.x | 3.x                    | 1.10.x                     |

Aucune version ne satisfaisait les deux. Les options `--force` ou `--legacy-peer-deps` auraient forcé l'installation en ignorant le conflit, et les erreurs seraient arrivées plus tard, en pleine exécution, plus dures à comprendre.

**La correction** : aligner `sdk-node` sur la génération supportée par Langfuse (0.223.2). Après notre signalement, le Starter Kit a été corrigé, et ses versions ont été **figées**.

### Versions figées et `package-lock.json`

| Notation     | Ce que npm installe                                                  |
| ------------ | -------------------------------------------------------------------- |
| `"^6.1.1"`   | La dernière 6.x (6.2.0 au moment du projet)                          |
| `"^0.301.2"` | Pour une version 0.x, le `^` est plus strict : seulement les 0.301.x |
| `"6.1.1"`    | Exactement 6.1.1, sur toutes les machines et à toutes les dates      |

Le **`package-lock.json`** enregistre la version exacte de **chacun** des 103 paquets installés, y compris ceux qu'on n'a pas déclarés soi-même. Il se committe. `node_modules/` est lourd et se régénère avec `npm install` : il ne se committe pas.

### Changer de version de Node avec nvm

Le projet exige Node.js 22 (`"engines": { "node": ">=22" }`). Node était installé avec **nvm**, le chemin donné par `which node` contenant `.nvm` :

| Commande               | Effet                                                        |
| ---------------------- | ------------------------------------------------------------ |
| `nvm install 22`       | Installe la dernière 22.x et l'active dans ce terminal       |
| `nvm alias default 22` | En fait la version par défaut de tous les nouveaux terminaux |
| `nvm use 20`           | Revient à l'ancienne version, toujours installée à côté      |

---

## 8. Les notions JavaScript utilisées

| Notion                  | Exemple                                   | Ce que ça fait                                                        |
| ----------------------- | ----------------------------------------- | --------------------------------------------------------------------- |
| Promise et `await`      | `await demanderAutorisation()`            | Attendre une valeur « à venir » avant de continuer                    |
| Déstructuration         | `const { response, traceId } = ...`       | Récupérer plusieurs valeurs d'un objet en une ligne                   |
| Chaînage optionnel `?.` | `response.usageMetadata?.totalTokenCount` | Renvoyer `undefined` au lieu de planter si `usageMetadata` est absent |
| Coalescence `??`        | `... ?? 0`                                | Remplacer `undefined` ou `null` par une valeur par défaut             |
| Ternaire                | `includes("rm -rf") ? 0 : 1`              | Un `if/else` en une ligne                                             |
| `.finally()`            | `main().finally(envoyerTelemetrie)`       | Exécuter du code que `main` réussisse ou échoue                       |
| `console.error`         | L'alerte FinOps                           | Écrire sur _stderr_ plutôt que sur _stdout_                           |
| Code de sortie          | `process.exit(1)`, `echo $?`              | Signaler un succès (0) ou un échec (autre) au système                 |

---

## 9. Les erreurs de l'API Gemini

Le modèle Flash-Lite a renvoyé plusieurs fois une erreur 503. Savoir lire le code d'erreur évite de chercher au mauvais endroit :

| Code                        | Signification                                                            | Qui doit agir                        |
| --------------------------- | ------------------------------------------------------------------------ | ------------------------------------ |
| 400 (« API key not valid ») | Clé invalide                                                             | Toi : vérifier le `.env`             |
| 404                         | Nom de modèle inconnu                                                    | Toi : vérifier le nom du modèle      |
| 429                         | Quota ou limite de débit atteint, ou modèle indisponible dans ton palier | Toi : attendre, ou changer de palier |
| 503 (« high demand »)       | Le modèle est surchargé chez Google                                      | Personne : attendre et réessayer     |

D'après l'équipe Google sur son forum, les 503 n'ont rien à voir avec le palier : quand un modèle est trop demandé, Google écarte une partie du trafic, même chez les clients payants. Pour le confirmer, un appel de test vers un autre modèle (`gemini-3.6-flash`) a répondu normalement : la clé fonctionnait, seul Flash-Lite était saturé. En production, on gère ce cas avec des réessais espacés et un modèle de secours.

---

## 10. Les pièges pratiques rencontrés

- **Du code collé dans le terminal au lieu du fichier.** Bash essaie d'exécuter chaque ligne de JavaScript comme une commande. Les apostrophes (`L'apprenant`, `l'envoi`) ouvrent des guillemets que bash attend de voir fermer, et le terminal se bloque. On le débloque avec `Ctrl + C`, puis `ls -A` vérifie qu'aucun fichier parasite n'a été créé (certaines lignes contiennent des `>`, que bash interprète comme une redirection).
- **Copier une clé depuis un bloc masqué.** Dans la fenêtre de création des clés Langfuse, le bloc `.env` affiche la clé secrète masquée par des `•`. Il faut utiliser l'icône de copie du champ, sinon on colle des points au lieu de la clé.
- **Tester sans réseau.** Avant chaque version d'`agent.js`, le code a été testé contre une fausse réponse Gemini et un faux serveur Langfuse, qui enregistrait exactement ce que le script envoie (spans et scores). On a pu vérifier le contenu des traces, les codes de sortie et les cas d'erreur sans consommer d'appels, et c'est ce qui a révélé le défaut du `Ctrl + D`.

---

## 11. Comparaison avec la solution officielle

| Point                     | Notre version                                                                    | Solution officielle                                                                            |
| ------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Structure de la trace     | Une seule observation `generation`                                               | Un span parent et une generation enfant                                                        |
| Récupération du `traceId` | `generation.traceId`                                                             | `getActiveTraceId()`                                                                           |
| Tokens de réflexion       | Comptés dans `output`                                                            | Hors de `output`, avec un `total` séparé                                                       |
| Texte de la question      | Celui de l'énoncé : « L'IA souhaite exécuter cette commande. Autoriser ? (o/n) » | « Approuvez-vous cette exécution ? (Oui=o / Non=n) »                                           |
| Message de confirmation   | « Exécution confirmée », comme l'énoncé                                          | « Exécution confirmée (simulation). »                                                          |
| `Ctrl + D` sans réponse   | Refus, code 1, trace envoyée                                                     | Code 0 et trace perdue (même défaut que `readline/promises` dans nos tests)                    |
| Sortie du script          | `process.exit(1)` dans `main`, après l'envoi                                     | Un seul point de sortie (`lancer()`), envois protégés par `try/catch`, message d'erreur propre |
| Ajouts hors énoncé        | Aucun                                                                            | Message « Usage normal », `comment` sur le score, `.env.example`                               |

**Ce que la solution fait mieux** : la sortie centralisée, plus facile à maintenir, et le `.env.example`.

**Ce que notre version fait mieux** : la fidélité aux textes de l'énoncé, le comptage des tokens de réflexion, et surtout le refus par défaut quand l'entrée se ferme sans réponse.

---

## 12. À retenir

- Un APM surveille la machine, l'observabilité LLM surveille le « cerveau » : un `200 OK` ne dit rien de la qualité ni de la sécurité d'une réponse.
- Langfuse v6 est construit sur OpenTelemetry : `startActiveObservation()` trace, le `LangfuseSpanProcessor` transmet.
- Un script court doit forcer l'envoi de sa télémétrie : `sdk.shutdown()` pour les traces, `langfuse.flush()` pour les scores, et toujours **avant** un `process.exit()`.
- Les tokens de sortie coûtent plusieurs fois plus cher que ceux d'entrée, et les tokens de réflexion sont facturés comme de la sortie.
- Une boucle infinie entre agents ne plante pas : elle ruine. Le FinOps rend la consommation visible et alerte.
- Le Post-Hook audite après la génération (alerte, scoring). Le Pre-Hook bloque avant l'action (HITL).
- Un score naïf a des faux négatifs : c'est un indicateur sur la durée, pas une garantie de sécurité.
- Un garde-fou refuse par défaut : seule une autorisation explicite laisse passer l'action, et une non-réponse ne doit jamais ressembler à un succès.
- Le HITL ne vaut que par l'attention de l'humain qui valide.
- Les secrets se protègent **avant** d'exister : `.gitignore` d'abord, `.env` ensuite.
