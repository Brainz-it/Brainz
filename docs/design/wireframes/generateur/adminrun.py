from shell import *
rn=[("<b>runner-paris-01</b>","Hybride","0.4.2",chip("En ligne","ok"),"il y a 8 s",btn("Révoquer…",None,False,"openReject",danger=True)),("<b>runner-paris-02</b>","Hybride","0.4.2",chip("En ligne","ok"),"il y a 12 s",btn("Révoquer…",None,False,"openReject",danger=True)),("<b>runner-lyon-01</b>","Hybride","0.4.1",chip("Hors ligne","ko"),"il y a 3 h",btn("Révoquer…",None,False,"openReject",danger=True))]
mode=f'''{head("Mode de déploiement", chip("Hybride","ok"))}
{p("Plan de contrôle Brainz (DigitalOcean, UE) ; le code, les sandboxes et la clé IA restent chez vous. Seuls l\'état des runs, les signatures et le journal remontent.")}
<div>{kv([("Plan de contrôle","forge.brainz.[DOMAINE] · DigitalOcean FRA1"),("Exécution","vos runners (Helm ou Docker Compose)"),("Air-gapped","V1")])}</div>
<div>{btn("Changer de mode…",None,False,"openOther")}</div>'''
runc=f'{head("Runners", btn("Générer un jeton d\'inscription…",None,True,"openSign"))}{table("Runners",["Runner","Mode","Version","État","Dernier signal",""],rn,680)}'
tok=[("<code>rt_…4f2a</code>","runner-paris-01","erin · 12/11",chip("Utilisé","neutral"),""),("<code>rt_…9b1c</code>","(non utilisé)","erin · aujourd\'hui 09:40",chip("Expire dans 22 h","wait"),btn("Révoquer",None,False,danger=True))]
tokc=f'{h2("Jetons d\'inscription")}{table("Jetons d\'inscription",["Jeton","Runner","Émis par","État",""],tok,600)}{p("Un jeton sert une seule fois et expire après 24 h.",12)}'
inst=f'''{head("Installer un runner", btn("Copier",None,False))}
<pre style="margin: 0; background: {INK}; color: #e8efe9; border-radius: 8px; padding: 14px; font-size: 12px; line-height: 1.6; overflow-x: auto"><code>helm repo add brainz https://charts.brainz.[DOMAINE]
helm install forge-runner brainz/forge-runner \\
  --set token=rt_…9b1c \\
  --set gateway.url=https://gateway.forge.[DOMAINE]</code></pre>{p("Variante Docker Compose dans la documentation d\'exploitation.",12)}'''
d1=dialog("dlgSign","Générer un jeton d\'inscription",f'{p("Le jeton n\'est affiché qu\'une fois. Il est inscrit au journal (sans sa valeur).",13)}{field("tn","Nom du runner","runner-paris-03")}{reauth()}',btn("Générer",None,True,"close"))
d2=dialog("dlgOther","Changer de mode de déploiement",f'<div role="alert" style="background: #f8e4df; color: {CORAL}; border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.5">Le passage en SaaS envoie le code et les prompts sur l\'infrastructure Brainz.</div>{radios("Nouveau mode","mode",[("SaaS",False,""),("Hybride",True,""),("Air-gapped (V1)",False,"disabled")])}{textarea("mm","Motif (obligatoire)","",2,True)}{fourEyes("Ce changement","erin","la sécurité (dan)")}{reauth()}',btn("Proposer le changement",None,True,"close"))
d3=dialog("dlgReject","Révoquer un runner",f'{p("Les runs en cours sur ce runner passent en escalade. Son certificat est révoqué immédiatement.",13)}{textarea("mrr","Motif (obligatoire)","",2,True)}{reauth()}',btn("Révoquer",None,False,"close",danger=True))
body=admin_tabs("AdminRunners")+two(card(runc)+card(tokc)+card(inst), card(mode))+d1+d2+d3
print(page("AdminRunners.dc.html","Administration : runners","AdminIA","erin","Runners et déploiement","Administration · Réservé aux administrateurs",body,"",1240,LOGIC_GATE))
