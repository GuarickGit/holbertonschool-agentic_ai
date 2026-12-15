# ENF-01 : image du service à partir d'une image officielle Node.js
FROM node:22-alpine

WORKDIR /app

# Aucune dépendance npm : on copie uniquement le code du service
COPY package.json index.js ./

# Exécution avec l'utilisateur non-root fourni par l'image officielle
USER node

# ENF-02 : forme "exec" -> node est le PID 1 et reçoit directement SIGTERM
CMD ["node", "index.js"]
