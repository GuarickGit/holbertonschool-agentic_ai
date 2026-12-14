# Spécification fonctionnelle — Afficheur de tâche en attente (tasks.json)

## 1. Objectif

Le besoin consiste à surveiller en continu un fichier `tasks.json` contenant une liste de tâches, et à afficher dans la console l'action associée à la première tâche dont le statut est `pending`. Cette surveillance doit se faire par relecture périodique du fichier (toutes les 5 secondes) et le service doit pouvoir être exécuté dans un conteneur Docker.

## 2. Périmètre

**Inclus :**

- Lecture périodique (toutes les 5 secondes) d'un fichier `tasks.json`.
- Identification de la première tâche au statut `pending`.
- Affichage de la valeur du champ `action` de cette tâche sur la sortie standard.
- Prise en compte des modifications du fichier `tasks.json` effectuées pendant que le conteneur est en cours d'exécution, sans reconstruction ni redémarrage.
- Gestion des erreurs de lecture/format sans interruption du cycle.
- Exécution du service dans un conteneur Docker.

**Exclu :**

- Toute modification du fichier `tasks.json` (le script est en lecture seule).
- Tout changement de statut d'une tâche (ex. passage de `pending` à `done`).
- Toute exécution réelle de l'action affichée (le script affiche l'action, il ne l'exécute pas).
- Toute interface graphique, API HTTP ou interaction utilisateur autre que la console.
- Authentification, autorisation, ou chiffrement des données.
- Persistance, historique ou journalisation structurée au-delà de la console.
- Toute configuration externe du chemin d'accès au fichier (variable d'environnement, argument de ligne de commande) : un chemin par défaut documenté est suffisant.

## 3. User Story

En tant qu'opérateur supervisant une file de tâches, je veux voir afficher en continu l'action de la prochaine tâche en attente, afin de savoir immédiatement quelle action doit être traitée en priorité sans avoir à ouvrir manuellement le fichier `tasks.json`.

## 4. Données d'entrée

Source : fichier `tasks.json`, lu depuis un chemin par défaut documenté par le Développeur, contenant à sa racine un tableau d'objets « tâche ». Ce fichier peut être modifié par l'opérateur pendant que le conteneur est en cours d'exécution (voir EF-07).

| Champ    | Type attendu | Valeurs possibles / contraintes                                                                                                                                       | Obligatoire                                                            | Description                    |
| -------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------ |
| `id`     | Entier       | Présent dans les données                                                                                                                                              | Non (non utilisé par le traitement ; aucune exigence d'unicité)        | Identifiant de la tâche        |
| `status` | Chaîne       | Valeurs observées dans les données : `pending`, `done`. Liste non exhaustive — seule `pending` déclenche un effet, aucune validation des autres valeurs n'est requise | Oui                                                                    | Statut courant de la tâche     |
| `action` | Chaîne       | Affichée telle quelle, sans transformation (ex. `sync_database`)                                                                                                      | Oui pour une tâche `pending` à afficher (voir cas limite en section 7) | Libellé de l'action à afficher |

L'ordre des tâches dans le tableau JSON fait foi pour déterminer « la première » tâche `pending` (ordre d'apparition = ordre d'indexation dans le tableau, du premier au dernier élément).

## 5. Exigences fonctionnelles

- **EF-01** : À chaque cycle, le script doit lire intégralement le contenu du fichier `tasks.json` depuis le disque (pas de valeur mise en cache d'un cycle à l'autre).
- **EF-02** : Le script doit déclencher un nouveau cycle de lecture toutes les 5 secondes, de façon continue, jusqu'à réception d'un ordre d'arrêt (voir ENF-02).
- **EF-03** : À chaque cycle, le script doit parcourir le tableau de tâches dans l'ordre de ses éléments et identifier la première tâche dont le champ `status` vaut exactement `pending`.
- **EF-04** : Lorsqu'une tâche `pending` valide (champ `action` non absent et non vide) est identifiée, le script doit écrire sur la sortie standard la valeur du champ `action` de cette tâche, suivie d'un retour à la ligne, sans ajout d'un préfixe, d'un horodatage ou de toute autre donnée sur cette même ligne.
- **EF-05** : Lorsqu'aucune tâche du tableau n'a le statut `pending`, ou qu'aucune tâche `pending` valide n'a pu être identifiée, lors d'un cycle, le script ne doit écrire aucune ligne sur la sortie standard pour ce cycle.
- **EF-06** : Chaque cycle de lecture est indépendant : le résultat d'un cycle (affichage ou absence d'affichage) ne dépend d'aucun état mémorisé d'un cycle précédent.
- **EF-07** : Toute modification du contenu de `tasks.json` effectuée pendant l'exécution du conteneur doit être prise en compte au plus tard lors du cycle de lecture suivant celui pendant lequel la modification a eu lieu, sans qu'il soit nécessaire de reconstruire l'image Docker ni de redémarrer le conteneur.

## 6. Exigences non fonctionnelles

- **ENF-01** : Le service doit s'exécuter dans un conteneur Docker (exigence de résultat : le livrable, une fois démarré en conteneur, doit produire le comportement décrit en section 5 sans action manuelle supplémentaire).
- **ENF-02** : À réception d'un ordre d'arrêt du conteneur, le processus doit se terminer dans un délai maximal de 5 secondes.
- **ENF-03** : Les sorties du script (affichage de l'action en EF-04, messages d'erreur en section 7) doivent être consultables via les mécanismes standards de journalisation d'un conteneur Docker (flux de sortie standard et d'erreur du conteneur).
- **ENF-04** : Une erreur survenant pendant un cycle (lecture ou interprétation du fichier) ne doit jamais provoquer l'arrêt du processus : le cycle suivant doit être déclenché normalement 5 secondes après le début du cycle en erreur.
- **ENF-05** : L'intervalle entre le début de deux cycles de lecture consécutifs doit être de 5 secondes, avec une tolérance maximale de ±1 seconde, indépendamment de la durée de traitement du cycle précédent (pas de dérive cumulative).
- **ENF-06** : Le script doit accéder à `tasks.json` via un chemin par défaut documenté ; aucune configuration externe n'est exigée par le besoin métier pour que le script localise le fichier.

## 7. Cas limites et gestion des erreurs

| Cas                                                                                    | Comportement attendu                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le fichier `tasks.json` n'existe pas au moment d'un cycle                              | Le script écrit un message d'erreur explicite sur la sortie d'erreur, n'écrit rien sur la sortie standard pour ce cycle, et poursuit au cycle suivant                                                                                                                                                 |
| Le fichier `tasks.json` contient un JSON syntaxiquement invalide                       | Le script écrit un message d'erreur explicite sur la sortie d'erreur, n'écrit rien sur la sortie standard pour ce cycle, et poursuit au cycle suivant                                                                                                                                                 |
| Le fichier `tasks.json` est un tableau vide (`[]`)                                     | Aucune tâche `pending` ne peut être trouvée : comportement identique à EF-05 (aucune ligne sur la sortie standard)                                                                                                                                                                                    |
| Une tâche du tableau ne possède pas le champ `status`                                  | Cette tâche est ignorée dans la recherche de la première tâche `pending` ; la recherche se poursuit sur les tâches suivantes                                                                                                                                                                          |
| La tâche identifiée comme première `pending` a un champ `action` absent ou vide        | Un message d'erreur explicite est écrit sur la sortie d'erreur pour cette tâche ; cette tâche est ignorée et la recherche se poursuit sur les tâches `pending` suivantes du tableau (une tâche `pending` suivante valide, si elle existe, est alors affichée pour ce même cycle conformément à EF-04) |
| Le fichier devient temporairement illisible (verrouillé, permissions) pendant un cycle | Traitement identique au cas « fichier inexistant » : erreur explicite sur la sortie d'erreur, poursuite au cycle suivant                                                                                                                                                                              |
| Plusieurs tâches ont le statut `pending`                                               | Seule la première tâche `pending` valide (voir cas « action absente ou vide ») rencontrée dans l'ordre du tableau est prise en compte ; les autres sont ignorées pour ce cycle                                                                                                                        |
| Le fichier `tasks.json` est modifié pendant que le conteneur est en cours d'exécution  | La modification est prise en compte au plus tard au cycle de lecture suivant, sans reconstruction d'image ni redémarrage du conteneur (EF-07)                                                                                                                                                         |

## 8. Critères d'acceptation

```gherkin
Fonctionnalité : Affichage périodique de l'action de la première tâche en attente

  Scénario : Une tâche pending existe et est la première du tableau
    Étant donné un fichier tasks.json contenant une tâche de statut "pending" avec l'action "sync_database" en première position du tableau
    Quand un cycle de lecture s'exécute
    Alors la sortie standard contient exactement la ligne "sync_database"

  Scénario : Plusieurs tâches pending, seule la première est affichée
    Étant donné un fichier tasks.json contenant deux tâches de statut "pending", la première avec l'action "sync_database", la seconde avec l'action "clear_cache"
    Quand un cycle de lecture s'exécute
    Alors la sortie standard contient la ligne "sync_database"
    Et la sortie standard ne contient pas la ligne "clear_cache"

  Scénario : Aucune tâche pending
    Étant donné un fichier tasks.json dans lequel aucune tâche n'a le statut "pending" (toutes les tâches ont le statut "done")
    Quand un cycle de lecture s'exécute
    Alors aucune ligne n'est écrite sur la sortie standard pour ce cycle

  Scénario : Fichier tasks.json absent
    Étant donné qu'aucun fichier tasks.json n'est accessible au chemin par défaut attendu
    Quand un cycle de lecture s'exécute
    Alors un message d'erreur explicite est écrit sur la sortie d'erreur
    Et le processus continue de s'exécuter

  Scénario : Fichier tasks.json syntaxiquement invalide
    Étant donné un fichier tasks.json dont le contenu n'est pas un JSON valide
    Quand un cycle de lecture s'exécute
    Alors un message d'erreur explicite est écrit sur la sortie d'erreur
    Et le processus continue de s'exécuter

  Scénario : Première tâche pending avec action absente ou vide
    Étant donné un fichier tasks.json dont la première tâche de statut "pending" a un champ action absent ou vide, et une seconde tâche de statut "pending" avec l'action "sync_database"
    Quand un cycle de lecture s'exécute
    Alors un message d'erreur explicite est écrit sur la sortie d'erreur
    Et la sortie standard contient la ligne "sync_database"

  Scénario : Respect de la périodicité de 5 secondes
    Étant donné que le script est en cours d'exécution
    Quand on mesure l'écart de temps entre le début de deux cycles de lecture consécutifs
    Alors cet écart est compris entre 4 et 6 secondes

  Scénario : Modification du fichier sans reconstruction ni redémarrage du conteneur
    Étant donné que le conteneur est en cours d'exécution avec un fichier tasks.json ne contenant aucune tâche pending
    Quand l'opérateur modifie le contenu du fichier tasks.json pour y ajouter une tâche de statut "pending" avec l'action "sync_database", sans reconstruire l'image ni redémarrer le conteneur
    Alors la ligne "sync_database" apparaît sur la sortie standard au plus tard au cycle de lecture suivant

  Scénario : Exécution dans un conteneur Docker
    Étant donné que le livrable est démarré comme conteneur Docker avec accès à un fichier tasks.json valide au chemin par défaut documenté
    Quand une tâche "pending" est présente dans ce fichier
    Alors l'action de cette tâche est consultable via les journaux du conteneur

  Scénario : Arrêt propre du service
    Étant donné que le conteneur est en cours d'exécution
    Quand un ordre d'arrêt est envoyé au conteneur
    Alors le conteneur est arrêté dans un délai maximal de 5 secondes
```

## 9. Décisions validées

Les points suivants ont été validés par le Product Owner ; ils font partie intégrante de la spécification et ne constituent plus des questions ouvertes.

1. **Emplacement de `tasks.json`** : un chemin par défaut documenté par le Développeur est suffisant, sans nécessité de configuration externe (ENF-06). Exigence métier associée : l'opérateur doit pouvoir modifier `tasks.json` pendant que le conteneur est en cours d'exécution, et cette modification doit être prise en compte au cycle de lecture suivant, sans reconstruction d'image ni redémarrage du conteneur (EF-07).
2. **Valeurs du champ `status`** : les données contiennent `pending` et `done` (liste non exhaustive). Seule la valeur `pending` déclenche un effet ; aucune validation n'est effectuée sur les autres valeurs.
3. **Format du champ `action`** : chaîne de caractères affichée telle quelle, sans transformation (ex. `sync_database`).
4. **Absence de tâche `pending`** : le script reste silencieux (aucune ligne affichée sur la sortie standard) pour ce cycle.
5. **Champ `id`** : entier, présent dans les données, non utilisé par le traitement ; aucune exigence d'unicité ni de contrôle n'est requise.
6. **Durée de vie du service** : exécution infinie jusqu'à réception d'un ordre d'arrêt explicite du conteneur.
7. **Confidentialité** : le contenu de `tasks.json` est considéré comme non sensible ; aucune exigence de sécurité additionnelle n'est formulée.
