# Wireframes Brainz Forge

Maquettes cliquables publiées sur le canevas « Wireframes Brainz Forge » (lien dans le dossier de conception, section Wireframes).

| Écran | Fichier | Porte |
|---|---|---|
| Tableau de bord | Main.dc.html | – |
| Nouveau projet | Nouveau.dc.html | – |
| Contexte brownfield | Contexte.dc.html | G0 |
| Intention et spec | Spec.dc.html | G1, G2 |
| Plan | Plan.dc.html | G3 |
| Exécution et vérification | Execution.dc.html | G4 |
| Revue du diff | Revue.dc.html | G5 |
| Livraison et journal | Livraison.dc.html | G6 |
| Clé IA (BYOK) | AdminIA.dc.html | – |
| Plugins | AdminPlugins.dc.html | – |
| Politiques | AdminPolitiques.dc.html | – |
| Runners et on-premise | AdminRunners.dc.html | – |

Les fichiers `.dc.html` sont générés par les scripts de `generateur/` (Python 3, sans dépendance) :
`shell.py` porte la mise en page commune (menu, étapes, panneau de porte), un script par écran.
Exemple : `cd generateur && python3 revue.py` (écrit dans `../wf/project/`, à adapter).
Les données affichées (projets, personnes, chiffres) sont des exemples.
