# Architecture technique : MegaShop-B2B

Diagramme de l'infrastructure produit par l'agent « Architecte Cloud Senior » (persona `.claude/ARCHITECT-instructions.md`) à partir du besoin métier `contexte-business.md`.

```mermaid
flowchart TB
    U["Acheteurs professionnels"]
    EDGE["CloudFront et WAF<br/>CDN et filtrage"]
    LB["Répartiteur de charge"]
    IDP["Cognito<br/>authentification"]

    subgraph APP["Conteneurs ECS Fargate, multi-AZ"]
        CART["Service Panier"]
        CAT["Service Catalogue"]
        ORD["Service Commande"]
        RELAY["Relais outbox"]
        PAY["Workers de paiement<br/>disjoncteur et plafond"]
    end

    subgraph DATA["Données"]
        DDB[("DynamoDB<br/>paniers")]
        REDIS[("Redis<br/>catalogue et tarifs")]
        PG[("PostgreSQL multi-AZ<br/>commandes, comptes, outbox")]
    end

    subgraph ASYNC["Paiement asynchrone"]
        SQS["File SQS"]
        DLQ["File des échecs"]
    end

    BANK["API bancaire externe<br/>environ 4 s"]

    subgraph AUDIT["Audit, compte AWS séparé"]
        KIN["Kinesis<br/>flux d'événements"]
        FH["Firehose<br/>archivage"]
        S3[("S3 Object Lock<br/>WORM")]
        SIGN["Manifeste signé<br/>contrôle d'intégrité"]
        ATH["Athena<br/>recherche légale"]
    end

    U -->|"HTTPS"| EDGE
    U -->|"connexion"| IDP
    EDGE --> LB
    LB -->|"panier, moins de 50 ms"| CART
    LB -->|"consultation"| CAT
    LB -->|"commande et statut"| ORD

    CART -->|"lecture et écriture"| DDB
    CART -->|"lecture des tarifs"| REDIS
    CAT -->|"lecture en cache"| REDIS
    CAT -->|"source de référence"| PG
    ORD -->|"transaction : commande et outbox"| PG

    RELAY -->|"lit l'outbox"| PG
    RELAY -->|"demande de paiement"| SQS
    SQS -->|"consomme"| PAY
    SQS -->|"après plusieurs échecs"| DLQ
    PAY -->|"état du paiement"| PG
    PAY -->|"appel avec clé d'idempotence"| BANK

    DDB -->|"flux des changements"| KIN
    RELAY -->|"événements métier"| KIN
    CART -->|"tentatives refusées"| KIN
    CAT -->|"consultations"| KIN
    ORD -->|"tentatives refusées"| KIN
    KIN --> FH
    FH -->|"écriture verrouillée"| S3
    SIGN -->|"empreintes chaînées"| S3
    ATH -->|"interroge"| S3
```
