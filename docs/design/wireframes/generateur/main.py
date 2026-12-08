from shell import *
rows=[("facturation-api","Brownfield","Spec","G2 · Architecte + Tech lead","1 / 2",chip("En attente de signature","wait"),"Spec.dc.html"),
("portail-client","Greenfield","Revue","G5 · Tech lead + Sécurité","0 / 2",chip("Revue à faire","wait"),"Revue.dc.html"),
("moteur-tarifs","Brownfield","Exécution","G4 · automatique","–",chip("Agent au travail","neutral"),"Execution.dc.html"),
("connecteur-sap","Brownfield","Réparation","G4 · automatique","–",chip("Réparation 2 / 2","ko"),"Execution.dc.html"),
("app-mobile-rh","Greenfield","Livré","G6 · journal scellé","2 / 2",chip("Livré","ok"),"Livraison.dc.html")]
tr=[]
for p,m,ph,g,s,st,href in rows:
    tr.append(f'<tr style="border-top: 1px solid {LINE}"><td style="padding: 12px 10px"><a href="{href}" style="font-weight: 600">{p}</a></td><td style="padding: 12px 10px">{m}</td><td style="padding: 12px 10px">{ph}</td><td style="padding: 12px 10px; color: {MUTED}">{g}</td><td style="padding: 12px 10px">{s}</td><td style="padding: 12px 10px">{st}</td></tr>')
table=f'''<h2 style="margin: 0; font-size: 18px">Runs en cours</h2>
<div style="overflow-x: auto"><table style="width: 100%; min-width: 760px; border-collapse: collapse; font-size: 14px">
<thead><tr style="text-align: left; color: {MUTED}; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em"><th style="padding: 8px 10px; font-weight: 600">Projet</th><th style="padding: 8px 10px; font-weight: 600">Mode</th><th style="padding: 8px 10px; font-weight: 600">Phase</th><th style="padding: 8px 10px; font-weight: 600">Prochaine porte</th><th style="padding: 8px 10px; font-weight: 600">Signatures</th><th style="padding: 8px 10px; font-weight: 600">État</th></tr></thead>
<tbody>{"".join(tr)}</tbody></table></div>'''
todo=[("G2 · Spec","facturation-api","Signer en tant qu'architecte","Spec.dc.html"),("G5 · Revue","portail-client","Relire le diff et signer en tant que tech lead","Revue.dc.html")]
todos="".join(f'<li style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 0; border-top: 1px solid {LINE}"><div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; font-weight: 600; color: {BLUE}">{g}</span><span style="font-weight: 600">{p}</span><span style="font-size: 13px; color: {MUTED}">{a}</span></div>{btn("Ouvrir",h,False)}</li>' for g,p,a,h in todo)
guards=[("Politique figée","sha256 3f9a…c21e"),("Modèles autorisés","claude-opus, claude-sonnet"),("Budget de réparation","2 essais en brownfield, 3 en greenfield"),("Signataires distincts","3 en brownfield, 2 en greenfield"),("Clé IA","Votre clé, via la passerelle")]
gl="".join(f'<div style="display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 13px"><span style="color: {MUTED}">{k}</span><span style="font-weight: 600; text-align: right">{v}</span></div>' for k,v in guards)
body=f'''<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start">
<div style="flex: 3 1 640px; min-width: 0; display: flex; flex-direction: column; gap: 24px">
{card(table)}
{card(f'<h2 style="margin: 0; font-size: 18px">Ce qui vous attend</h2><p style="margin: 0; font-size: 14px; color: {MUTED}">Aucune phase n\'avance sans les signatures requises. Vous ne signez qu\'un rôle par porte.</p><ul style="list-style: none; margin: 0; padding: 0">{todos}</ul>')}
</div>
<div style="flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 24px">
{card(f'<h2 style="margin: 0; font-size: 18px">Garde-fous actifs</h2><div>{gl}</div><a href="Livraison.dc.html" style="font-size: 14px; font-weight: 600">Voir le journal d\'audit</a>')}
{card(f'<h2 style="margin: 0; font-size: 18px">Cycle gouverné</h2>{stepper(4,4)}<p style="margin: 0; font-size: 13px; color: {MUTED}; line-height: 1.5">5 portes humaines (G0, G1, G2, G3, G5) et 2 automatiques (G4 vérification, G6 journal scellé). Le contexte n\'existe qu\'en brownfield.</p>')}
</div>
</div>'''
n=build("../wf/project/Main.dc.html","Tableau de bord","Main","Tableau de bord","Brainz Forge · Vue d'ensemble",body,btn("Nouveau projet","Nouveau.dc.html"),980)
print(n)
