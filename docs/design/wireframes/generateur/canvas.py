import json,math
m={"AdminIA.dc.html":1153,"AdminPlugins.dc.html":1311,"AdminPolitiques.dc.html":1553,"AdminRunners.dc.html":1046,"Audit.dc.html":916,"Contexte.dc.html":865,"Equipe.dc.html":839,"Escalade.dc.html":1109,"Etats.dc.html":939,"Execution.dc.html":1095,"Intention.dc.html":1102,"Livraison.dc.html":1447,"Main.dc.html":903,"Nouveau.dc.html":1008,"Plan.dc.html":1317,"Revue.dc.html":1445,"Spec.dc.html":982}
rows=[("Cadrage : du projet au plan signé (G0 à G3)",[("Main","1 · Tableau de bord"),("Nouveau","2 · Nouveau projet"),("Contexte","3 · Contexte brownfield (G0)"),("Intention","4 · Intention (G1)"),("Spec","5 · Spec (G2)"),("Plan","6 · Plan (G3)")]),
("Réalisation : exécution, escalade, revue, preuve",[("Execution","7 · Exécution et vérification (G4)"),("Escalade","8 · Escalade après 2 réparations"),("Revue","9 · Revue du diff (G5)"),("Livraison","10 · Livraison et journal scellé (G6)"),("Audit","11 · Vue auditeur")]),
("Administration : quatre yeux sur chaque changement sensible",[("AdminIA","12 · Clé IA"),("AdminPlugins","13 · Plugins"),("AdminPolitiques","14 · Politiques"),("AdminRunners","15 · Runners et déploiement"),("Equipe","16 · Équipe et sécurité")]),
("Référence",[("Etats","17 · États vides, erreurs et chargement")])]
boards={};notes={};order=[];y=0
for i,(t,items) in enumerate(rows):
    notes[f"row{i+1}"]={"x":0,"y":y-240,"text":t,"kind":"title1","maxW":8000}
    hmax=0
    for j,(f,ti) in enumerate(items):
        fn=f+".dc.html";h=math.ceil((m[fn]+40)/20)*20;hmax=max(hmax,h)
        boards[fn]={"x":j*1520,"y":y,"w":1440,"h":h,"title":ti,"expand":"fill","is_interactive":True}
        order.append(fn)
    y+=hmax+120+240
c={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-08T14:10:00Z"},"title":"Wireframes Brainz Forge","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,"notes":notes,"designSystems":[]}
json.dump(c,open("../canvas.json","w"),ensure_ascii=False,indent=1);print(len(boards))
