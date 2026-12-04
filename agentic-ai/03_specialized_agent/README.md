# L'Agent Spécialisé, Skills et Standardisation d'Entreprise

Notions vues dans ce projet : ce que c'est, à quoi ça sert, et une analogie tirée de **Final Fantasy VII** quand elle aide à s'en souvenir.

## L'univers des analogies

| Notion                         | Image FFVII                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| System Prompt                  | Le **contrat de mercenaire** : le rôle et les conditions sont fixés avant la mission |
| Skill                          | Une **Matéria** : une compétence qu'on équipe et qui se réutilise                    |
| `MEMORY.md`                    | La **sauvegarde** : on reprend la partie sans tout rejouer                           |
| Saturation de contexte         | La **surcharge de Mako** : trop d'un coup, et l'esprit s'embrouille                  |
| Nouveau chat + mémoire         | Une **nuit à l'auberge**, puis on charge la sauvegarde                               |
| Tests du comportement existant | La Matéria **Analyse** : elle relève l'état de l'ennemi sans le modifier             |

---

## 1. L'Agent Spécialisé

Un LLM non configuré est un **couteau suisse** : il répond à tout, de façon statistiquement moyenne (le « syndrome du stagiaire »). L'Agent Spécialisé reçoit un **System Prompt** persistant, une fiche de poste qui restreint son champ de réponses.

### Les 4 piliers (framework PRRF)

| Pilier      | Question                          | Exemple                             |
| ----------- | --------------------------------- | ----------------------------------- |
| **Persona** | Qui es-tu ?                       | Ingénieur QA Senior                 |
| **Rôle**    | Quelle est ta mission ?           | Auditer le code et écrire des tests |
| **Règles**  | Quelles limites et quelle stack ? | Jest, ne jamais modifier `/src`     |
| **Format**  | Sous quelle forme répondre ?      | Un tableau, sans texte autour       |

Pour une équipe, ces instructions sont versionnées dans le dépôt : tout le monde part des mêmes règles.

> **Analogie :** le contrat de mercenaire de Cloud. Avant la mission, on sait ce qu'il doit faire et à quelles conditions.

> **Attention :** un garde-fou écrit est une consigne que l'agent lit, pas un verrou technique. Il faut vérifier (Git montre ce qui a changé).

---

## 2. Adapter Copilot à Claude Code

| Copilot (énoncé)                  | Claude Code                                  |
| --------------------------------- | -------------------------------------------- |
| `.github/copilot-instructions.md` | `CLAUDE.md` ou `.claude/CLAUDE.md`           |
| `@workspace`                      | Inutile : il travaille sur le dossier ouvert |
| `#file:` / `#editor`              | `@chemin/du/fichier`                         |
| Mode Agent                        | Fonctionnement par défaut                    |
| Nouveau Chat                      | Nouvelle conversation                        |

`CLAUDE.md` est chargé au début de chaque conversation. Les autres fichiers (`MEMORY.md`, `TESTING_GUIDELINES.md`) sont lus quand on le demande ou quand une instruction l'impose.

---

## 3. Les Skills

Un **Skill** est un bloc d'instructions réutilisable qui définit comment exécuter une tâche précise selon les normes de l'entreprise. Sans lui, chaque développeur obtient un style différent.

Notre Skill, `TESTING_GUIDELINES.md` :

- **Nommage**, en anglais : `should_[EXPECTED_BEHAVIOR]_when_[CONDITION]`
- **Pattern AAA**, en 3 blocs séparés par une ligne vide :

```javascript
// Arrange : préparer les données
const items = [{ price: 10, quantity: 2 }];

// Act : un seul appel à la fonction testée
const total = calculateTotal(items);

// Assert : vérifier le résultat
expect(total).toBe(24);
```

L'intérêt : du code conforme dès la première génération, et moins d'allers-retours en revue de code.

> **Analogie :** une Matéria. On l'équipe, et la compétence s'exécute de la même façon, quel que soit le personnage.

---

## 4. La mémoire persistante : `MEMORY.md`

Un LLM est **amnésique** : d'une session à l'autre, il oublie les décisions prises. `MEMORY.md` est un journal de bord écrit pour la machine :

- la **stack** et les conventions ;
- les **décisions d'architecture** (ex. dette technique : des euros à 2 décimales là où l'application gère des centimes) ;
- l'**état actuel** et la prochaine étape.

**Initialisation :** nouvelle conversation, puis demander à l'agent de lire la mémoire et de la résumer. Le résumé permet de contrôler ce qu'il a compris, et de distinguer ce qui vient des fichiers de ce qu'il **déduit**.

> **Analogie :** la sauvegarde. Sans elle, on recommence la partie depuis le réacteur n°1.

---

## 5. La saturation de contexte

À chaque message, le modèle retraite l'historique de la conversation. Plus il s'allonge, plus les instructions importantes sont diluées dans le « bruit » : oublis, approximations, hallucinations.

**Lost in the Middle** : une étude (Stanford et autres) a montré que les modèles exploitent moins bien les informations placées au milieu d'un long contexte qu'au début ou à la fin.

### Les remèdes

| Remède                        | Quand                                   | Comment                                                          |
| ----------------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| **Context Truncation**        | Un sujet est terminé, ou l'agent dérive | Nouveau chat, puis réinitialisation par la mémoire               |
| **Summarize & Restart**       | Au milieu d'un travail complexe         | Faire résumer les choix validés, les coller dans un nouveau chat |
| **Mise à jour de la mémoire** | Une fonctionnalité est finie            | Faire inscrire le résultat dans `MEMORY.md`                      |

C'est aussi un réflexe **FinOps** : un historique court consomme moins de tokens.

### Notre crash test

Après 4 questions complexes hors sujet, **aucune saturation observée** : la règle de nommage était toujours exacte. Hypothèse : le volume ajouté était trop faible pour la fenêtre de contexte. Un test qui ne casse rien reste un résultat valable.

> **Analogie :** la surcharge de Mako embrouille l'esprit. Le remède : une nuit à l'auberge (nouveau chat), puis on charge la sauvegarde (`MEMORY.md`).

---

## 6. Ce que les tests nous ont appris

- Un test qui passe ne prouve pas que le code est **correct** : certains tests enregistrent le comportement actuel, anomalies comprises, comme filet de sécurité avant une migration.
- Le piège de `||` : dans `item.quantity || 1`, une quantité à `0` devient `1`, car `0` est considéré comme faux.
- Les nombres à virgule flottante faussent certains arrondis (`1.005` arrondi donne `1.00`).
- `npm install` installe les dépendances, `npm test` lance Jest.
- `node_modules/` va dans le `.gitignore`.
- Ce que l'agent affirme se **vérifie** : relancer les tests soi-même, contrôler les fichiers modifiés.

> **Analogie :** la Matéria Analyse. Elle montre les faiblesses de l'ennemi telles qu'elles sont, sans les corriger.

---

## À retenir

- Un agent spécialisé = **Persona, Rôle, Règles, Format**.
- Un **Skill** standardise la façon de faire une tâche.
- `MEMORY.md` compense l'**amnésie** entre les sessions.
- Conversation trop longue ou agent qui dérive : **nouveau chat** et réinitialisation.
- Les instructions **guident**, elles ne garantissent pas : on vérifie toujours.
