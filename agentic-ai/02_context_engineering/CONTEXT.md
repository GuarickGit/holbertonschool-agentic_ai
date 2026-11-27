# CONTEXT.md

## Prompt utilisé

```
Rôle : Tu es un développeur JavaScript qui travaille sur un projet Node.js.

Contexte : Le projet a un `UserRepository` qui sait retrouver un utilisateur grâce à son email, et un `UserService` qui appelle le repository puis lance une erreur si aucun utilisateur n'est trouvé.
Fichiers de référence : #file:02_context_engineering/src/repositories/user.repository.js et #file:02_context_engineering/src/services/user.service.js

Tâche : Crée un nouveau service `exportUser.service.js` dans `02_context_engineering/src/services/` qui récupère un utilisateur à partir de son email et renvoie ses données au format JSON.

Contraintes :
- Récupère l'utilisateur en appelant `userRepository.findByEmail`, importé comme dans `user.service.js`, sans créer de nouvelle méthode dans le repository ni le modifier.
- Si l'utilisateur est introuvable, lance une `Error` avec exactement le même message que dans `user.service.js`.

Format : Crée directement le fichier, sans modifier aucun autre fichier, puis réponds seulement avec le chemin du fichier créé.
```

## Fichiers fournis à Copilot comme contexte

- `02_context_engineering/src/repositories/user.repository.js`
- `02_context_engineering/src/services/user.service.js`

## Service généré

- Nom : `exportUser.service.js`
- Chemin : `02_context_engineering/src/services/exportUser.service.js`

## Éléments de l'architecture existante repris par l'IA

- Import du repository avec `require('../repositories/user.repository')`, dans la constante `userRepository`.
- Même structure : une classe de service avec une méthode `async` qui prend le même paramètre, `email`.
- Même accès aux données : appel à `userRepository.findByEmail(email)`, sans nouvelle méthode ni modification du repository.
- Même gestion d'exception : `if (!user)` puis `throw new Error` avec le même message, « Utilisateur introuvable dans le système ».
- Même export à la fin : `module.exports = new ...()`, une instance de la classe.
