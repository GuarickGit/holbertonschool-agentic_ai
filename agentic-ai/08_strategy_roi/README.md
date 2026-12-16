# Stratégie de Valeur, Écosystème & ROI

Notions vues dans ce projet : ce que c'est, à quoi ça sert, et une analogie tirée de **Final Fantasy VII** quand elle aide à s'en souvenir.

## L'univers des analogies

| Notion                              | Image FFVII                                                              |
| ----------------------------------- | ------------------------------------------------------------------------ |
| Le shift de valeur                  | Moins de **grind**, plus de **stratégie** avant le boss                  |
| Le paradoxe de Jevons               | L'énergie **Mako** : plus elle est efficace, plus Midgar en consomme     |
| Le Red Teaming (Shift-Left)         | Le **Battle Square** du Gold Saucer : on s'entraîne avant le vrai combat |
| CrewAI                              | Le **plan de Barret** : chacun son poste, l'ordre est fixé               |
| AutoGen                             | La **réunion au 7th Heaven** : le plan naît de la discussion             |
| LangGraph                           | La **carte du monde et ses points de sauvegarde**                        |
| Le persona                          | Le **contrat de mercenaire** de Cloud                                    |
| Une IA qui se trompe avec assurance | Les **faux souvenirs** de Cloud                                          |
| L'ADR                               | Le **rapport de mission archivé**                                        |

---

## 1. Le shift de valeur

La question centrale de l'Agentic Ops n'est plus « comment faire coder l'IA ? », mais « **que faire du temps que l'IA nous fait gagner ?** ». Le développeur passe d'une posture de _producteur de lignes de code_ à celle d'_architecte de solutions_.

> **Analogie :** sans IA, on passe des heures à **grinder** (enchaîner les combats pour gagner de l'expérience). Avec l'IA, le grind est presque automatique : le temps libéré sert à préparer la stratégie du boss (équipement, matérias, composition de l'équipe).

### Le paradoxe de Jevons

Quand une ressource devient moins chère à utiliser, on ne la consomme pas moins : on lui trouve **plus d'usages**. Appliqué au code : une fonctionnalité qui coûte 200 € au lieu de 1 600 € rend rentables des projets qui ne l'étaient pas. La demande de conception, d'architecture et de sécurité **augmente**.

> **Analogie :** l'énergie **Mako**. Plus la Shinra la rend efficace et bon marché, plus Midgar en consomme, jusqu'à huit réacteurs.

### Où va le temps gagné

- **System Design** : concevoir l'architecture et justifier les choix.
- **DDD (Domain-Driven Design) et empathie utilisateur** : partir du métier, et parler son vocabulaire exact (le _langage omniprésent_). Une IA peut générer très vite une solution parfaite… au mauvais problème.
- **Shift-Left Security** : déplacer la sécurité **le plus tôt possible** dans le cycle (« à gauche » sur la ligne conception → code → tests → production). Concrètement : des agents de **Red Teaming** qui attaquent notre propre code, des **fuzzers** (entrées aléatoires ou malformées en masse) et des tests de **cas limites**.

> **Analogie :** le **Battle Square** du Gold Saucer. On s'entraîne contre des adversaires choisis pour être difficiles, avant le vrai combat, pas après.

---

## 2. L'ingénierie financière : ROI, TCO, Tokenomics

| Terme                             | Définition                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| **ROI** (Return On Investment)    | Ce que rapporte un investissement par rapport à ce qu'il coûte                       |
| **TCO** (Total Cost of Ownership) | Le coût **total** d'une fonctionnalité : temps humain, API, licences, infrastructure |
| **Tokenomics**                    | L'économie des tokens : ce que coûtent les appels au modèle                          |

### Les formules

- `Total Classique = Taux horaire × Heures manuelles`
- `Total Agentic = Taux horaire × Heures Humain+Agent + Coût des tokens`
- `Économie réalisée = Total Classique − Total Agentic`

### Ce que les chiffres montrent

- Sur les 3 tâches : 4 800 € → 989,50 € (−79 %), et 88 h → 17 h de travail humain.
- Les tokens ne pèsent que **4 %** du coût avec agent. **Le poste le plus lourd reste le temps humain** : concevoir, prompter, vérifier.
- La plus grosse économie **en euros** (Refactoring) n'est pas la plus grosse **en pourcentage** (Authentification, −87 %). Les tâches standard et bien cadrées profitent le plus de l'agent.

### Le Prompt Caching

Le fournisseur garde en mémoire, peu de temps, le début d'un prompt déjà traité. Si l'appel suivant commence **exactement** pareil, ces tokens d'entrée sont facturés une fraction du prix et la réponse arrive plus vite. D'où la règle : les parties fixes (persona, documentation) **en premier**, les parties variables à la fin.

> **Attention :**
>
> - Un ROI ne vaut que par ce qu'il compte. Ici, les licences ne sont pas chiffrées et les heures sont des estimations : il faut le dire.
> - Un CSV n'a **pas de commentaires** (aucune syntaxe prévue par la norme RFC 4180) : une ligne `#` serait lue comme une donnée. Les formules se documentent ailleurs.
> - Dans un CSV séparé par des virgules, les décimales s'écrivent avec un **point** (`202.50`), sinon la ligne se décale.

---

## 3. L'écosystème multi-agents

Dans L'Équipe d'Agents, on chaînait les agents **à la main**. Les frameworks industrialisent cette orchestration, chacun avec sa philosophie.

| Framework               | Philosophie                                                                                                                | Image FFVII                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **CrewAI**              | Des agents avec des **rôles** stricts et un processus fixé à l'avance (séquentiel ou hiérarchique)                         | Le plan de Barret                             |
| **AutoGen** (Microsoft) | Des agents qui **conversent** dans un _group chat_ ; la suite se décide au fil de l'échange. Fort en exécution de code     | La réunion au 7th Heaven                      |
| **LangGraph**           | Un **graphe d'états**, avec des cycles possibles, un état global partagé et des _checkpoints_                              | La carte du monde et ses points de sauvegarde |
| **BMAD**                | Des **« agents as code »** : des fichiers Markdown (analyste, architecte, développeur…) joués par l'assistant de l'éditeur |                                               |

> **Analogie CrewAI :** avant l'attaque du réacteur, Barret distribue les postes : Biggs pose la bombe, Jessie gère les portes, Cloud couvre. L'ordre est fixé.
>
> **Analogie AutoGen :** la réunion au sous-sol du 7th Heaven. Chacun prend la parole, et le plan émerge de la discussion.
>
> **Analogie LangGraph :** la carte du monde, où l'on peut revenir sur ses pas (les **cycles**), et les **points de sauvegarde**. Le _Time Travel_ consiste à recharger un état passé, le corriger et repartir de là, ce qui permet aussi de mettre en pause pour une validation humaine (Human-in-the-Loop).

> **À retenir :** notre fichier `ARCHITECT-instructions.md` est déjà un « agent as code » à la BMAD : un persona en Markdown, chargé dans l'éditeur.

---

## 4. L'IA comme partenaire de System Design

### Le persona

Il dit **qui** est l'agent et **comment** il travaille (rôle, méthode, règles, format des livrables), jamais **quoi** construire. Le besoin arrive séparément : c'est la séparation entre _system prompt_ et _user prompt_, et le même persona resservira pour n'importe quel projet.

> **Analogie :** le **contrat de mercenaire** de Cloud. Le rôle et les conditions sont fixés avant la mission ; la mission elle-même vient ensuite.

### Ce qui rend un prompt de conception fiable

- **Lecture forcée** avec `@fichier` : Claude ne charge pas un fichier qu'on ne lui désigne pas.
- **Nouveau chat** : un contexte propre, sans reste des échanges précédents.
- **Exiger des hypothèses explicites** au lieu d'informations inventées.
- **Exiger au moins deux options comparées** : un choix ne se justifie que face à une alternative.
- **Relier chaque choix à une contrainte** du besoin.

### Mermaid

Un langage **texte** qui décrit des diagrammes (`flowchart`, nœuds, flèches `-->`). Un LLM sait l'écrire, Git le versionne comme du code, et GitHub l'affiche directement. Dans VS Code, il faut une extension (Mermaid Preview).

### L'ADR (Architecture Decision Record)

Un court document qui **historise et justifie** une décision d'architecture : **Statut, Contexte, Décision, Alternatives envisagées, Conséquences**. On ne réécrit pas un ADR accepté : si la décision change, un nouvel ADR remplace l'ancien.

> **Analogie :** le **rapport de mission archivé**. Des mois plus tard, on sait encore pourquoi l'équipe a choisi cette route plutôt qu'une autre.

### Challenger l'IA

L'agent a écarté les copies en lecture de PostgreSQL en invoquant la « dépendance à la base ». C'était faux : une copie en lecture continue de répondre quand la base principale tombe. Interrogé, il a corrigé : le vrai motif est la **performance**. Une IA produit des arguments **plausibles**, pas forcément **justes**.

> **Analogie :** les **faux souvenirs** de Cloud. Il raconte son passé avec une assurance totale, et pourtant c'est faux. L'assurance n'est pas une preuve.

---

## 5. Notions d'architecture rencontrées (MegaShop-B2B)

| Notion                                | Définition                                                                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **p99**                               | 99 % des requêtes sont plus rapides que ce seuil                                                                                                                                                            |
| **Source de vérité**                  | Le stockage qui fait foi ; un **cache** n'est qu'une copie rapide, reconstructible                                                                                                                          |
| **Réplication asynchrone**            | La copie suit l'original avec un léger retard : lors d'une bascule, les dernières écritures peuvent être perdues                                                                                            |
| **Copie en lecture** (_read replica_) | Une instance séparée de la base, en lecture seule, qui soulage la base principale                                                                                                                           |
| **Outbox**                            | L'événement est écrit dans la **même transaction** que la donnée, puis publié : rien n'est perdu entre les deux                                                                                             |
| **Idempotence**                       | Répéter la même demande produit le même effet qu'une seule fois : pas de double débit                                                                                                                       |
| **Disjoncteur** (_circuit breaker_)   | On coupe les appels vers un service qui échoue en masse, pour ne pas propager sa panne                                                                                                                      |
| **DLQ** (_dead-letter queue_)         | La file où atterrissent les messages en échec répété, pour analyse                                                                                                                                          |
| **WORM** (_Write Once, Read Many_)    | Écrit une fois, lu autant qu'on veut, jamais modifié. S3 Object Lock en **mode conformité** l'impose à tous, administrateur compris ; le **mode gouvernance** est contournable avec une permission spéciale |
| **Traitement asynchrone**             | On répond tout de suite (« paiement en cours »), le travail lent se fait en arrière-plan, et le client consulte le statut                                                                                   |

---

## 6. Écrire pour un décideur

Un DSI ou un CTO lit d'abord le haut du document. Un livrable orienté décision :

- donne la **recommandation dès le début** ;
- s'appuie sur des **chiffres** et montre la méthode de calcul ;
- annonce ses **conditions et ses limites** (ce qui n'est pas chiffré, ce qui reste à valider) ;
- reste **court** : 15 lignes pour l'argumentaire ROI.

---

## 7. Écarts par rapport à l'énoncé

- **Emplacement des fichiers** : le Starter Kit proposait un dossier `agentic-ops-tp8/`. La section Repo des tâches impose `agentic-ai/08_strategy_roi/`, donc les fichiers sont placés directement dedans.
- **`.github/ARCHITECT-instructions.md` → `.claude/ARCHITECT-instructions.md`** : `.github/` est une convention de GitHub Copilot. Le projet est réalisé avec Claude Code, dont le dossier de configuration est `.claude/`. Le fichier n'est pas chargé automatiquement : sa lecture est **forcée** par une mention `@` dans le prompt, ce qui correspond à l'étape « forcez la lecture de ce persona ». Le contenu, en Markdown pur, ne dépend d'aucun outil.
- **Renumérotation de l'ADR** : la première réponse de l'agent contenait un « ADR-001 » limité au stockage du panier. La tâche demandant un ADR sur **les choix de stockage**, l'agent a rédigé un nouvel ADR-001 couvrant les quatre stockages. Les passages propres au chat (référence à l'ancien ADR, note finale) ont été retirés du fichier.
- **Argument corrigé** : la raison du rejet des copies en lecture a été contestée, puis corrigée par l'agent (voir section 4).
