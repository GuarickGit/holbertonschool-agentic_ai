# MCP Setup — crm-server

> Exercice réalisé avec **Claude Code** (extension VS Code, sous WSL) à la place de GitHub Copilot.
> La configuration du serveur se trouve donc dans `.mcp.json` (format Claude Code) au lieu de `.vscode/mcp.json`.

## Serveur MCP configuré

- `crm-server`

## Tool CRM détecté

- `get_customer_status` : récupère le statut d'un client et l'état de sa commande à partir de son email.

## Résultat de la vérification

- **Commande `/mcp` dans Claude Code :** `crm-server` apparaît dans la section _Project_ avec l'état **Connected**, et le Tool `get_customer_status` figure dans sa liste de Tools (serveur activé).
- **Question « Quels sont les outils externes (MCP) auxquels tu as accès ? » :** Claude cite `crm-server` et son Tool `get_customer_status`, à côté des autres serveurs MCP de la session (claude-vscode, easel, claude-artifacts, Claude Docs). Gmail, Google Calendar et Google Drive sont en attente d'authentification.
