# Wireframes Brainz Forge

Maquettes cliquables publiées sur le canevas « Wireframes Brainz Forge » (lien dans le dossier de conception, section Wireframes).
Version 2 : elle intègre toutes les corrections de la revue Fable des wireframes.

| # | Écran | Fichier | Porte | Personne connectée |
|---|---|---|---|---|
| 1 | Tableau de bord | Main.dc.html | – | carol (tech lead) |
| 2 | Nouveau projet | Nouveau.dc.html | – | carol |
| 3 | Contexte brownfield | Contexte.dc.html | G0 | bob (architecte) |
| 4 | Intention | Intention.dc.html | G1 | alice (product owner) |
| 5 | Spec | Spec.dc.html | G2 | carol |
| 6 | Plan | Plan.dc.html | G3 | carol |
| 7 | Exécution et vérification | Execution.dc.html | G4 | carol |
| 8 | Escalade | Escalade.dc.html | – | carol |
| 9 | Revue du diff | Revue.dc.html | G5 | carol |
| 10 | Livraison et journal scellé | Livraison.dc.html | G6 | carol |
| 11 | Vue auditeur | Audit.dc.html | – | fred (auditeur) |
| 12 | Clé IA (BYOK) | AdminIA.dc.html | – | erin (administratrice) |
| 13 | Plugins | AdminPlugins.dc.html | – | erin |
| 14 | Politiques | AdminPolitiques.dc.html | – | erin |
| 15 | Runners et déploiement | AdminRunners.dc.html | – | erin |
| 16 | Équipe et sécurité | Equipe.dc.html | – | erin |
| 17 | États vides, erreurs, chargement | Etats.dc.html | – | – |

## Corrections de la revue Fable

- **Sorties du parcours** : escalade après 2 réparations, rejet (terminal, motif, réauthentification), abandon d'un run.
- **Quatre yeux** : politique, permission de plugin, URL du fournisseur IA, mode de déploiement. L'admin propose, la sécurité approuve.
- **Signature** : récapitulatif, hash complet, case de relecture, réauthentification ; révision avec signatures qui tombent.
- **Identité cohérente** : six personnes, rôles venus de l'annuaire, une seule politique (v4) et un seul runner sur tous les écrans.
- **Revue** : le hash du diff revu est égal à celui vérifié en G4 ; suivi des fichiers vus ; refus du garde-fou affichés.
- **Journal** : horodatage, hash précédent, scellé Ed25519, horodatage RFC 3161, commande de vérification hors ligne, vue auditeur.

## Régénérer

Python 3, sans dépendance. `shell.py` porte la mise en page commune (menu, étapes, panneau de porte, dialogues), un script par écran, `canvas.py` écrit `canvas.json`.

```sh
cd generateur
for f in *.py; do [ "$f" = shell.py ] || [ "$f" = common_run.py ] || python3 "$f"; done
```

Les données affichées (projets, personnes, hash, montants) sont des exemples.
