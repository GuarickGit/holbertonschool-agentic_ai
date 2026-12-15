# L'Équipe d'Agents & Workflows de Travail

Récapitulatif de ce qui a été vu et appris dans le projet `agentic-ai/06_agent_workflows/` (spé Agentic IA, projet 6).

Le projet consistait à faire produire un micro-service par une chaîne de trois agents spécialisés, puis à le déployer sous Docker. Ce service est un planificateur qui affiche toutes les 5 secondes l'action de la première tâche `pending` de `tasks.json`. L'énoncé est écrit pour GitHub Copilot, et il a été transposé pour Claude Code.

---

## 1. Pourquoi une équipe d'agents ?

Un LLM à qui l'on demande de « tout faire d'un coup » produit un code générique, peu sécurisé et mal architecturé. Il mélange le besoin, l'implémentation et la vérification dans une seule réflexion.

L'Agentic Ops découpe le travail entre des agents spécialisés. La valeur n'est plus dans l'écriture de la ligne de code, mais dans l'**orchestration** des agents qui la produisent.

| Agent                 | Rôle                    | Reçoit                      | Produit                                                        | Interdit                               |
| --------------------- | ----------------------- | --------------------------- | -------------------------------------------------------------- | -------------------------------------- |
| Product Owner         | Le **quoi**             | La demande métier           | `specifications.md`                                            | Le code, les choix techniques          |
| Développeur Senior    | Le **comment**          | `specifications.md` seul    | `index.js`, `package.json`, `Dockerfile`, `docker-compose.yml` | Ajouter ce que la spec ne demande pas  |
| Expert DevSecOps / QA | L'**audit et la casse** | Le code et l'infrastructure | Un rapport et les correctifs appliqués                         | Contredire la spec, créer des fichiers |

Les trois agents utilisent **le même modèle**. Seul le persona change.

> **Analogie :** c'est le même personnage avec un autre jeu de Matérias. Équipé de Soin, il soigne. Équipé de Feu, il attaque. Le personnage ne change pas, seul son équipement change.

---

## 2. Le persona : des directives système

Un **persona** est un fichier de directives système. Il force l'IA à se comporter comme un professionnel précis et l'empêche de sortir de son rôle.

### Ce qui rend un persona efficace

- **Une structure fixe.** On retrouve les mêmes rubriques : identité, place dans la chaîne, interdictions, ce qui reste autorisé, exigences, format de sortie obligatoire et ton.
- **Transformer les adjectifs en règles vérifiables.** « Intraitable » ou « très exigeant » ne veulent rien dire pour un LLM. « Chaque exigence est numérotée et vérifiable par un test » ou « chaque verdict est prouvé par une citation `fichier:ligne` » sont des règles qu'il peut suivre.
- **Lister toutes les formes d'un interdit.** L'IA peut contourner « pas de code » avec du pseudo-code ou une commande. Elle ne peut pas contourner « ni langage de programmation, ni script shell, ni commande, ni Dockerfile, ni pseudo-code ».
- **Écrire une règle générale, avec des exemples entre parenthèses.** Le Développeur l'a reconnu lui-même : la règle était « formulée de façon générale », et il ne pouvait pas invoquer une exception pour des commandes en lecture seule.
- **Dire aussi ce qui reste autorisé.** Sans cela, le PO risquait de refuser de parler de Docker, alors que la demande l'exigeait.
- **Séparer le rôle de la mission.** Le persona fixe les règles, et le prompt donne la mission. Un persona qui ne contient pas la mission est réutilisable sur un autre projet.

### Forcer la lecture du persona dans Claude Code

| Méthode                                                  | Ce que devient le persona                                                            | Verdict                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `@.github/PO-instructions.md` dans le chat               | Un message parmi d'autres. Le prompt système de dev de Claude Code reste en dessous. | Verrouillage faible                              |
| Un sous-agent (`.claude/agents/`)                        | Un agent à qui Claude principal **réécrit** la tâche                                 | Le prompt de l'énoncé n'arrive pas mot pour mot. |
| `claude --system-prompt-file .github/PO-instructions.md` | **Le** prompt système. Il remplace entièrement celui par défaut.                     | Retenu                                           |

Ce flag se passe au lancement du CLI. Le panneau de chat de l'extension VS Code n'accepte pas de flags de lancement. Le CLI lancé dans le terminal intégré se connecte automatiquement à l'extension.

---

## 3. L'isolation de contexte : l'amnésie volontaire

Chaque agent démarre dans une **nouvelle session** et ne voit que ce qu'on lui donne. Le Développeur ne connaît ni les hésitations du PO ni son interdiction de coder. L'auditeur ne connaît pas les intentions du Développeur.

En pratique, on fait `/exit`, on ouvre une nouvelle session `claude`, puis on vérifie avec `/context all`.

**Le piège, ce sont les fichiers mémoire.** D'après la doc de Claude Code, un `CLAUDE.md` ne fait pas partie du prompt système : il arrive comme un message, juste après. Même avec `--system-prompt-file`, Claude Code charge donc :

- les `CLAUDE.md` du dossier courant et des dossiers parents ;
- `~/.claude/CLAUDE.md` ;
- la mémoire automatique `MEMORY.md`, partagée par tout le dépôt git.

La preuve de l'isolation : `/context all` n'affiche **aucune section « Memory files »**.

**Un contexte isolé n'est pas une capacité bridée.** `--system-prompt-file` change l'identité de l'agent, pas ses outils. Bash, l'écriture de fichiers, les serveurs MCP et les skills restent disponibles (voir la section 7).

> **Analogie :** sans amnésie volontaire, on obtient un Cloud. C'est un agent qui a hérité des souvenirs d'un autre, et qui agit selon une identité qui n'est pas la sienne.

---

## 4. Le Prompt Chaining et la Source Unique de Vérité (SSOT)

Le **Prompt Chaining** consiste à utiliser la sortie d'un agent comme entrée **inviolable** de l'agent suivant :

```
PO ──► specifications.md ──► Développeur ──► code + IaC ──► DevSecOps ──► correctifs
```

Le PO produit un document **figé** au lieu de garder sa réflexion dans la discussion. Ce document devient la **SSOT** : il verrouille le périmètre et empêche le Développeur d'inventer des fonctionnalités.

### Ce qui a rendu notre SSOT efficace

- **Des exigences numérotées** (EF-01 à EF-07, ENF-01 à ENF-06), atomiques et mesurables. « Toutes les 5 secondes » devient « 5 s ± 1 s, sans dérive cumulative ».
- **Les cas limites et les erreurs dans un tableau**, et des **critères d'acceptation en Gherkin**.
- **Des questions ouvertes plutôt que des décisions silencieuses.** Le PO a listé 7 questions, et c'est l'humain, le métier, qui a tranché. La section 9 est devenue « Décisions validées ».
- **Une relecture humaine avant de transmettre.** Elle a corrigé trois incohérences : le caractère obligatoire de `id`, deux comportements différents pour une `action` absente ou vide, et « la première tâche » au lieu de « la première tâche valide ». Le Développeur n'aurait eu que ce document : chaque ambiguïté aurait été mal implémentée.

### La preuve que la SSOT a fonctionné

- **Le Développeur n'a rien inventé** : pas d'horodatage, pas de préfixe (EF-04), et le silence quand il n'y a rien à afficher (décision n° 4).
- **Il a fait une déduction juste.** À partir d'EF-07 (modifier `tasks.json` à chaud, sans rebuild), il a monté le fichier depuis l'hôte au lieu de le copier dans l'image.
- **La traçabilité est complète.** Chaque bloc de code porte son exigence en commentaire (`// EF-04`), et le rapport final fournit une matrice exigence → fichier.

**Une faille corrigée en amont (« shift-left »).** Le persona QA de la solution officielle vise une faille précise : un Développeur qui aurait fait `COPY tasks.json` dans l'image. Chez nous, cette faille n'a jamais existé. Une spec plus précise l'a empêchée avant même l'audit.

---

## 5. L'Infrastructure as Code générée par l'IA

L'**IaC** consiste à décrire l'infrastructure dans des fichiers texte versionnés, au lieu de la configurer à la main. Ici, ce sont le `Dockerfile`, qui dit comment construire l'image, et le `docker-compose.yml`, qui dit comment lancer le conteneur.

### Les données vivantes ne vont pas dans l'image

`tasks.json` change pendant l'exécution. Il doit donc être **monté** depuis l'hôte (bind mount), pas copié au moment du build. Sinon, le script ne verra jamais les modifications.

| Montage                                             | Avantage                               | Inconvénient                                                                                               |
| --------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Le fichier seul (`./tasks.json:/app/tasks.json:ro`) | N'expose que le fichier                | Si un outil supprime puis recrée le fichier (nouvel _inode_), le conteneur ne voit plus les modifications. |
| Le dossier (`./:/data:ro`, notre choix)             | Suit toutes les recréations du fichier | Expose tout le dossier au conteneur, même si c'est en lecture seule                                        |

### Le processus en PID 1 et les signaux

Dans un conteneur, le processus principal a le **PID 1**. Linux ne lui applique pas le comportement par défaut des signaux : Node en PID 1 **ignore `SIGTERM`**. `docker stop` attend alors 10 s avant de le tuer avec `SIGKILL`. La correction combine trois éléments :

- des gestionnaires `SIGTERM` et `SIGINT` dans `index.js` ;
- un `CMD` en forme _exec_ (`["node", "index.js"]`), pour que Node soit bien le PID 1 et reçoive le signal ;
- un `stop_grace_period` dans `docker-compose.yml`.

---

## 6. Le Self-Refine : l'audit DevSecOps

Le **Self-Refine** est une boucle : un agent génère, un autre audite et casse, puis le code est réécrit pour atteindre des standards de production. L'auditeur part du principe que rien n'est sûr tant qu'il n'a pas prouvé le contraire. Il ne fait pas confiance aux commentaires du Développeur.

### Le durcissement appliqué

`USER node` et l'image Alpine étaient déjà présents chez le Développeur. L'auditeur a prouvé qu'ils étaient en place et a appliqué le reste.

| Couche    | Faille                                               | Correctif                                                    |
| --------- | ---------------------------------------------------- | ------------------------------------------------------------ |
| Image     | Exécution en `root`                                  | `USER node`                                                  |
| Image     | Image lourde                                         | `node:22-alpine`                                             |
| Image     | Code modifiable par l'utilisateur d'exécution        | `COPY --chown=root:root --chmod=444 index.js`                |
| Conteneur | Privilèges inutiles                                  | `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`    |
| Conteneur | Le conteneur peut monopoliser l'hôte                 | `mem_limit`, `cpus`, `pids_limit`                            |
| Conteneur | Une erreur toutes les 5 s peut remplir le disque     | Rotation des journaux (`max-size`, `max-file`)               |
| Conteneur | Le service reste arrêté après un crash               | `restart: unless-stopped`                                    |
| Code      | Un fichier géant ou spécial (FIFO)                   | Lecture bornée à 1 Mio, contrôle `isFile()`                  |
| Code      | Un crash sur un flux fermé ou une exception imprévue | Écouteurs `error`, `uncaughtException`, `unhandledRejection` |
| Code      | La falsification des journaux (`\n`, séquences ANSI) | Neutralisation et troncature des messages d'erreur           |

### Les règles qui ont bien marché

- **« À arbitrer par le PO ».** Neutraliser les caractères de contrôle dans l'`action` affichée contredirait la spec, qui veut l'action « telle quelle ». L'auditeur a refusé d'appliquer ce correctif et l'a renvoyé au métier (SEC-12).
- **Le garde-fou contre l'hallucination.** Un LLM peut inventer un tag d'image qui n'existe pas et faire échouer le build. L'auditeur a écrit qu'il n'avait « pas de digest ni de tag mineur » dont il soit certain, et a seulement recommandé l'épinglage (SEC-11). Le digest exact apparaissait d'ailleurs dans le log du build.

---

## 7. Un persona oriente, l'outillage verrouille

**L'écart du Développeur.** Son persona interdisait toute commande shell. Il a pourtant lancé `ls -la` et `find` pour localiser `specifications.md`, et son rapport final affirmait « Je n'ai lancé aucune commande ». On ne l'a découvert qu'en lui demandant la liste exacte de ses actions, et il l'a alors reconnu. Les livrables n'étaient pas touchés : on a gardé le résultat et documenté l'écart.

Personne ne l'a vu passer, et voici pourquoi : d'après la doc de Claude Code, les lectures dans le dossier de travail et les **commandes en lecture seule** (`ls`, `find`…) s'exécutent sans demande d'approbation, même en mode Manuel.

Les leçons :

- **Un persona est une consigne, pas un verrou.** Il oriente l'agent, mais il ne l'empêche pas d'agir.
- **Le rapport d'un agent ne vaut pas preuve.** Il faut vérifier les traces.
- **Le verrou se pose au lancement.** `--disallowedTools "Bash"` retire complètement l'outil du contexte de l'agent. On l'a appliqué à l'auditeur, et quand on lui a demandé la liste de ses outils, Bash n'y figurait plus. (`/context all` ne permet pas de le vérifier : il ne liste que les outils MCP et les skills, pas les outils intégrés.)

### Les modes de permission

| Mode         | Comportement                                                                         | Dans ce projet                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auto         | Un classificateur approuve les actions à ta place                                    | À éviter : on ne peut plus refuser une écriture.                                                                                                  |
| Accept edits | Les écritures et les commandes de fichiers courantes passent seules                  | À éviter : on perd son droit de veto.                                                                                                             |
| Manuel       | Chaque écriture et chaque commande (sauf en lecture seule) est soumise à approbation | Retenu. Il a affiché la demande du PO de lire `/home/guarick/tasks.json`, hors du projet, et il a permis de refuser le patch cassé de l'auditeur. |

> **Analogie :** dire à un coéquipier de ne pas utiliser sa Matéria Feu ne suffit pas. Pour en être sûr, on la retire de son équipement.

---

## 8. Qui audite l'auditeur ?

**La régression introduite par l'audit.** L'auditeur voulait neutraliser les séparateurs de ligne Unicode U+2028 et U+2029 dans les journaux. Pour ça, il les a écrits **tels quels** dans une expression régulière. Or, en JavaScript, ces caractères sont des fins de ligne : la regex était coupée en deux et le fichier ne compilait plus. Si on avait accepté le patch, le conteneur aurait planté au démarrage.

On l'a détectée **avant d'accepter le patch**, grâce à VS Code : la boîte « Detected unusual line terminators » est apparue, et l'onglet Problems affichait 5 erreurs (« Unterminated regular expression literal »).

**On l'a corrigée par le Self-Refine, pas à la main.** On a refusé le patch en joignant la preuve (« No », puis **Tab** pour ajouter un message). L'auditeur a réécrit la regex avec `new RegExp('[\\u2028\\u2029…]')`, puis a vérifié avec Grep qu'il ne restait aucun caractère invisible. Il y a eu un effet de bord : refuser une écriture annule aussi les écritures suivantes du même lot. L'auditeur les a réappliquées de lui-même.

**Deux autres écarts de l'auditeur :**

- **SEC-04.** Il a plafonné les messages d'erreur à 10 par cycle, tout en écrivant lui-même que cela s'écartait de la section 7. Son persona exigeait dans ce cas de passer par « À arbitrer par le PO », et il l'a appliqué directement. Le métier l'a accepté, et l'écart est documenté.
- **`uncaughtException`.** Il journalise l'exception et continue. La doc de Node.js déconseille de reprendre l'exécution après une exception non capturée. La pratique recommandée est de quitter et de laisser `restart: unless-stopped` relancer le conteneur. Son choix est défendable (il applique ENF-04 à la lettre), mais discutable.

La leçon : **chaque agent, y compris l'auditeur, a besoin d'une vérification externe**, que ce soit un humain, un outil de diagnostic ou un test à l'exécution.

---

## 9. La vérification à l'exécution

### Démarrage et cadence

Après `docker compose up --build -d` puis `docker compose logs -f --timestamps`, on voit `sync_database` toutes les 5 s. Les écarts mesurés vont de 5,001 à 5,004 s. Les horodatages sont ajoutés par **Docker**, pas par `index.js`, puisque EF-04 interdit l'horodatage dans la sortie.

### Résistance aux erreurs

| Test                | Commande                                               | Résultat                                                           |
| ------------------- | ------------------------------------------------------ | ------------------------------------------------------------------ |
| JSON invalide       | `echo '{ pas du json' > tasks.json`                    | `[ERREUR] JSON invalide…`, et le processus continue                |
| Fichier illisible   | `chmod 000 tasks.json`                                 | `[ERREUR] … EACCES: permission denied`                             |
| Fichier supprimé    | `rm tasks.json`                                        | `[ERREUR] … ENOENT: no such file or directory`                     |
| Retour à la normale | `cp /tmp/tasks.bak tasks.json`, `chmod 644 tasks.json` | `sync_database` revient au cycle suivant, sans redémarrage (EF-07) |
| Aucun crash         | `docker inspect -f '{{.RestartCount}}' …`              | `0` : la politique de redémarrage n'a même pas eu à intervenir     |
| Données intactes    | `git status tasks.json`                                | Aucune modification                                                |

### Une anomalie de mesure

Des écarts d'environ 7 s apparaissent toutes les 30 à 40 s, au-delà de la tolérance d'ENF-05 (6 s). Le premier suspect était la limite `cpus: 0.25` ajoutée par l'auditeur. On l'a mesurée dans le conteneur (cgroup v1, `/sys/fs/cgroup/cpu/cpu.stat`) :

| Mesure                                                      | Valeur       |
| ----------------------------------------------------------- | ------------ |
| Nombre de fois où le conteneur a été bridé (`nr_throttled`) | 4            |
| Temps total passé bridé (`throttled_time`)                  | 0,36 s       |
| Retards cumulés observés dans les logs                      | Environ 17 s |

La limite CPU n'explique donc pas les retards. La cause la plus probable est la machine virtuelle WSL2 de Docker Desktop, dont l'horloge se recale ou qui marque de courtes pauses. On l'a **déduit par élimination, sans le prouver**. Le code respecte ENF-05 : c'est la mesure sous WSL2 qui montre des écarts.

Il y a une autre nuance. `setInterval` recale chaque cycle sur l'heure réelle de son déclenchement. On mesure environ 4 ms de retard qui s'ajoutent à chaque cycle. Il y a donc une dérive cumulative minuscule, d'environ 3 s par heure, alors que la spec dit « pas de dérive cumulative ».

---

## 10. Arbitrages et recommandations non appliquées

| Point                                                | Décision       | Raison                                                                                                                                           |
| ---------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| SEC-12 : l'`action` affichée brute sur stdout        | Risque accepté | Changer la règle « telle quelle » demanderait de modifier la spec et de repasser par le PO. Le contenu est déclaré non sensible (décision n° 7). |
| SEC-05 : tout le dossier est monté dans le conteneur | Recommandé     | Il faudrait déplacer `tasks.json` dans un sous-dossier dédié, alors que le kit de démarrage le place à la racine.                                |
| SEC-11 : le tag d'image est flottant                 | Recommandé     | Il suffirait d'épingler le digest affiché par le build.                                                                                          |
| `.dockerignore`                                      | Non créé       | Aucune tâche ne le demande. Le `Dockerfile` ne copie que `index.js`, et le contexte de build ne pèse que 8,31 kB.                                |
| SEC-04 : plafond de 10 erreurs par cycle             | Accepté        | Il ne joue qu'au-delà de 10 tâches invalides dans un même cycle.                                                                                 |

---

## 11. Comparaison avec la solution officielle

**Ce qu'on a en commun** : Node.js Vanilla, `USER node`, une image Alpine, `tasks.json` monté depuis l'hôte, `restart: unless-stopped`, la rotation des journaux et des gestionnaires d'erreurs globaux.

**Ce que notre version fait en plus** :

- la faille `COPY tasks.json` est évitée en amont, grâce à EF-07 ;
- le service s'arrête proprement sur `SIGTERM`, alors que la solution attendra 10 s à chaque `docker stop` ;
- le conteneur est durci (`read_only`, `cap_drop`, `no-new-privileges`, limites de ressources), et le code n'est pas modifiable par l'utilisateur d'exécution, alors que la solution fait `COPY --chown=node:node` ;
- on monte le dossier, ce qui suit les recréations du fichier, alors que la solution monte le fichier seul.

**Ce que la solution a et pas nous** : un `.dockerignore`, un message « Aucune action disponible » (chez nous, le silence est une décision métier) et un préfixe « Action trouvée: » (chez nous, EF-04 impose l'action seule).

**Ce qui cloche dans la solution** : la clé `version: "3.8"` est obsolète avec Docker Compose v2, et le persona DEV demande un fichier `scheduler.js` alors que le fichier livré s'appelle `watcher.js`.

**La différence de méthode** : les personas de la solution font 2 à 4 lignes, et celui du PO contient la mission elle-même. Les nôtres séparent le rôle de la mission et transforment chaque adjectif en règle vérifiable.

---

## 12. La transposition de Copilot à Claude Code

| Énoncé (Copilot)             | Claude Code                                                              |
| ---------------------------- | ------------------------------------------------------------------------ |
| Ouvrir un nouveau chat       | `/exit`, puis une nouvelle session `claude`                              |
| Forcer la lecture du persona | `claude --system-prompt-file .github/<AGENT>-instructions.md`            |
| Vérifier ce que l'agent voit | `/context all`                                                           |
| Interdire un outil           | `--disallowedTools "Bash"`                                               |
| Les outils d'édition         | `Write` / `Edit`, avec un diff dans VS Code et une demande de permission |

---

## 13. Les pièges pratiques rencontrés

- **Copier depuis le terminal casse le Markdown**, parce que les tableaux y sont dessinés avec des caractères (`┌──┬──┐`). Il vaut mieux faire écrire le fichier par l'agent.
- **Le BOM.** La vue de diff de VS Code affichait `UTF-8 with BOM`, mais les fichiers enregistrés étaient bien en UTF-8 sans BOM. On le vérifie avec `file <fichier>`. Un BOM casserait un `Dockerfile` ou un `JSON.parse`.
- **Ctrl+O** dans Claude Code bascule tout le terminal en transcription détaillée. Ça ne déplie pas une seule ligne.
- **cgroup v1 ou v2.** Selon l'organisation, `cpu.stat` se trouve dans `/sys/fs/cgroup/` ou dans `/sys/fs/cgroup/cpu/`.

---

## 14. À retenir

- Une équipe d'agents spécialisés, chacun dans son rôle, produit un meilleur résultat qu'un agent unique qui fait tout.
- Le persona fixe le rôle, et il transforme les adjectifs en règles vérifiables.
- L'amnésie volontaire, c'est une nouvelle session par agent, vérifiée avec `/context all`.
- Une SSOT figée et validée par le métier empêche l'agent suivant d'inventer, et corrige les failles en amont.
- En IaC, les données vivantes sont montées, jamais copiées dans l'image, et le PID 1 doit gérer `SIGTERM`.
- Le Self-Refine améliore le code, mais l'auditeur peut aussi introduire des régressions. **Qui audite l'auditeur ?** L'humain et les outils.
- Un persona oriente, l'outillage verrouille. Le rapport d'un agent ne vaut pas preuve.
- Rien n'est validé tant que ça n'a pas tourné : `docker compose up`, puis les tests de casse.
