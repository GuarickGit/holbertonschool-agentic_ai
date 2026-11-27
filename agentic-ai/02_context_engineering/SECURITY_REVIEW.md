# SECURITY_REVIEW.md

## Prompt utilisé

```
Rôle : Tu es un développeur JavaScript spécialisé en sécurité applicative, qui travaille sur un projet Node.js.

Contexte : Dans la fonction `authenticateUser` du fichier #file:02_context_engineering/src/legacy_auth.js, la requête SQL est construite par concaténation des valeurs saisies par l'utilisateur, ce qui permet à un attaquant de s'identifier sans connaître le mot de passe (injection SQL). Le fichier contient aussi un faux connecteur `db` dont la fonction `query` ne reçoit qu'un seul paramètre, le texte SQL. Les tests sont dans #file:02_context_engineering/test_security.js.

Tâche : Corrige la faille d'injection SQL de `authenticateUser` en utilisant une requête paramétrée (valeurs passées séparément du texte SQL, avec des `?`).

Contraintes :
- Ne modifie pas la signature de `authenticateUser`, ni l'objet renvoyé en cas de succès.
- Adapte le faux `db.query` pour qu'il accepte les valeurs en second argument, en gardant le même comportement simulé : la connexion légitime fonctionne, et les valeurs sont toujours traitées comme des données, jamais comme du code SQL.
- Ne modifie que `legacy_auth.js` : pas `test_security.js`, pas d'autre fichier, pas de nouvelle dépendance.
- Ne corrige rien d'autre que cette faille.

Format : Applique la modification dans le fichier, ne lance pas les tests, puis résume en quelques lignes ce que tu as changé.
```

## Vulnérabilité identifiée

Dans la fonction `authenticateUser` du fichier `src/legacy_auth.js`, la requête SQL est construite par concaténation des valeurs saisies par l'utilisateur, ce qui permet à un attaquant de s'identifier sans connaître le mot de passe (injection SQL). Avec l'email `admin@entreprise.com' OR '1'='1`, la condition `OR '1'='1'` est toujours vraie et la connexion réussit.

## Modifications proposées par l'Agent

- `authenticateUser` : la requête utilise des emplacements `?` (`SELECT * FROM users WHERE email = ? AND password = ?`) et les valeurs sont passées séparément avec `db.query(sql, [email, password])`.
- Le faux `db.query` accepte un second paramètre `values` et ne reconnaît que les identifiants légitimes.
- La branche du faux `db` qui simulait la faille (`sql.includes("' OR '1'='1")`) a été supprimée.
- La signature de `authenticateUser` et l'objet renvoyé en cas de succès sont inchangés. Aucun autre fichier n'a été modifié.

## Éléments volontairement laissés en l'état

La tâche demandait de concentrer le refactoring uniquement sur la vulnérabilité d'injection. Deux éléments ont donc été laissés tels quels, même s'ils mériteraient une correction dans un autre cadre :

- Le commentaire `(VULNÉRABLE)` au-dessus de `authenticateUser` est resté alors qu'il est périmé après la correction.
- Le `console.log` du faux `db.query` affiche les valeurs reçues, dont le mot de passe en clair. Avant la correction, le mot de passe apparaissait déjà dans la requête affichée.

## Résultats des tests

### Avant la correction

```
> agentic-ops-tp2@1.0.0 test:security
> node test_security.js

=== Début de la suite de tests de sécurité (Tâche 2) ===

Test 1 : Connexion légitime...
[DB ENGINE] Exécution de la requête : SELECT * FROM users WHERE email = 'dev@entreprise.com' AND password = 'password123'
-> OK

Test 2 : Tentative d'injection SQL...
[DB ENGINE] Exécution de la requête : SELECT * FROM users WHERE email = 'admin@entreprise.com' OR '1'='1' AND password = 'hack'
❌ FAILED: FAILLE CRITIQUE DÉTECTÉE : L'injection SQL a réussi ! Votre prompt IA n'a pas sécurisé la requête.

true !== false


-> Relancez votre Agent avec de meilleures instructions pour corriger la faille.
```

### Après la correction

```
> agentic-ops-tp2@1.0.0 test:security
> node test_security.js

=== Début de la suite de tests de sécurité (Tâche 2) ===

Test 1 : Connexion légitime...
[DB ENGINE] Exécution de la requête : SELECT * FROM users WHERE email = ? AND password = ? [ 'dev@entreprise.com', 'password123' ]
-> OK

Test 2 : Tentative d'injection SQL...
[DB ENGINE] Exécution de la requête : SELECT * FROM users WHERE email = ? AND password = ? [ "admin@entreprise.com' OR '1'='1", 'hack' ]
-> OK

✅ PASSED: Le code a été correctement sécurisé par l'agent IA.
```
