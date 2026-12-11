# Mode Ingénieur — Nouvel Outil MCP `update_customer_status`

> Exercice réalisé avec **Claude Code** (extension VS Code) à la place de GitHub Copilot.
> Le serveur a été rechargé via `/mcp` > `crm-server` > **Reconnect** (équivalent du rechargement dans VS Code).

## Tool ajouté

- `update_customer_status` (serveur `crm-server`), affiché dans Claude Code sous le nom `mcp__crm-server__update_customer_status`

## Paramètres transmis lors du test

```json
{
  "email": "dev@entreprise.com",
  "new_status": "Inactif"
}
```

## Résultat retourné par le Tool

> Succès: le statut du client dev@entreprise.com est passé de "Active" à "Inactif".

## Vérification avant autorisation (Human-in-the-Loop)

- Le panneau Claude Code est passé du mode **Auto** au mode **Manual** pour que l'appel du Tool demande une autorisation.
- Avant de valider la demande « Do you want to proceed with mcp**crm-server**update_customer_status? », j'ai vérifié que le nom du Tool était bien `update_customer_status` et que les paramètres étaient `email: "dev@entreprise.com"` et `new_status: "Inactif"`.
- L'appel a été autorisé une seule fois (**Yes**), sans autorisation permanente pour la session.
