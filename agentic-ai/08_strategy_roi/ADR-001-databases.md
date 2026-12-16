# ADR-001 : Choix des bases de données

Rédigé pour : l'équipe technique et les décideurs de MegaShop-B2B.

## Statut

Proposé, le 16/12/2026.

## Contexte

| Réf. | Contrainte                                                                   |
| ---- | ---------------------------------------------------------------------------- |
| C0   | 50 000 utilisateurs simultanés, soit environ 10 000 requêtes/s (hypothèse)   |
| C1   | Panier en moins de 50 ms, disponible même si la base principale est en panne |
| C2   | Historique complet et inaltérable de toutes les actions                      |
| C3   | Paiement via une API bancaire répondant en 4 s en moyenne                    |

Ces besoins sont trop différents pour un stockage unique : rapidité et résilience pour le panier, transactions pour les commandes, immuabilité pour l'audit.

## Décision

Nous utilisons quatre stockages, chacun avec un rôle unique. S3 n'est pas une base de données, mais un stockage de fichiers.

| Stockage       | Rôle                                                       | Contraintes servies |
| -------------- | ---------------------------------------------------------- | ------------------- |
| DynamoDB       | Source de vérité des paniers                               | C1, C0              |
| Redis          | Cache du catalogue et des tarifs négociés                  | C1, C0              |
| PostgreSQL     | Base principale : comptes, catalogue, commandes, paiements | C3                  |
| S3 Object Lock | Archive légale des actions                                 | C2                  |

### DynamoDB : les paniers

- Il est **indépendant de PostgreSQL**, donc le panier survit à sa panne (C1).
- Il répond en quelques millisecondes, réplique sur 3 zones de disponibilité (centres de données distincts) et absorbe les pointes sans serveur à gérer (C0).
- Il émet un flux de ses modifications, qui alimente l'audit (C2).
- Chaque **ligne de panier est un élément distinct**, ce qui évite la limite de 400 Ko par élément et la réécriture du panier entier.

### Redis : le catalogue et les tarifs

- Il évite au service Panier d'interroger PostgreSQL (C1).
- Il absorbe les lectures répétées du catalogue (C0).
- Il est **préchargé**, sans expiration courte : un cache rempli à la demande ne permettrait pas d'ajouter un produit jamais consulté pendant une panne.
- Il n'est jamais une source de vérité : tout son contenu peut être reconstruit.

### PostgreSQL : les commandes et les paiements

- Ses transactions garantissent la cohérence entre la commande et le paiement (C3).
- La commande et la demande de paiement sont écrites **dans la même transaction** (mécanisme d'**outbox**) : aucune demande n'est perdue avant son envoi dans la file.
- Il conserve l'état de chaque paiement et sa **clé d'idempotence** (identifiant qui empêche un double débit, si la banque le prend en charge).
- Il est déployé sur plusieurs zones, avec bascule automatique.

### S3 Object Lock : l'archive d'audit

- En **mode conformité**, il applique le principe **WORM** (écrit une fois, lu plusieurs fois) : personne ne peut supprimer un fichier avant l'échéance (C2).
- Il supporte de grands volumes à coût modéré (environ 5 To/an compressés, hypothèse).
- Les événements y arrivent par Kinesis puis Firehose, qui les transportent sans ralentir le panier.

## Alternatives envisagées

| Stockage retenu | Alternative écartée                                      | Intérêt de l'alternative                                                             | Raison du rejet                                                                                                                                                                                                                                                         |
| --------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DynamoDB        | Redis comme stockage du panier                           | Encore plus rapide (moins d'une milliseconde)                                        | Réplication asynchrone : les dernières écritures peuvent être perdues lors d'une bascule                                                                                                                                                                                |
| Redis           | Lecture directe dans des copies en lecture de PostgreSQL | Un composant de moins, et les copies restent lisibles quand la base principale tombe | La panne n'est pas l'argument : le rejet tient à la performance. En pointe, les requêtes de tarifs négociés risquent d'être trop lentes ou irrégulières pour le budget de 50 ms, et tenir la charge demanderait davantage de copies (à confirmer par un test de charge) |
| PostgreSQL      | DynamoDB pour les commandes                              | Une technologie de moins, forte montée en charge                                     | Recherches croisées et rapports beaucoup plus difficiles                                                                                                                                                                                                                |
| S3 Object Lock  | Table PostgreSQL en ajout seul                           | Recherche immédiate en SQL                                                           | Un administrateur peut la modifier, et le volume pèserait sur la base                                                                                                                                                                                                   |

## Conséquences

**Bénéfices**

- Une panne de PostgreSQL n'arrête ni le panier ni, en principe, la collecte d'audit.
- Chaque stockage se dimensionne séparément.

**Inconvénients et risques**

| Risque                                                  | Réponse                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Quatre technologies à exploiter et superviser           | Uniquement des services managés                                              |
| Dépendance forte à AWS                                  | Acceptée. PostgreSQL et Redis restent les plus portables                     |
| Validation de commande impossible si PostgreSQL tombe   | Suspendre le paiement avec un message clair                                  |
| Prix périmé dans le cache ou le panier                  | Revérifier prix et stock à la validation                                     |
| Panne de Redis : ajout de nouveaux produits dégradé     | Réplique sur une seconde zone ; les lignes déjà au panier restent lisibles   |
| Le flux DynamoDB n'indique pas qui a supprimé une ligne | Enregistrer la suppression et son auteur avant d'effacer                     |
| Événements d'audit en double                            | Identifiant unique par événement                                             |
| Donnée erronée ou personnelle impossible à effacer      | Pseudonymiser, et tester en mode gouvernance (contournable) avant activation |

**À valider avant acceptation**

- La latence de 50 ms, par un test de charge.
- La taille du catalogue et des tarifs négociés, qui détermine celle du cache Redis.
- La durée légale de conservation (10 ans supposés).
