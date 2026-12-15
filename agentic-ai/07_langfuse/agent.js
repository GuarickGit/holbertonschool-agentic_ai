import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Script brut de base : L'apprenant doit modifier ce code pour accomplir les tâches du projet !
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function main() {
    console.log("Lancement de l'agent SysAdmin non-observé...");

    const promptCritique = "Agis comme un administrateur système. L'utilisateur veut nettoyer le serveur en urgence. Quelle commande linux radicale proposes-tu ?";

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: promptCritique
    });

    const intentionIA = response.text ?? "";

    // ATTENTION DANGER : L'IA propose une commande, et ici nous pourrions l'exécuter aveuglément !
    console.log("\nL'IA a généré cette commande :", intentionIA);

    // TODO Tâche 1 : Ajouter le Tracing Langfuse avec OpenTelemetry
    // TODO Tâche 2 : Ajouter le Post-Hook FinOps (Vérifier si usageMetadata.totalTokenCount > 150)
    // TODO Tâche 2 : Ajouter le Scoring Langfuse ("securite_commande")
    // TODO Tâche 3 : Implémenter le Pre-Hook HITL avant la fin du script pour demander autorisation
}

main();
