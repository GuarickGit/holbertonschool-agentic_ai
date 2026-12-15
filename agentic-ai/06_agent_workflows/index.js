'use strict';

// Afficheur de la première tâche "pending" de tasks.json.
// Node.js vanilla : uniquement des modules natifs.

const fs = require('fs');

// ENF-06 : chemin par défaut documenté, sans configuration externe.
// Dans le conteneur, le dossier du projet est monté en lecture seule sur /data
// (voir docker-compose.yml) : le fichier est donc lu à /data/tasks.json.
const TASKS_FILE = '/data/tasks.json';

// EF-02 / ENF-05 : un cycle toutes les 5 secondes.
const INTERVAL_MS = 5000;

// Journalisation d'erreur sur stderr (section 7, ENF-03).
function logError(message) {
  process.stderr.write(`[ERREUR] ${message}\n`);
}

// EF-03 / EF-04 / EF-05 / section 7 : retourne l'action de la première tâche
// "pending" valide, ou null s'il n'y en a pas.
function findFirstPendingAction(tasks) {
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];

    // Section 7 : une tâche sans champ `status` (ou qui n'est pas un objet) est ignorée.
    // EF-03 : `status` doit valoir exactement "pending".
    if (task === null || typeof task !== 'object' || task.status !== 'pending') {
      continue;
    }

    // Section 7 : `action` absent ou vide -> erreur sur stderr, tâche ignorée,
    // la recherche continue sur les tâches suivantes.
    if (typeof task.action !== 'string' || task.action.trim() === '') {
      logError(`Tâche pending à l'index ${i} (id: ${task.id}) : champ "action" absent ou vide, tâche ignorée.`);
      continue;
    }

    return task.action;
  }
  return null;
}

// Un cycle de lecture. EF-01 : relecture complète du fichier à chaque cycle.
// EF-06 : aucun état conservé entre deux cycles.
function runCycle() {
  fs.readFile(TASKS_FILE, 'utf8', (err, content) => {
    // Section 7 : fichier inexistant ou illisible (verrouillé, permissions).
    // ENF-04 : l'erreur ne stoppe jamais le processus.
    if (err) {
      logError(`Impossible de lire ${TASKS_FILE} : ${err.message}`);
      return;
    }

    // Section 7 : JSON syntaxiquement invalide.
    let tasks;
    try {
      tasks = JSON.parse(content);
    } catch (parseErr) {
      logError(`JSON invalide dans ${TASKS_FILE} : ${parseErr.message}`);
      return;
    }

    // Format attendu : un tableau à la racine (section 4).
    if (!Array.isArray(tasks)) {
      logError(`Format invalide dans ${TASKS_FILE} : un tableau de tâches est attendu à la racine.`);
      return;
    }

    // Section 7 : tableau vide -> aucune tâche pending, rien n'est affiché (EF-05).
    const action = findFirstPendingAction(tasks);
    if (action !== null) {
      // EF-04 : l'action seule, suivie d'un retour à la ligne.
      process.stdout.write(`${action}\n`);
    }
  });
}

// EF-02 / ENF-05 : setInterval planifie chaque cycle sur une cadence fixe de 5 s,
// indépendamment de la durée du cycle précédent (pas de dérive cumulative).
// Le premier cycle est lancé immédiatement.
runCycle();
const timer = setInterval(runCycle, INTERVAL_MS);

// ENF-02 : arrêt immédiat à la réception de SIGTERM (docker stop) ou SIGINT (Ctrl+C).
// Node en PID 1 n'a pas de gestion par défaut de ces signaux : il faut les traiter.
function shutdown() {
  clearInterval(timer);
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
