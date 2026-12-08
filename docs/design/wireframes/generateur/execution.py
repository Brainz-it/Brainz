from common_run import *
ev=[("14:02:11","Read","src/billing/invoice.ts","ok","Autorisé"),("14:02:19","Edit","test/invoice/characterization.test.ts","ok","Autorisé : dans le plan"),("14:03:02","Bash","npm test -- invoice","ok","Autorisé : commande de test")]+[(t,tool,f'<code>{a}</code>',"ko","Refusé : "+r.lower()) for t,tool,a,r in DENIALS]+[("14:04:31","Edit","src/billing/pdf/render.ts","ok","Autorisé : dans le plan"),("14:06:12","Bash","npm test","ok","Autorisé : commande de test")]
rows=[(f'<span style="color: {MUTED}">{t}</span>',f'<b>{tool}</b>',a if a.startswith("<code>") else f'<code>{a}</code>',chip(d,"ok" if k=="ok" else "ko")) for t,tool,a,k,d in ev]
log=f'{head("Activité de l\'agent", chip("En direct","wait"))}{p("Chaque appel d\'outil passe par forge-guard avant de s\'exécuter. Un refus est journalisé ; l\'agent continue sans l\'action.")}<div aria-live="polite">{table("Appels d\'outils de l\'agent",["Heure","Outil","Cible","Décision"],rows,620)}</div>'
def li(name,state):
    k={"OK":"ok","En cours":"wait","Échec":"ko"}[state]
    return f'<li style="display: flex; justify-content: space-between; padding: 6px 0">{name} {chip(state,k)}</li>'
att=f'''{h2("Vérification (porte G4)")}
<div style="border: 1px solid {LINE}; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 8px"><div style="display: flex; justify-content: space-between; gap: 8px"><b>Essai 1 · diff {H["diff-1"][1]}</b>{chip("Échec","ko")}</div><span style="font-size: 13px; color: {MUTED}; line-height: 1.5">Build et tests : 2 tests échouent dans <code>test/api/invoices-pdf.test.ts</code>. Renvoyé à l\'agent : réparation 1.</span></div>
<div style="border: 2px solid {G}; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; justify-content: space-between; gap: 8px"><b>Essai 2 (réparation 1 / 2) · diff {H["diff-2"][1]}</b>{chip("En cours","wait")}</div>
<ul style="list-style: none; margin: 0; padding: 0; font-size: 13px">{li("Portée du diff","OK")}{li("Aucun secret (gitleaks)","OK")}{li("Tests intacts","OK")}{li("Caractérisation","OK")}{li("Analyse statique (Semgrep)","OK")}{li("Lint","OK")}{li("Build et tests","En cours")}</ul></div>
{p("Si cet essai échoue, une dernière réparation (2 / 2) est lancée. Si elle échoue aussi, le run passe en escalade et le tech lead décide.")}'''
prog=[(x,"ok","Fait") for x in ["Tests de caractérisation","Génération du PDF","Point d\'accès sécurisé","Bouton Télécharger","Journalisation"]]
pr="".join(f'<li style="display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; border-top: 1px solid {LINE}; font-size: 14px"><span>{a}</span>{chip(c,k)}</li>' for a,k,c in prog)
env=[("Sandbox","Conteneur jetable, gVisor"),("Runner",RUNNER),("Harnais","Claude Code, réglages gérés"),("Modèle","claude-opus (autorisé)"),("Coût du run","[MONTANT] sur [PLAFOND]")]
envc=f'{h2("Environnement")}<div>{kv(env)}</div>{p("La clé IA reste dans la passerelle, hors de la sandbox. Le diff est calculé par git dans la sandbox, jamais déclaré par l\'agent.",12)}'
body=two(card(stepper(5,5))+card(log)+card(f'{h2("Plan : 5 étapes sur 5 réalisées")}<ul style="list-style: none; margin: 0; padding: 0">{pr}</ul>'), card(att)+card(envc), rw=340)+abort_dialog()
print(page("Execution.dc.html","Vérification","Execution","carol","Vérification en cours","facturation-api · Brownfield · Phase Vérification",body,abort_btn()+btn("Revue après G4 verte",disabled=True),1260,LOGIC_GATE))
