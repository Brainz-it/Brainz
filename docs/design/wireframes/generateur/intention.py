from shell import *
src=radios("Source","src",[("Ticket Jira",True,""),("Vulnérabilité (CVE)",False,""),("Texte libre",False,"")])
form=f'''{h2("Votre intention")}{src}<div style="display: flex; flex-wrap: wrap; gap: 16px">{field("ticket","Ticket","FACT-482","text","Lien conservé dans le journal.")}{field("titre","Titre","Télécharger les factures en PDF")}</div>
{textarea("besoin","Besoin et objectif","Ce qui doit changer pour l\'utilisateur, et pourquoi. L\'agent rédigera la spec à partir de ce texte.",4,True)}
{textarea("contraintes","Contraintes","Ce qui ne doit pas changer (ex. : montants des factures anciennes au centime près).",3)}
{textarea("ca","Critères d\'acceptation pressentis (facultatif)","Une ligne par critère. L\'agent les complétera dans la spec.",3)}'''
help_=f'{h2("Comment c\'est utilisé")}<ol style="margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.7"><li>Vous signez l\'intention (porte G1).</li><li>L\'agent rédige la spec à partir de l\'intention et du contexte signé.</li><li>Architecte et tech lead signent la spec (G2).</li></ol>{p("Séparation des tâches : en signant l\'intention, vous ne pourrez pas signer la revue de ce run.")}'
CTXV="version 1 · "+H["context"][1]
ctx=f'{h2("Contexte signé")}<div>{kv([("Dépôt","organisation/facturation-api"),("Contexte",CTXV),("Signé par","bob · architecte (G0)")])}</div><a href="Contexte.dc.html" style="font-size: 14px; font-weight: 600">Revoir le contexte</a>'
right=gate_panel("G1 · Intention","Product owner","Product owner","intention","version 1","intent",[("Product owner","alice (vous)","vous")],"L\'agent rédige la spec.","Spec.dc.html","Intention (réécriture)","aucune","Le texte est figé au moment de la signature ; une modification crée une nouvelle version et efface la signature.")+card(help_)+card(ctx)
body=two(card(stepper(1,1))+card(form), right)
print(page("Intention.dc.html","Intention","Execution","alice","Écrire l'intention","facturation-api · Brownfield · Phase Intention",body,btn("Enregistrer le brouillon",None,False),1180,LOGIC_GATE))
