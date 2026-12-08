from shell import *
modes=[("<b>Clé Brainz</b>","Brainz paie et refacture","Appels et agents",chip("Disponible","neutral")),
("<b>Votre clé Anthropic</b>","Clé API de votre compte","Appels et agents",chip("Active","ok")),
("<b>Votre cloud</b>","Amazon Bedrock ou Google Vertex","Appels et agents",chip("Disponible","neutral")),
("<b>Votre passerelle</b>","Proxy IA de votre entreprise","Appels et agents",chip("Disponible","neutral")),
("<b>Compatible OpenAI</b>","Modèle open-weight ou autre","Appels directs seulement",chip("Disponible","neutral"))]
modec=f'<h2 style="margin: 0; font-size: 18px">Modes de connexion</h2>{table(["Mode","Qui fournit","Usage","État"],modes)}<p style="margin: 0; font-size: 13px; color: {MUTED}; line-height: 1.5">Les agents (Claude Code) exigent un modèle Claude. Un modèle compatible OpenAI ne sert qu\'aux appels directs (rédaction de spec ou de plan, par exemple).</p>'
def inp(id_,label,val,typ="text",hint=""):
    h=f'<span style="font-size: 12px; color: {MUTED}">{hint}</span>' if hint else ""
    return f'<div style="display: flex; flex-direction: column; gap: 6px; flex: 1 1 240px"><label for="{id_}" style="font-size: 14px; font-weight: 600">{label}</label><input id="{id_}" type="{typ}" value="{val}" style="border: 1px solid #b9c3bd; border-radius: 8px; padding: 11px 12px; font-size: 14px; font-family: Inter, sans-serif; color: {INK}">{h}</div>'
conn=f'''<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap"><h2 style="margin: 0; font-size: 18px">Connexion active : votre clé Anthropic</h2>{chip("Testée il y a 2 min","ok")}</div>
<div style="display: flex; flex-wrap: wrap; gap: 16px">{inp("cname","Nom","Production")}{inp("ckey","Clé API","sk-ant-••••••••••••4f2a","password","Écriture seule : la clé n\'est jamais réaffichée.")}</div>
<div style="display: flex; flex-wrap: wrap; gap: 16px">{inp("cbase","URL de base (facultatif)","","url","Vide : API Anthropic. Sinon, l\'URL de votre passerelle.")}{inp("cbudget","Plafond mensuel","[MONTANT]","text","Au-delà, les runs passent en attente.")}</div>
<div style="display: flex; flex-wrap: wrap; gap: 8px">{btn("Tester la connexion",None,False)}{btn("Enregistrer")}</div>'''
models=[("claude-opus","Agents et spec",True),("claude-sonnet","Agents et appels directs",True),("claude-haiku","Résumés et classement",False)]
ml="".join(f'<label style="display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 14px"><input type="checkbox" {"checked" if c else ""} style="width: 18px; height: 18px; accent-color: {G}"><span style="display: flex; flex-direction: column"><span style="font-weight: 600">{m}</span><span style="font-size: 12px; color: {MUTED}">{d}</span></span></label>' for m,d,c in models)
modelc=f'<h2 style="margin: 0; font-size: 18px">Modèles autorisés</h2><p style="margin: 0; font-size: 13px; color: {MUTED}">Un appel à un modèle hors liste est refusé et journalisé.</p><div>{ml}</div>'
flow=[("1","Votre clé est chiffrée par une clé maître (KMS) et stockée chiffrée."),("2","Au lancement d\'un run, elle est déchiffrée dans la passerelle IA, à côté de la sandbox."),("3","L\'agent appelle la passerelle ; il ne voit jamais la clé."),("4","Chaque appel est compté et journalisé (modèle, jetons, run).")]
fl="".join(f'<li style="display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 13px; line-height: 1.5"><span style="flex: 0 0 26px; height: 26px; border-radius: 50%; background: {LIME}; color: {G}; font-weight: 700; display: flex; align-items: center; justify-content: center">{n}</span><span>{t}</span></li>' for n,t in flow)
flowc=f'<h2 style="margin: 0; font-size: 18px">Trajet de la clé</h2><ol style="list-style: none; margin: 0; padding: 0">{fl}</ol>'
body=f'{admin_tabs("AdminIA")}<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start"><div style="flex: 3 1 640px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{card(conn)}{card(modec)}</div><div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{card(modelc)}{card(flowc)}</div></div>'
print(build("../wf/project/AdminIA.dc.html","Administration : clé IA","AdminIA","Clé IA de l'organisation","Administration · Réservé aux administrateurs",body,"",960))
