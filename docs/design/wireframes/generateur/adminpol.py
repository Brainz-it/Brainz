from shell import *
cur=[("Mode","Brownfield"),("Version active","v4 · sha256 "+H["policy-v4"][1]),("Signataires distincts minimum","3 (plancher de la plateforme, non abaissable)"),("Budget de réparation","2 essais, puis escalade"),("Contrôles G4","tests, build, lint, Semgrep, gitleaks, couverture ≥ 80 %"),("Modèles autorisés","claude-sonnet (agents), claude-haiku (index)"),("Chemins interdits","infra/prod/**, .github/workflows/**")]
curc=f'{head("Politique active", chip("Gelée et hashée","ok"))}<div>{kv(cur)}</div>{p("Un run garde la politique en vigueur à son démarrage : un changement ne s\'applique qu\'aux nouveaux runs.",12)}'
diff=f'''<pre style="margin: 0; background: {BG}; border-radius: 8px; padding: 12px; font-size: 12px; line-height: 1.6; overflow-x: auto"><code>  gates:
    G4:
      checks: [tests, build, lint, semgrep, gitleaks]
<span style="background: #f8e4df">-     coverage_min: 80</span>
<span style="background: #eaf6dc">+     coverage_min: 85</span>
    G5:
<span style="background: #eaf6dc">+     require_role: securite   # proposé par iso27001-pack</span>
  models:
    allow: [claude-sonnet, claude-haiku]</code></pre>'''
prop=f'''{head("Proposition : version 5", chip("Attend la sécurité","wait"))}
<div>{kv([("Proposée par","erin (administratrice), aujourd\'hui 10:12"),("Motif","Alignement ISO 27001 : revue sécurité en G5, couverture relevée"),("Hash proposé","sha256 "+H["policy-v5"][1])])}</div>
<h3 style="margin: 0; font-size: 14px">Différences v4 → v5</h3>{diff}
{fourEyes("La version 5","erin","dan (sécurité)")}
<div style="display: flex; flex-wrap: wrap; gap: 8px">{btn("Approuver (sécurité)",disabled=True)}{btn("Retirer la proposition…",None,False,"openReject",danger=True)}</div>{p("Vous êtes l\'autrice de la proposition : vous ne pouvez pas l\'approuver.",12)}'''
newp=f'''{h2("Proposer une nouvelle version")}
{p("Vous modifiez un brouillon ; rien n\'est actif tant que la sécurité n\'a pas approuvé.")}
<div style="display: flex; flex-wrap: wrap; gap: 16px">{field("minsig","Signataires distincts minimum","3","number","Ne peut pas descendre sous 3 en brownfield.")}{field("rep","Budget de réparation","2","number","Au-delà, le run passe en escalade.")}</div>
{textarea("motif-pol","Motif (obligatoire)","",2,True)}
<div>{btn("Proposer la version…",None,True,"openSign")}</div>'''
hist=[("v4","Active depuis le 02/10 · proposée par erin, approuvée par dan"),("v3","02/09 → 02/10 · ajout de gitleaks en G4"),("v2","15/08 → 02/09 · budget de réparation de 3 à 2")]
d=dialog("dlgSign","Proposer la version 5",f'<div>{kv([("Approbation requise","dan (sécurité)"),("Délai d\'approbation","48 h, puis la proposition expire"),("Effet","nouveaux runs seulement")])}</div>{reauth()}',btn("Envoyer pour approbation",None,True,"close"))
d2=dialog("dlgReject","Retirer la proposition v5",f'{textarea("mw","Motif (obligatoire)","",2,True)}',btn("Retirer",None,False,"close",danger=True))
body=admin_tabs("AdminPolitiques")+two(card(curc)+card(prop)+card(newp), history(hist)+card(f'{h2("Règles non modifiables")}<ul style="margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.7"><li>Les agents ne changent jamais l\'état d\'un run.</li><li>Une personne, un rôle par porte.</li><li>Le signataire de l\'intention ne signe pas la revue.</li><li>Le journal est chaîné et scellé.</li></ul>'))+d+d2
print(page("AdminPolitiques.dc.html","Administration : politiques","AdminIA","erin","Politiques de gouvernance","Administration · Réservé aux administrateurs",body,"",1380,LOGIC_GATE))
