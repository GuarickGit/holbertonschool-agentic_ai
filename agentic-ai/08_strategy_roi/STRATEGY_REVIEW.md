# Revue stratégique : Agentic Ops et architecture MegaShop-B2B

**Destinataire :** CTO · **Objet :** faut-il adopter l'Agentic Ops, et l'architecture conçue avec l'IA est-elle exploitable ?

> **Recommandation : oui, sous conditions.** Sur nos tâches tests, l'agent divise le coût par près de cinq et libère environ 80 % du temps de développement. Ce temps doit être réinvesti dans la conception et la vérification : l'IA produit vite des propositions solides, mais pas toujours justes.

## 1. Le ROI en bref (tâche 0)

Trois tâches types ont été chiffrées avec et sans agent (`roi-simulator.csv`).

| Indicateur        | Sans agent | Avec agent | Écart                  |
| ----------------- | ---------- | ---------- | ---------------------- |
| Coût total        | 4 800 €    | 989,50 €   | −3 810,50 € (−79 %)    |
| Temps humain      | 88 h       | 17 h       | −71 h (−81 %)          |
| Coût API (tokens) | —          | 39,50 €    | 4 % du coût avec agent |

**Économies principales :**

- **En valeur**, le Refactoring Legacy rapporte le plus (1 775 €), car c'est la tâche la plus longue.
- **En proportion**, le Module Authentification gagne le plus (−87 %) : une tâche standard, que l'agent traite presque seul (4 h humaines au lieu de 32).
- **Même le cas le moins favorable**, le Refactoring (−74 %), reste largement rentable.

**Ce que cela signifie :** le coût de l'IA est marginal ; le vrai levier est le temps humain libéré. La question n'est donc pas « combien coûte l'API ? », mais « que faire des 71 heures récupérées ? ».

**Limites :** le prix des licences n'est pas chiffré, et l'échantillon ne compte que trois tâches estimées.

## 2. L'architecture proposée (tâche 1)

Pour MegaShop-B2B (50 000 utilisateurs simultanés), l'agent « Architecte Cloud Senior » a conçu une architecture AWS en quatre blocs isolés, pour qu'une panne ou une lenteur dans l'un ne se propage pas aux autres :

1. **Entrée et calcul** : CDN, pare-feu applicatif et répartiteur de charge, devant des conteneurs qui s'adaptent automatiquement au trafic.
2. **Panier** : un stockage dédié, séparé de la base principale, avec un cache pour le catalogue et les tarifs.
3. **Commandes et paiement** : une base transactionnelle, et un paiement traité en arrière-plan par une file de messages.
4. **Audit** : un flux d'événements qui alimente une archive verrouillée, dans un compte séparé.

## 3. Les choix techniques majeurs

| Besoin                                              | Choix retenu                                   | Ce qu'il apporte                                     |
| --------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| Panier < 50 ms, même si la base tombe               | DynamoDB + cache Redis préchargé               | Le panier ne dépend plus de PostgreSQL               |
| Logs d'audit inaltérables                           | S3 Object Lock en mode conformité              | Aucune suppression possible, administrateurs compris |
| API bancaire à 4 s                                  | Outbox, file SQS et workers, clé d'idempotence | Réponse immédiate à l'acheteur, pas de double débit  |
| Commandes et paiements cohérents (besoin implicite) | PostgreSQL multi-zones                         | Transactions fiables entre commande et paiement      |

## 4. Un choix de l'IA conservé : DynamoDB pour le panier

**Ce que l'IA a proposé :** faire de DynamoDB la source de vérité du panier, et non une simple copie de PostgreSQL.

**Pourquoi nous le conservons :**

- C'est la seule option étudiée qui respecte **les deux** exigences du panier à la fois. Un cache devant PostgreSQL ne permet plus d'écrire quand la base tombe ; Redis seul peut perdre les dernières écritures lors d'une bascule.
- C'est un service managé, répliqué sur trois zones : aucun serveur à exploiter pour tenir les pointes.
- Ses contreparties sont connues et acceptables : dépendance à AWS, coût à la requête, et prix à revérifier au moment de la commande.

## 5. Un choix remis en question : l'argument des copies en lecture

**Ce que l'IA a écrit :** dans l'ADR, elle écartait les copies en lecture de PostgreSQL (comme alternative à Redis) à cause de la « dépendance du panier » à la base.

**Pourquoi nous l'avons contesté :** une copie en lecture est une instance distincte, qui continue de répondre quand la base principale tombe. L'argument ne tenait pas.

**Résultat :** interrogé, l'agent a reconnu l'erreur et corrigé le motif. C'est la **performance**, le respect des 50 ms en pointe, qui justifie Redis, à confirmer par un test de charge. La décision ne change pas, mais elle repose désormais sur un argument défendable.

**Leçon :** une IA produit des justifications plausibles, mais une décision mal argumentée tombe à la première question d'un comité. La relecture humaine reste indispensable.

## 6. Les compromis de l'architecture

| Axe                    | Ce que l'on gagne                                                                                            | Ce que l'on paie                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Performance            | Panier découplé, budget estimé à 25 ms sur 50                                                                | Estimation non prouvée : test de charge obligatoire                                                    |
| Résilience             | Le panier survit à une panne de PostgreSQL ; la lenteur bancaire est contenue (disjoncteur, file des échecs) | Pendant une panne de PostgreSQL, la validation de commande est suspendue                               |
| Sécurité et conformité | Audit infalsifiable, aucune donnée de carte stockée                                                          | Une donnée écrite par erreur ne peut plus être effacée : il faut pseudonymiser avant d'archiver (RGPD) |
| Complexité             | Chaque besoin a un outil adapté                                                                              | Quatre stockages et plusieurs flux asynchrones à superviser ; l'équipe doit maîtriser l'événementiel   |
| Coût                   | Services managés payés à l'usage ; archives anciennes en stockage froid                                      | Facture AWS non chiffrée à ce stade, et forte dépendance à un seul fournisseur                         |

## 7. Conclusion : notre recommandation

**Nous recommandons l'Agentic Ops**, à quatre conditions :

1. **Compléter le TCO** avec le coût des licences, et le mesurer sur un pilote réel plutôt que sur des estimations.
2. **Maintenir une relecture humaine systématique** : la tâche 1 montre qu'une IA peut avancer un argument faux avec assurance.
3. **Commencer par des tâches bien cadrées**, là où le gain est le plus net (−87 % sur l'authentification).
4. **Réinvestir le temps libéré** dans l'architecture, les tests et la sécurité, plutôt que dans davantage de code.

**L'architecture MegaShop-B2B est une base solide**, mais elle reste une proposition tant que trois points ne sont pas validés : la latence par un test de charge, les capacités de l'API bancaire (idempotence, consultation de statut) et la durée légale de conservation des logs.

**Nous ne recommanderions pas cette approche** à une équipe qui n'a ni le temps ni les compétences pour challenger l'IA : sans contrôle humain, le gain de vitesse se paie en décisions fragiles.
