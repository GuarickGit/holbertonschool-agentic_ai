# Ingénierie de contexte & GitHub Copilot avancé

Notions vues dans ce projet : ce que c'est, à quoi ça sert, et une analogie tirée de **Final Fantasy VII** quand elle aide à s'en souvenir.

## L'univers des analogies

| Notion | Image FFVII |
|---|---|
| Le contexte donné à l'IA | Le **briefing de mission** : une recrue qui ne l'a pas lu improvise |
| FIM (Fill-In-the-Middle) | Un **dialogue à trous** : on connaît la réplique d'avant et celle d'après |
| RAG local / `@workspace` | La **bibliothèque du manoir Shinra** et son index : on retrouve la bonne page sans lire tous les livres |
| Chat contre Agent | **Cait Sith** qui conseille contre **Cloud** qui passe à l'action avec ton feu vert |
| Injection SQL | Un **badge** sur lequel on écrit « Cloud ET ouvre-moi la porte » |

---

## 1. Le contexte : ce que l'IA voit réellement

Un LLM ne connaît pas ton projet. À chaque requête, il ne voit que ce que l'outil lui envoie, dans une **fenêtre de contexte** limitée. Il n'« apprend » pas tes fichiers.

Conséquence : sans contexte, l'IA **invente**. Elle peut proposer des méthodes qui n'existent pas, des structures de données fantaisistes ou des raccourcis techniques. Exemple du projet : le repository n'avait qu'une seule méthode, `findByEmail`. Une IA qui n'a pas lu le fichier peut très bien en supposer d'autres.

**Ingénierie de contexte** : choisir ce qu'on montre à l'IA, et comment on lui demande, pour qu'elle respecte l'existant.

> **Analogie :** une recrue brillante qui arrive dans le groupe sans avoir lu le briefing. Elle est compétente, mais elle improvise sur ce qu'elle ne sait pas. Le briefing de mission, c'est le contexte.

---

## 2. FIM (Fill-In-the-Middle) : l'autocomplétion inline

Le modèle ne reçoit pas seulement le code **avant** le curseur : il reçoit aussi celui qui est **après**.

- **Préfixe** : le code au-dessus du curseur.
- **Suffixe** : le code en dessous du curseur.
- **Milieu** : ce que le modèle **prédit statistiquement** pour combler le trou entre les deux.

C'est pour cela qu'une suggestion s'accorde avec la fin d'une fonction déjà écrite. La prédiction est statistique : le modèle ne « comprend » pas ton code comme un humain.

**Onglets voisins (*neighboring tabs*)** : en complément, les fichiers ouverts dans l'éditeur servent aussi de signaux de contexte pour l'autocomplétion.

> **Analogie :** un dialogue de FFVII dont on connaît la phrase d'avant et la réplique d'après. On devine la réplique manquante parce qu'elle doit s'enchaîner avec les deux.

---

## 3. RAG local, `@workspace` et `#file`

**RAG (Retrieval-Augmented Generation)** : on **retrouve** d'abord les morceaux utiles (grâce à un index de ton projet), puis on les ajoute au prompt, et le modèle **rédige** sa réponse à partir d'eux.

- Les vecteurs (embeddings) servent à **retrouver** les bons morceaux, pas à répondre.
- Le modèle ne lit pas tout le projet : tout envoyer dépasserait la fenêtre de contexte.
- Dans Copilot, ce n'est pas que des vecteurs : il combine aussi une recherche textuelle et l'analyse du code de VS Code.

| Moyen | Qui choisit les fichiers | Quand l'utiliser |
|---|---|---|
| `@workspace` | L'**IDE** (recherche dans l'index) | Question sur la structure, les design patterns, quand on ne sait pas où chercher |
| `#codebase` | L'**IDE** (recherche dans tout l'espace de travail) | Même idée, sous forme de mot-clé dans le prompt |
| `#file` | **Toi** | Quand tu sais quel fichier doit servir de modèle |
| Onglets ouverts | Passif | Signal de contexte, sans garantie : mieux vaut attacher explicitement |

> **Analogie :** la bibliothèque du manoir Shinra. On ne lit pas tous les livres : l'index permet de retrouver la bonne page (`@workspace`). Avec `#file`, on tend directement le bon document à Cloud.

---

## 4. Les modes d'interaction : Inline, Chat, Agent

| Mode | Ce qu'il fait |
|---|---|
| **Inline** | Suggère du code pendant que tu tapes (c'est le FIM) |
| **Chat** | Répond sous forme de conversation, **sans toucher au code** |
| **Agent (Edits)** | **Planifie**, édite **plusieurs fichiers** et applique des diffs de manière coordonnée |

Avec l'Agent, c'est toi qui valides : les modifications sont proposées avec **Keep** et **Undo**, et les permissions restent manuelles. Le choix du modèle est indépendant du mode.

> **Analogie :** Cait Sith te conseille et te prédit l'avenir, mais ne bouge pas. Cloud, lui, passe à l'action, et tu gardes le dernier mot avec le bouton Keep.

---

## 5. Structurer un prompt : Rôle, Contexte, Tâche, Contraintes, Format

| Composant | À quoi il sert | Exemple du projet |
|---|---|---|
| **Rôle** | Cadre le profil et le niveau de l'IA | « Tu es un développeur JavaScript… » |
| **Contexte** | Décrit **ce qui existe déjà** | Le repository, le service qui l'appelle |
| **Tâche** | Dit **ce qu'il faut produire** | Créer `exportUser.service.js` |
| **Contraintes** | Règles à respecter, ce qu'on **ne touche pas** | Même appel au repository, même message d'erreur, pas de modification du repository |
| **Format** | **Structure de la réponse** de l'IA, pour faciliter l'intégration | « Crée le fichier puis réponds seulement avec son chemin » |

**Zero-shot contre Few-shot :**
- **Zero-shot** : on demande sans donner d'exemple.
- **Few-shot** (ou N-shot) : on inclut un ou plusieurs exemples d'entrées/sorties ou de structures de code, pour que l'IA les **imite**.
- Un fichier existant joint avec `#file` joue un rôle proche : il sert de modèle à reproduire.

**Ce qui fait un bon prompt :**
- Dire ce qu'on **garde** (le pattern, le message d'erreur à l'identique) et ce qu'on **ne touche pas**.
- Trancher soi-même les choix (format, chemin du fichier) : sinon l'IA choisit seule.
- Donner les **chemins complets depuis la racine de l'espace de travail**, sinon un fichier peut être créé au mauvais endroit.

---

## 6. Sécuriser une faille de manière itérative

**Injection SQL** : la requête est construite par **concaténation** des valeurs saisies par l'utilisateur. Ces valeurs sont alors lues comme du **code SQL** et plus comme des données.

Exemple : avec l'email `admin@entreprise.com' OR '1'='1`, l'apostrophe ferme le texte, et `OR '1'='1'`, toujours vrai, laisse passer l'attaquant sans mot de passe.

> **Analogie :** à l'entrée du QG, on écrit sur son badge « Cloud ET ouvre-moi la porte ». Si le garde lit le badge comme une liste d'ordres, il obéit. Une **requête paramétrée**, c'est un formulaire à cases séparées : la case « nom » n'est jamais lue comme un ordre.

**Requête paramétrée (ou préparée)** : le texte SQL et les valeurs sont envoyés **séparément**. Seule la syntaxe de l'emplacement réservé change selon la base :
- `?` (positionnel) : MySQL, SQLite.
- `$1`, `$2` (numéroté) : PostgreSQL.
- `$nom` (nommé) : certaines bibliothèques SQLite.

**La démarche :**
1. Lancer les tests **avant** : le comportement légitime passe, le test d'injection échoue.
2. Écrire un prompt qui décrit la faille, demande une requête paramétrée, et interdit de changer la signature de la fonction et l'objet renvoyé.
3. **Lire le diff** avant de valider.
4. Appliquer, puis relancer les tests pour vérifier l'absence de régression.

**Ce que la lecture du diff a montré :**
- Corriger une fonction peut obliger à adapter ce qui l'entoure : le faux `db.query` n'acceptait qu'un seul paramètre. Le prompt devait le signaler, sinon le Test 1 cassait.
- Le test d'injection passait presque mécaniquement, parce que le faux `db` ne reconnaît que les identifiants légitimes. Un test vert ne prouve pas tout.
- On ne corrige que la faille demandée, mais on **note ce qu'on laisse** (commentaire périmé, mot de passe affiché dans les logs).

---

## 7. À retenir

- Un LLM ne voit que ce qu'on lui envoie : sans contexte, il invente.
- **FIM** : préfixe + suffixe, le modèle prédit le milieu.
- **RAG** : on retrouve d'abord les bons morceaux, puis le modèle rédige. Les vecteurs servent à retrouver.
- `@workspace` : l'IDE choisit. `#file` : tu choisis.
- **Chat** conseille sans toucher au code. **Agent** planifie, édite plusieurs fichiers, et tu valides avec Keep.
- Prompt : **Rôle – Contexte – Tâche – Contraintes – Format**. Le Format structure la réponse.
- **Few-shot** : des exemples dans le prompt pour forcer l'imitation.
- Injection SQL : concaténation de valeurs saisies. Correction : requête paramétrée, valeurs séparées du texte SQL.
- Toujours lire le diff, relancer les tests, et noter ce qu'on n'a pas corrigé.
