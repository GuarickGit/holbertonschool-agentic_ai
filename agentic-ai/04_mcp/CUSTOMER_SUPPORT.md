# Agent « Support Client » — Exécution d'un Tool de lecture

> Exercice réalisé avec **Claude Code** (extension VS Code) à la place de GitHub Copilot Chat.

## Prompt utilisé

> Un client se plaint que sa commande est bloquée. Son email est `ceo@entreprise.com`. Exécute explicitement l'outil MCP nommé `get_customer_status` pour trouver le statut de sa commande et rédige un brouillon d'email d'excuses techniques.

## Tool MCP exécuté

- `get_customer_status` (serveur `crm-server`), affiché dans Claude Code sous le nom `mcp__crm-server__get_customer_status`

## Statut de commande retourné par le CRM

- **Retardée - Rupture de stock**

## Brouillon d'e-mail généré par l'Agent

> **À :** ceo@entreprise.com
> **Objet :** Retard de votre commande : nos excuses et la suite
>
> Madame, Monsieur,
>
> Vous nous avez signalé que votre commande était bloquée, et je vous présente nos excuses pour cette situation et pour la gêne qu'elle occasionne.
>
> Après vérification dans notre système, votre commande est **retardée en raison d'une rupture de stock**.
>
> Voici ce que nous vous proposons :
>
> - **Nouvelle date estimée :** je vous la communiquerai au plus tard le **[date du prochain point]**, après confirmation du réapprovisionnement.
> - **Suivi prioritaire :** en tant que client VIP, vous pouvez me contacter directement au **[téléphone / email direct]**.
> - **Si ce délai ne vous convient pas :** nous étudierons avec vous les solutions possibles, **[produit de remplacement, livraison partielle ou annulation avec remboursement]**.
>
> Nous vous remercions de votre patience et de votre confiance.
>
> Bien cordialement,
> **[Prénom Nom]**
> **[Fonction, entreprise]**
