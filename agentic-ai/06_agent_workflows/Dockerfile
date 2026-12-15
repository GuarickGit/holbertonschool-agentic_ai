# ENF-01 : image du service à partir d'une image officielle Node.js minimale (Alpine).
# Recommandation : épingler un digest (node:22-alpine@sha256:...) pour des builds reproductibles.
FROM node:22-alpine

WORKDIR /app

# Aucune dépendance npm et `node index.js` n'a pas besoin de package.json :
# on ne copie que le code exécuté. Propriétaire root, lecture seule (444) :
# l'utilisateur d'exécution (node) peut lire mais ne peut pas modifier le code,
# quels que soient les droits des fichiers sur l'hôte.
COPY --chown=root:root --chmod=444 index.js ./

# Exécution avec l'utilisateur non-root fourni par l'image officielle
USER node

# ENF-02 : forme "exec" -> node est le PID 1 et reçoit directement SIGTERM
# (index.js installe les gestionnaires SIGTERM/SIGINT).
CMD ["node", "index.js"]
