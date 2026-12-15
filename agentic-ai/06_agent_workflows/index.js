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

// Durcissement : tasks.json est une entrée externe non fiable.
// Taille maximale acceptée (un fichier plus gros est traité comme illisible).
const MAX_FILE_BYTES = 1024 * 1024;
const READ_CHUNK_BYTES = 64 * 1024;
// Longueur maximale d'un message d'erreur écrit sur stderr.
const MAX_LOG_LENGTH = 300;
// Nombre maximal de messages "tâche invalide" détaillés par cycle (anti-inondation des journaux).
const MAX_TASK_ERRORS_PER_CYCLE = 10;

// Caractères de contrôle à neutraliser dans les journaux : C0 (0000-001F), DEL et C1 (007F-009F),
// et les séparateurs de ligne Unicode (2028, 2029). Les antislashs sont doublés dans la chaîne :
// le fichier source ne contient que des séquences d'échappement ASCII.
const CONTROL_CHARS = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g');

// Un flux de sortie fermé (EPIPE) émet un événement 'error' : sans écouteur,
// il provoquerait une exception non capturée et l'arrêt du processus (ENF-04).
process.stdout.on('error', () => {});
process.stderr.on('error', () => {});

// Neutralise les caractères de contrôle (retours à la ligne, séquences ANSI...)
// et borne la longueur : empêche la falsification des journaux via le contenu
// de tasks.json ou les messages d'erreur qui en citent des extraits.
function sanitizeForLog(value) {
  const escaped = String(value).replace(
    CONTROL_CHARS,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
  );
  return escaped.length > MAX_LOG_LENGTH ? escaped.slice(0, MAX_LOG_LENGTH) + '...' : escaped;
}

// Journalisation d'erreur sur stderr (section 7, ENF-03). Ne lève jamais d'exception.
function logError(message) {
  try {
    process.stderr.write('[ERREUR] ' + sanitizeForLog(message) + '\n');
  } catch (e) {
    // Rien d'autre à faire : la journalisation ne doit jamais arrêter le service.
  }
}

// EF-03 / EF-04 / EF-05 / section 7 : retourne l'action de la première tâche
// "pending" valide, ou null s'il n'y en a pas.
function findFirstPendingAction(tasks) {
  let invalidCount = 0;

  const reportInvalidSummary = () => {
    if (invalidCount > MAX_TASK_ERRORS_PER_CYCLE) {
      logError(`${invalidCount - MAX_TASK_ERRORS_PER_CYCLE} autre(s) tâche(s) pending invalide(s) ignorée(s) (messages détaillés limités à ${MAX_TASK_ERRORS_PER_CYCLE} par cycle).`);
    }
  };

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
      invalidCount++;
      if (invalidCount <= MAX_TASK_ERRORS_PER_CYCLE) {
        const id = Number.isInteger(task.id) ? task.id : 'inconnu';
        logError(`Tâche pending à l'index ${i} (id: ${id}) : champ "action" absent ou vide, tâche ignorée.`);
      }
      continue;
    }

    reportInvalidSummary();
    return task.action;
  }

  reportInvalidSummary();
  return null;
}

// Lecture bornée de tasks.json : refuse tout ce qui n'est pas un fichier régulier
// (FIFO, répertoire, périphérique) et tout fichier plus gros que MAX_FILE_BYTES.
// O_NONBLOCK évite qu'un open() sur un FIFO bloque indéfiniment un thread libuv.
function readTasksFile(callback) {
  const flags = fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0);

  fs.open(TASKS_FILE, flags, (openErr, fd) => {
    if (openErr) {
      callback(openErr);
      return;
    }

    let finished = false;
    const finish = (err, content) => {
      if (finished) return;
      finished = true;
      fs.close(fd, () => {});
      callback(err, content);
    };

    const tooBig = () => new Error(`fichier trop volumineux (maximum ${MAX_FILE_BYTES} octets)`);

    fs.fstat(fd, (statErr, stats) => {
      if (statErr) {
        finish(statErr);
        return;
      }
      if (!stats.isFile()) {
        finish(new Error("le chemin n'est pas un fichier régulier"));
        return;
      }
      if (stats.size > MAX_FILE_BYTES) {
        finish(tooBig());
        return;
      }

      // Le fichier peut grandir entre fstat et la lecture : la lecture reste bornée.
      const chunks = [];
      let total = 0;
      const readNext = () => {
        const buffer = Buffer.allocUnsafe(Math.min(READ_CHUNK_BYTES, MAX_FILE_BYTES + 1 - total));
        fs.read(fd, buffer, 0, buffer.length, null, (readErr, bytesRead) => {
          if (readErr) {
            finish(readErr);
            return;
          }
          if (bytesRead === 0) {
            finish(null, Buffer.concat(chunks, total).toString('utf8'));
            return;
          }
          chunks.push(buffer.subarray(0, bytesRead));
          total += bytesRead;
          if (total > MAX_FILE_BYTES) {
            finish(tooBig());
            return;
          }
          readNext();
        });
      };
      readNext();
    });
  });
}

// Interprétation du contenu lu. Toute erreur reste confinée au cycle courant.
function processContent(content) {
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
    process.stdout.write(action + '\n');
  }
}

// Un cycle de lecture. EF-01 : relecture complète du fichier à chaque cycle.
// EF-06 : aucun état conservé entre deux cycles.
function runCycle() {
  try {
    readTasksFile((err, content) => {
      // Section 7 : fichier inexistant ou illisible (verrouillé, permissions).
      // ENF-04 : l'erreur ne stoppe jamais le processus.
      if (err) {
        logError(`Impossible de lire ${TASKS_FILE} : ${err.message}`);
        return;
      }
      try {
        processContent(content);
      } catch (e) {
        logError(`Erreur inattendue pendant le traitement de ${TASKS_FILE} : ${e && e.message}`);
      }
    });
  } catch (e) {
    logError(`Erreur inattendue au démarrage du cycle : ${e && e.message}`);
  }
}

// ENF-04 : filet de sécurité ultime. Aucune exception ni rejet non capturé
// ne doit arrêter le service ; chaque cycle est indépendant (EF-06).
process.on('uncaughtException', (err) => {
  logError(`Exception non capturée : ${err && err.message ? err.message : err}`);
});
process.on('unhandledRejection', (reason) => {
  logError(`Rejet de promesse non capturé : ${reason && reason.message ? reason.message : reason}`);
});

// ENF-02 : arrêt immédiat à la réception de SIGTERM (docker stop) ou SIGINT (Ctrl+C).
// Node en PID 1 n'a pas de gestion par défaut de ces signaux : il faut les traiter.
let timer = null;
function shutdown() {
  if (timer !== null) clearInterval(timer);
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// EF-02 / ENF-05 : setInterval planifie chaque cycle sur une cadence fixe de 5 s,
// indépendamment de la durée du cycle précédent (pas de dérive cumulative).
// Le premier cycle est lancé immédiatement.
runCycle();
timer = setInterval(runCycle, INTERVAL_MS);
