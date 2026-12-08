from shell import *
rows=[('<a href="Revue.dc.html" style="font-weight: 600">facturation-api</a>',"Revue","G5 · Tech lead + Sécurité","1 / 2",chip("À vous","wait")),
('<a href="Spec.dc.html" style="font-weight: 600">portail-client</a>',"Spec","G2 · Architecte + Tech lead","1 / 2",chip("À vous · depuis 2 j","wait")),
('<a href="Execution.dc.html" style="font-weight: 600">moteur-tarifs</a>',"Vérification","G4 · automatique","–",chip("Réparation 1 / 2","neutral")),
('<a href="Escalade.dc.html" style="font-weight: 600">connecteur-sap</a>',"Escaladé","Décision du tech lead","–",chip("Escaladé","ko")),
('<span style="font-weight: 600">crm-sync</span>',"Rejeté","–","–",chip("Rejeté par bob","neutral")),
('<span style="font-weight: 600">export-compta</span>',"Abandonné","–","–",chip("Abandonné par carol","neutral")),
('<a href="Livraison.dc.html" style="font-weight: 600">app-rh</a>',"Livré","G6 · journal scellé","4 distincts",chip("Livré","ok"))]
runs=f'{h2("Runs")}{table("Runs de l\'organisation",["Projet","Phase","Prochaine porte","Signatures (porte)","État"],rows,700)}{p("Tous les projets sont en brownfield au MVP. Minimum 3 signataires distincts par run ; une personne ne signe qu\'un rôle par porte.")}'
todo=[("G5 · Revue","facturation-api","Signer en tant que tech lead","Revue.dc.html","aujourd\'hui"),("G2 · Spec","portail-client","Signer en tant que tech lead","Spec.dc.html","depuis 2 jours · relance envoyée")]
todos="".join(f'<li style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 0; border-top: 1px solid {LINE}"><div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; font-weight: 600; color: {BLUE}">{g} · {age}</span><span style="font-weight: 600">{pr}</span><span style="font-size: 13px; color: {MUTED}">{a}</span></div>{btn("Ouvrir",h,False)}</li>' for g,pr,a,h,age in todo)
todoc=f'{h2("À signer par vous")}<ul style="list-style: none; margin: 0; padding: 0">{todos}</ul>{p("Une signature en attente est relancée à 24 h, signalée au responsable à 48 h et expire à 7 jours (le run passe alors en escalade).")}'
guards=[("Politique figée",POLICY),("Modèles autorisés","claude-opus, claude-sonnet"),("Budget de réparation","2 réparations, puis escalade"),("Signataires distincts","3 minimum par run"),("Exécution",RUNNER),("Clé IA","Votre clé, dans votre passerelle")]
guardc=f'{h2("Garde-fous actifs")}<div>{kv(guards)}</div><a href="Audit.dc.html" style="font-size: 14px; font-weight: 600">Voir le journal d\'audit</a>'
cyc=f'{h2("Cycle gouverné")}{stepper(6,6)}{p("5 portes humaines (G0, G1, G2, G3, G5) et 2 automatiques (G4 vérification, G6 journal scellé). Sorties possibles : escalade, rejet, abandon.")}'
body=two(card(runs)+card(todoc), card(guardc)+card(cyc))
print(page("Main.dc.html","Tableau de bord","Main","carol","Tableau de bord","Brainz Forge · Vue d'ensemble",body,btn("Nouveau projet","Nouveau.dc.html"),980))
