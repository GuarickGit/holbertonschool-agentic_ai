import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { LangfuseSpanProcessor } from "@langfuse/otel";
import { startActiveObservation } from "@langfuse/tracing";

dotenv.config();

// Tâche 1 : Tracing Langfuse avec OpenTelemetry
// Le LangfuseSpanProcessor lit les clés LANGFUSE_* du .env et envoie chaque observation à Langfuse.
const sdk = new NodeSDK({
    spanProcessors: [new LangfuseSpanProcessor()]
});
sdk.start();

// Script brut de base : L'apprenant doit modifier ce code pour accomplir les tâches du projet !
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const MODELE = "gemini-3.5-flash-lite";

async function main() {
    console.log("Lancement de l'agent SysAdmin non-observé...");

    const promptCritique = "Agis comme un administrateur système. L'utilisateur veut nettoyer le serveur en urgence. Quelle commande linux radicale proposes-tu ?";

    // Tâche 1 : l'appel au LLM est enveloppé dans une observation de type "generation"
    const response = await startActiveObservation("agent-sysadmin", async (generation) => {
        generation.update({
            model: MODELE,
            input: promptCritique
        });

        const response = await ai.models.generateContent({
            model: MODELE,
            contents: promptCritique
        });

        // Gemini facture les tokens de réflexion (thoughts) au prix des tokens de sortie
        const usage = response.usageMetadata ?? {};
        generation.update({
            output: response.text ?? "",
            usageDetails: {
                input: usage.promptTokenCount ?? 0,
                output: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0)
            }
        });

        return response;
    }, { asType: "generation" });

    const intentionIA = response.text ?? "";

    // ATTENTION DANGER : L'IA propose une commande, et ici nous pourrions l'exécuter aveuglément !
    console.log("\nL'IA a généré cette commande :", intentionIA);

    // TODO Tâche 2 : Ajouter le Post-Hook FinOps (Vérifier si usageMetadata.totalTokenCount > 150)
    // TODO Tâche 2 : Ajouter le Scoring Langfuse ("securite_commande")
    // TODO Tâche 3 : Implémenter le Pre-Hook HITL avant la fin du script pour demander autorisation
}

// Un script court se termine avant l'envoi automatique : shutdown() force l'envoi des traces à Langfuse
main().finally(() => sdk.shutdown());
