# Test de saturation du contexte

## Réponse avant la purge du contexte

> D'après TESTING_GUIDELINES.md (section 1, « Convention de nommage »), chaque bloc `it()` ou `test()` doit être nommé en anglais selon ce modèle :
>
> `should_[EXPECTED_BEHAVIOR]_when_[CONDITION]`
>
> L'exemple donné par le standard est `should_return_zero_when_cart_is_empty`.
> La section 2 impose aussi le pattern AAA. Le corps de chaque test est découpé en trois blocs, séparés par une ligne vide et commentés `// Arrange`, `// Act` et `// Assert`, avec un seul appel à la fonction testée dans `Act`.
> Les 53 tests de tests/cart*calculator.test.js suivent ce modèle, y compris ceux générés par `it.each` : `'should_return_zero_when_items_is*%s'`devient par exemple`should_return_zero_when_items_is_null`.

## Réponse après la réinitialisation

> D'après TESTING_GUIDELINES.md, chaque bloc `it()` ou `test()` doit être nommé en anglais sous cette forme :
>
> `should_[EXPECTED_BEHAVIOR]_when_[CONDITION]`
>
> L'exemple donné par les guidelines est `should_return_zero_when_cart_is_empty`.

## Constat

Aucune saturation observée : après 4 questions complexes hors sujet, l'agent a restitué la règle de nommage exacte, sans oubli ni hallucination sur cette règle. La réponse après réinitialisation est tout aussi exacte. La différence porte sur la forme : avant la purge, la réponse est plus longue et ajoute le pattern AAA et des éléments sur les tests générés dans la session ; après la purge, elle se limite à la question posée.

Hypothèse : le volume ajouté était trop faible par rapport à la fenêtre de contexte pour dégrader la réponse.
