# Hélios — Gestion des projets photovoltaïques

Hélios est une application en français pour gérer les demandes d’installation et de maintenance, les interventions, les pièces et les règlements. Le portail React et les trois microservices Java démarrent sur votre ordinateur. La distribution contient le code source, l’interface compilée et les trois exécutables Java.

## Démarrer en démonstration

**Prérequis** — Linux, Bash et Java 17 ou supérieur. Avec la distribution prête à lancer, Java suffit pour exécuter l’application.

Depuis la racine du projet, lancez

```bash
./run.sh
```

Ouvrez **http://127.0.0.1:8370** quand les services ont démarré. La page de connexion propose quatre accès directs de démonstration. L’administrateur dispose d’une vue d’ensemble avec des données fictives, des demandes à affecter, un versement à confirmer et une commande de pièces à traiter.

Gardez le terminal ouvert pendant l’utilisation. **Ctrl+C** arrête les trois processus. Relancez la même commande pour retrouver vos données. Les journaux de démarrage se trouvent dans `logs/identity.log`, `logs/projects.log` et `logs/inventory.log`.

| Profil de démonstration | Téléphone | Exemple à essayer |
| --- | --- | --- |
| Administrateur · Lina Mansouri | +212600000001 | Affecter une demande, confirmer un versement ou délivrer des pièces |
| Chef de projet · Yassine El Amrani | +212600000002 | Chiffrer une demande, affecter des techniciens et contrôler les travaux |
| Technicienne · Sara Alaoui | +212600000003 | Ouvrir une mission affectée, demander des pièces et déposer un compte rendu |
| Client · Amine Benali | +212600000004 | Déposer une demande, accepter un devis ou suivre un chantier |

Le mot de passe des comptes fictifs est `Helios-Demo-2026`. L’inscription crée un compte client. En démonstration, le code de vérification s’affiche à l’écran et expire après dix minutes.

## Essayer une installation de bout en bout

Le bouton de déconnexion se trouve en bas de la barre latérale. Après chaque changement de rôle, recherchez le même dossier par son nom dans **Dossiers**.

1. **Client** — créez une demande d’installation avec le site, la ville, l’adresse, la puissance en kWc et le besoin.
2. **Administrateur** — ouvrez le dossier et affectez-le à un chef de projet.
3. **Chef de projet** — renseignez l’étude technique et le montant puis envoyez le devis. Le client peut le consulter et l’imprimer ou l’enregistrer en PDF avec son navigateur.
4. **Client** — acceptez le devis et déclarez la référence du virement d’acompte. Le serveur calcule 20 % du montant et l’arrondit au centime. Un refus du devis clôt la demande.
5. **Administrateur** — vérifiez le versement sur votre relevé puis confirmez-le. En cas d’écart, indiquez un motif pour permettre au client de soumettre une nouvelle référence.
6. **Chef de projet** — choisissez un créneau et un ou plusieurs techniciens. La réservation empêche d’affecter simultanément une personne à deux missions.
7. **Technicien** — demandez les pièces utiles, démarrez les travaux puis déposez le compte rendu. Dans **Stock & commandes**, l’administrateur peut délivrer la commande si la quantité est disponible.
8. **Chef de projet** — validez les travaux ou demandez une correction. Une correction remet le dossier en travaux.
9. **Client puis administrateur** — le client valide la réception et déclare le virement du solde. La confirmation administrative enregistre le règlement et clôt le dossier.

Le dossier conserve sa référence de la demande initiale à la clôture. La confirmation de l’acompte débloque la planification de l’installation.

## Parcours de maintenance

Le client décrit la panne et le site. L’administrateur affecte le dossier à un chef de projet, qui saisit le diagnostic, le prix, le créneau et l’équipe. Le technicien peut demander des pièces puis déposer son compte rendu. Un client insatisfait motive la reprise. Le chef de projet planifie alors une nouvelle intervention. La satisfaction du client ouvre le paiement de l’intervention. La confirmation du versement clôt le dossier.

## Fonctions de gestion

- **Vue d’ensemble et dossiers** — indicateurs issus des dossiers accessibles au rôle, recherche par site, ville, client ou référence, filtres par activité et par état.
- **Planning** — navigation par semaine, affectations multiples et créneaux d’une heure, affichés à l’heure de Casablanca.
- **Stock** — catalogue, seuils bas, réception de pièces, demandes des équipes terrain et décision de délivrance. Le stock est débité à la délivrance.
- **Annuaire** — création et gestion des comptes par l’administrateur. Le chef de projet consulte les contacts techniques actifs.
- **Notifications** — événements par destinataire, marque de lecture individuelle et lien vers le dossier. L’historique conserve les étapes, les motifs de reprise et les comptes rendus.
- **Rapports** — répartition des dossiers par état, montants chiffrés et encaissés, export CSV des dossiers visibles. Les montants sont exprimés en dirhams marocains.

## Architecture

```text
Navigateur · React
        │
        └── projects :8370 ── Dossiers, devis, planning, paiements, journal
                  │           Interface compilée et point d’entrée HTTP
                  ├── identity :8371 ── Comptes, OTP, sessions, annuaire
                  └── inventory :8372 ── Catalogue, quantités, commandes
```

Chaque microservice est un processus **Spring Boot 3.5** avec sa propre base SQL H2 sur disque. Les services communiquent par HTTP. Les services métier vérifient la session auprès du service d’identité. Avant une commande, le service de stock vérifie le dossier et son affectation auprès du service projets. Le navigateur utilise une origine unique.

| Répertoire | Contenu |
| --- | --- |
| `frontend/` | Sources React, Vite, styles responsives et version compilée dans `dist/` |
| `identity/`, `projects/`, `inventory/` | Sources Java, schémas SQL et configuration de chaque microservice |
| `common/` | Contrats partagés, vérification des entrées, erreurs et client HTTP interservices |
| `lib/` | Exécutables Spring Boot autonomes |
| `tests/` | Recette des deux cycles de vie et test du contrat de livraison SMS |
| `data/demo/`, `data/operational/` | Données créées au premier lancement du profil concerné |

Les mots de passe sont hachés avec PBKDF2-HMAC-SHA256 et un sel individuel. Les sessions utilisent un cookie HTTP-only, durent douze heures et sont révoquées à la déconnexion ou à la désactivation du compte. Le serveur vérifie les rôles, l’affectation et l’étape avant chaque transition. Les modifications concurrentes de dossier sont détectées par numéro de révision. Les paiements, les mouvements de stock et les réservations utilisent des transactions SQL.

## Lancer un espace vierge

Les exemples suivants s’exécutent depuis la racine du projet. Le profil opérationnel utilise un répertoire de données distinct. Au premier démarrage, choisissez le numéro et le mot de passe de l’administrateur initial.

```bash
export HELIOS_DEMO=false
read -rp "Téléphone de l’administrateur (+...) : " ADMIN_PHONE
read -rsp "Mot de passe initial (10 caractères minimum) : " ADMIN_PASSWORD
echo
export ADMIN_PHONE ADMIN_PASSWORD
./run.sh
```

L’administrateur peut créer les premiers comptes dans l’annuaire. Pour l’auto-inscription client par téléphone, configurez une passerelle SMS dans l’environnement avant le lancement.

| Variable | Utilisation |
| --- | --- |
| `SMS_WEBHOOK_URL` | Adresse HTTPS de votre relais SMS recevant un POST JSON avec les champs `to` (téléphone international) et `message` |
| `WEBHOOK_TOKEN` | Jeton transmis au relais dans l’en-tête `Authorization: Bearer …` |
| `DELIVERY_SECRET` | Secret partagé par identité et projets, d’au moins 20 caractères, pour relayer les notifications de dossier par SMS |
| `COOKIE_SECURE` | Utiliser `true` quand le point d’entrée est servi en HTTPS |
| `HELIOS_DATA` | Répertoire de stockage. Le lanceur prend par défaut `data/demo` ou `data/operational` |
| `PROJECTS_PORT`, `IDENTITY_PORT`, `INVENTORY_PORT` | Ports locaux. Le lanceur en déduit les URL interservices |

Un retour HTTP 2xx signifie que le relais a accepté le message. Le service d’identité transmet l’OTP pendant l’inscription. Pour les événements projet, la notification est enregistrée dans la même transaction que l’action. Le relais tente ensuite sa remise toutes les 30 secondes. Le destinataire SMS peut rendre l’envoi idempotent à partir de l’en-tête `Idempotency-Key`. L’interface conserve ses notifications si la passerelle est momentanément indisponible.

**Règlements** — le client déclare un virement bancaire effectué en dehors de l’application. L’administrateur rapproche sa référence du relevé avant confirmation. Le logiciel assure le suivi comptable du dossier. Aucun compte bancaire ni prestataire de paiement par carte n’est configuré dans la distribution.

**Hébergement** — le lanceur écoute par défaut sur la boucle locale. Pour un accès réseau, exposez le point d’entrée projets derrière un reverse proxy HTTPS et gardez identité et stock sur un réseau privé. Pour une sauvegarde cohérente, arrêtez les services et copiez ensemble les trois fichiers H2 du profil.

## Modifier et vérifier les sources

Pour recompiler, installez un JDK 17 ou supérieur, Maven 3.8+ et Node.js 22.12+ avec npm. Depuis la racine du projet

```bash
./build.sh
./run.sh
```

Le script installe les versions du verrou npm, construit le frontend, compile les modules Maven et actualise les exécutables dans `lib/`. Pour le développement React avec rechargement à chaud, gardez les services lancés et exécutez `npm run dev` dans `frontend/` après `npm ci`. Vite redirige les appels `/api` vers le service projets.

Les tests nécessitent Python 3 et les trois JAR compilés. Ils lancent leurs propres services sur des ports libres et créent des bases temporaires.

```bash
python3 tests/parcours.py
python3 tests/passerelle_sms.py
```

La recette vérifie notamment les droits d’accès, le devis refusé, l’acompte arrondi, le rejet d’un virement, la correction des travaux, la reprise de maintenance, le conflit de créneaux, la double délivrance d’une commande et la persistance après redémarrage. Le test SMS utilise un récepteur local pour vérifier les messages OTP et les notifications métier.

La photographie du parc solaire a été créée pour Hélios. Les licences des ressources visuelles et bibliothèques frontend distribuées figurent dans `notices/`. Les JAR embarquent les notices de leurs dépendances.

