from shell import *
def st(title, kind, msg, action, where):
    col={"info":(BG,INK),"wait":("#fdf3dc","#7a5200"),"bad":("#f8e4df",CORAL)}[kind]
    role="status" if kind!="bad" else "alert"
    return card(f'<span style="font-size: 12px; color: {MUTED}; text-transform: uppercase; letter-spacing: 0.04em">{where}</span>{h2(title)}<div role="{role}" style="background: {col[0]}; color: {col[1]}; border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.5">{msg}</div><div>{action}</div>')
items=[
 st("Indexation en cours","wait","Analyse de facturation-api : 1 204 fichiers sur 3 410. Le contexte sera soumis à G0 à la fin (environ 6 min).",btn("Voir la progression",None,False),"Contexte"),
 st("Application GitHub absente","bad","L\'application Brainz Forge n\'est pas installée sur ce dépôt : Forge ne peut ni lire le code ni exiger son statut au merge.",btn("Installer l\'application"),"Nouveau projet"),
 st("Runner hors ligne","bad","Aucun runner hybride n\'a répondu depuis 3 min. Les runs attendent ; aucune étape n\'est perdue.",btn("Voir les runners",None,False),"Exécution"),
 st("Test de la clé échoué","bad","La passerelle a répondu 401 : la clé est invalide ou révoquée. Les runs ne démarrent pas tant que le test échoue.",btn("Réessayer",None,False),"Administration · Clé IA"),
 st("Plafond de dépense atteint","wait","Plafond mensuel atteint. Les nouveaux runs sont en attente ; l\'administratrice peut relever le plafond (approbation sécurité).",btn("Demander une hausse",None,False),"Tableau de bord"),
 st("Aucun run","info","Aucun run pour l\'instant. Commencez par importer un dépôt : Forge en analyse le contexte avant toute intention.",btn("Nouveau projet"),"Tableau de bord"),
 st("Chargement","info",'<span aria-busy="true">Chargement du journal…</span> Les lignes déjà reçues restent affichées.',"","Journal d\'audit"),
 st("Accès refusé","bad","Votre rôle (Auditeur) est en lecture seule : vous ne pouvez pas signer. Les rôles viennent de votre annuaire.","","Porte G2"),
]
grid=f'<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px">{"".join(items)}</div>'
body=p("Planche de référence : chaque écran doit traiter ces états vides, d\'erreur et de chargement. Un message dit ce qui se passe, ce qui est préservé et quoi faire.",14)+grid
print(page("Etats.dc.html","États vides et erreurs","Main","carol","États vides, erreurs et chargement","Référence",body,"",1100))
