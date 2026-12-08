from shell import *
pl=[("<b>claude-code</b><br><span style=\"color: "+MUTED+"\">Brainz</span>","dev-harness","1.2.0","api.anthropic.com via passerelle",chip("Actif","ok")),
("<b>github</b><br><span style=\"color: "+MUTED+"\">Brainz</span>","forge Git","2.0.1","api.github.com",chip("Actif","ok")),
("<b>gitlab</b><br><span style=\"color: "+MUTED+"\">Brainz</span>","forge Git","1.4.0","gitlab.[DOMAINE]",chip("Actif","ok")),
("<b>semgrep-gate</b><br><span style=\"color: "+MUTED+"\">Brainz</span>","gate","0.9.2","aucun",chip("Actif","ok")),
("<b>java-indexer</b><br><span style=\"color: "+MUTED+"\">Brainz</span>","indexer","0.6.0","aucun",chip("Actif","ok")),
("<b>iso27001-pack</b><br><span style=\"color: "+MUTED+"\">Partenaire</span>","policy-pack","0.3.0","aucun",chip("À approuver","wait")),
("<b>jira-export</b><br><span style=\"color: "+MUTED+"\">Partenaire</span>","evidence-exporter","1.0.0","[SOUS-DOMAINE].atlassian.net",chip("Désactivé","neutral"))]
listc=f'<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap"><h2 style="margin: 0; font-size: 18px">Plugins installés</h2>{btn("Ajouter un plugin",None,False)}</div>{table(["Plugin","Type","Version","Réseau déclaré","État"],pl,680)}'
kinds=[("dev-harness","Harnais de développement (Claude Code par défaut)"),("gate","Contrôle ajouté à la porte G4"),("indexer","Analyse d\'un langage pour le contexte"),("policy-pack","Règles de gouvernance prêtes à l\'emploi"),("golden-path","Modèle de projet greenfield"),("evidence-exporter","Export des preuves vers un outil tiers")]
kl="".join(f'<li style="padding: 8px 0; border-top: 1px solid {LINE}; font-size: 13px"><code style="font-weight: 600">{k}</code><br><span style="color: {MUTED}">{d}</span></li>' for k,d in kinds)
kindc=f'<h2 style="margin: 0; font-size: 18px">Types de plugins Forge</h2><ul style="list-style: none; margin: 0; padding: 0">{kl}</ul>'
perm=[("Réseau","aucun accès"),("Portées","runs:read, policies:read"),("Événements","run.created, gate.signed"),("Compatibilité","plugin_api 1.x, Forge ≥ 0.4"),("Signature du paquet","Vérifiée (éditeur partenaire)")]
detail=f'''<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap"><h2 style="margin: 0; font-size: 18px">iso27001-pack 0.3.0</h2>{chip("À approuver","wait")}</div>
<p style="margin: 0; font-size: 14px; line-height: 1.5">Ajoute les contrôles ISO 27001 aux politiques : revue sécurité obligatoire en G5, export du journal à chaque livraison.</p>
<h3 style="margin: 0; font-size: 14px">Accès demandés</h3><div>{kv(perm)}</div>
<p style="margin: 0; font-size: 12px; color: {MUTED}; line-height: 1.5">Un plugin n\'obtient que les accès déclarés dans son manifeste et approuvés ici. Toute nouvelle version qui en demande plus revient en approbation.</p>
<div style="display: flex; flex-wrap: wrap; gap: 8px">{btn("Approuver et activer")}<button type="button" style="background: #ffffff; color: {CORAL}; border: 1px solid {CORAL}; border-radius: 8px; padding: 11px 18px; font-size: 14px; font-weight: 600; font-family: Inter, sans-serif; cursor: pointer">Refuser</button></div>'''
ev=[("Plateforme","Vérifié","Le run s\'exécute dans Forge : tout est prouvé."),("Application GitHub","Contrôlé","Statut requis au merge : rien ne fusionne sans passer les portes."),("Plugin Claude Code","Déclaré","Le poste du développeur déclare les étapes (V1).")]
evl="".join(f'<li style="display: flex; flex-direction: column; gap: 4px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 13px"><span style="display: flex; justify-content: space-between; gap: 8px"><b>{a}</b>{chip(b, "ok" if b=="Vérifié" else ("wait" if b=="Contrôlé" else "neutral"))}</span><span style="color: {MUTED}">{c}</span></li>' for a,b,c in ev)
evc=f'<h2 style="margin: 0; font-size: 18px">Modes d\'extension et niveau de preuve</h2><ul style="list-style: none; margin: 0; padding: 0">{evl}</ul>'
body=f'{admin_tabs("AdminPlugins")}<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start"><div style="flex: 3 1 640px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{card(listc)}{card(detail)}</div><div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{card(kindc)}{card(evc)}</div></div>'
print(build("../wf/project/AdminPlugins.dc.html","Administration : plugins","AdminIA","Plugins","Administration · Réservé aux administrateurs",body,"",1060))
