# Mise en page commune des maquettes Brainz Forge (générateur des fichiers .dc.html).
import hashlib
G="#00463c"; LIME="#e6f5c8"; INK="#14201d"; MUTED="#55635f"; LINE="#dfe4de"; BG="#f5f6f2"
CORAL="#b4432f"; BLUE="#245f9e"
OUT="../"

def hx(seed):
    """Hash d'exemple stable : (complet, court)."""
    f=hashlib.sha256(seed.encode()).hexdigest(); return f, f[:4]+"…"+f[-4:]

# Jeu de données unique, partagé par tous les écrans
H={k:hx(k) for k in ["context","intent","spec-v1","spec-v2","plan","diff-1","diff-2","policy-v4","policy-v5","pkg-iso"]}
POLICY=f"brownfield v4 · {H['policy-v4'][1]}"
RUNNER="runner-paris-01 (hybride, chez vous)"
USERS={"alice":"Product owner","bob":"Architecte","carol":"Tech lead","dan":"Sécurité","erin":"Administratrice","fred":"Auditeur (lecture seule)"}

NAV=[("Main","Tableau de bord"),("Nouveau","Nouveau projet"),("Execution","Runs"),("Revue","Revues en attente"),("Audit","Journal d'audit"),("AdminIA","Administration")]
PHASES=["Contexte","Intention","Spec","Plan","Exécution","Vérification","Revue","Livré"]
SR="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap"
CHECK='<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 6.5l2.5 2.5L10 3.5"/></svg>'

def stepper(active, done_upto, alert=False):
    out=['<ol aria-label="Phases du run" style="list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px">']
    for i,p in enumerate(PHASES):
        cur=""
        if i<done_upto: st=f"background: {LIME}; color: {G}; border: 1px solid {LIME}"; inner=f'{CHECK}{p}<span style="{SR}"> (terminée)</span>'
        elif i==active:
            c=CORAL if alert else G
            st=f"background: {c}; color: #ffffff; border: 1px solid {c}"; inner=p+(f'<span style="{SR}"> (bloquée)</span>' if alert else ""); cur=' aria-current="step"'
        else: st=f"background: #ffffff; color: {MUTED}; border: 1px solid {LINE}"; inner=p
        out.append(f'<li{cur} style="{st}; border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 6px">{inner}</li>')
    out.append('</ol>')
    return "".join(out)

def chip(label, kind="ok"):
    m={"ok":(LIME,G),"wait":("#e3edf8",BLUE),"ko":("#f8e4df",CORAL),"neutral":("#eef0ec",MUTED)}[kind]
    return f'<span style="background: {m[0]}; color: {m[1]}; border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; white-space: nowrap">{label}</span>'

BTN="border-radius: 8px; padding: 11px 18px; font-size: 14px; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; min-height: 22px; font-family: Inter, sans-serif; cursor: pointer"
def btn(label, href=None, primary=True, onclick=None, danger=False, disabled=False):
    if danger: st=f"background: #ffffff; color: {CORAL}; border: 1px solid {CORAL}"
    elif primary: st=f"background: {G}; color: #ffffff; border: 1px solid {G}"
    else: st=f"background: #ffffff; color: {G}; border: 1px solid {G}"
    if disabled: return f'<button type="button" disabled style="background: #eef0ec; color: {MUTED}; border: 1px solid {LINE}; {BTN}; cursor: not-allowed">{label}</button>'
    if href: return f'<a href="{href}" style="{st}; {BTN}">{label}</a>'
    oc=f' onClick="{{{{ {onclick} }}}}"' if onclick else ""
    return f'<button type="button"{oc} style="{st}; {BTN}">{label}</button>'

def card(inner, pad=20, extra="", label=None):
    return f'<section style="background: #ffffff; border: 1px solid {LINE}; border-radius: 12px; padding: {pad}px; display: flex; flex-direction: column; gap: 14px; box-sizing: border-box{extra}">{inner}</section>'

def h2(t): return f'<h2 style="margin: 0; font-size: 18px">{t}</h2>'
def head(t, right): return f'<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap">{h2(t)}{right}</div>'
def p(t, size=13): return f'<p style="margin: 0; font-size: {size}px; color: {MUTED}; line-height: 1.5">{t}</p>'

def kv(rows):
    return "".join(f'<div style="display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-top: 1px solid {LINE}; font-size: 13px"><span style="color: {MUTED}">{k}</span><span style="font-weight: 600; text-align: right; overflow-wrap: anywhere">{v}</span></div>' for k,v in rows)

def table(caption, head_, rows, minw=620):
    th="".join(f'<th scope="col" style="padding: 6px 8px; font-weight: 600">{x}</th>' for x in head_)
    tr="".join('<tr style="border-top: 1px solid '+LINE+'">'+"".join(f'<td style="padding: 10px 8px; vertical-align: top">{c}</td>' for c in r)+'</tr>' for r in rows)
    return f'<div style="overflow-x: auto"><table style="width: 100%; min-width: {minw}px; border-collapse: collapse; font-size: 13px"><caption style="{SR}">{caption}</caption><thead><tr style="text-align: left; font-size: 12px; color: {MUTED}">{th}</tr></thead><tbody>{tr}</tbody></table></div>'

def field(id_, label, val="", typ="text", hint="", ph=""):
    hh=f'<span id="{id_}-h" style="font-size: 12px; color: {MUTED}">{hint}</span>' if hint else ""
    d=f' aria-describedby="{id_}-h"' if hint else ""
    v=f' value="{val}"' if val else ""
    phs=f' placeholder="{ph}"' if ph else ""
    return f'<div style="display: flex; flex-direction: column; gap: 6px; flex: 1 1 220px; min-width: 0"><label for="{id_}" style="font-size: 14px; font-weight: 600">{label}</label><input id="{id_}" type="{typ}"{v}{phs}{d} style="border: 1px solid #8f9c96; border-radius: 8px; padding: 11px 12px; font-size: 14px; font-family: Inter, sans-serif; color: {INK}">{hh}</div>'

def textarea(id_, label, hint="", rows=3, required=False):
    r=' required aria-required="true"' if required else ""
    hh=f'<span style="font-size: 12px; color: {MUTED}">{hint}</span>' if hint else ""
    return f'<div style="display: flex; flex-direction: column; gap: 6px"><label for="{id_}" style="font-size: 14px; font-weight: 600">{label}</label><textarea id="{id_}" rows="{rows}"{r} style="border: 1px solid #8f9c96; border-radius: 8px; padding: 10px; font-size: 14px; font-family: Inter, sans-serif; resize: vertical"></textarea>{hh}</div>'

def radios(legend, name, opts):
    items=""
    for lab,sel,extra in opts:
        st=f"border: 2px solid {G}" if sel else f"border: 1px solid {LINE}"
        dis=" disabled" if extra=="disabled" else ""
        items+=f'<label style="{st}; border-radius: 8px; padding: 10px 14px; font-size: 14px; display: flex; gap: 8px; align-items: center{"; color: "+MUTED if dis else ""}"><input type="radio" name="{name}"{" checked" if sel else ""}{dis} style="accent-color: {G}">{lab}</label>'
    return f'<fieldset style="border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px"><legend style="font-size: 14px; font-weight: 600; padding: 0; margin-bottom: 8px">{legend}</legend><div style="display: flex; flex-wrap: wrap; gap: 8px">{items}</div></fieldset>'

def dialog(flag, title, inner, actions):
    """Boîte de dialogue affichée quand l'état `flag` est vrai."""
    did="dlg-"+flag
    return f'<sc-if value="{{{{ {flag} }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="position: fixed; inset: 0; background: rgba(10,25,20,0.5); display: flex; align-items: center; justify-content: center; padding: 24px; z-index: 10"><div role="dialog" aria-modal="true" aria-labelledby="{did}" style="background: #ffffff; border-radius: 14px; padding: 24px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 16px; font-family: Inter, sans-serif; color: {INK}"><h2 id="{did}" style="margin: 0; font-size: 20px">{title}</h2>{inner}<div style="display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px">{btn("Annuler",None,False,"close")}{actions}</div></div></div></sc-if>'

def reauth():
    return field("reauth","Confirmez votre identité","","password","Mot de passe de session aujourd\'hui ; clé de sécurité (WebAuthn) en V1.")

def gate_panel(gate, role, me, artefact, version, hkey, signers, consequence, next_href, revise_to, drops, note):
    """Panneau d'une porte humaine. me = rôle que l'utilisateur connecté peut signer ici, ou None."""
    full, short = H[hkey]
    rows=[]
    for r,who,state in signers:
        k={"signé":"ok","attente":"wait","vous":"wait"}[state]
        lab={"signé":"Signé","attente":"En attente","vous":"À vous"}[state]
        rows.append(f'<li style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 14px"><span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600">{r}</span><span style="font-size: 12px; color: {MUTED}">{who}</span></span>{chip(lab,k)}</li>')
    if me:
        acts=f'<sc-if value="{{{{ notSigned }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="display: flex; flex-wrap: wrap; gap: 8px">{btn("Signer…",None,True,"openSign")}{btn("Demander une révision…",None,False,"openRevise")}{btn("Rejeter…",None,False,"openReject",danger=True)}</div></sc-if><sc-if value="{{{{ signed }}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="background: {LIME}; color: {G}; border-radius: 8px; padding: 12px; font-size: 13px; font-weight: 600">Signature enregistrée et horodatée pour le hash {short}. {consequence}</div></sc-if>'
    else:
        acts=f'<div role="status" style="background: {BG}; border-radius: 8px; padding: 12px; font-size: 13px; color: {MUTED}; line-height: 1.5">Lecture seule : vous n\'avez pas de rôle à signer sur cette porte.</div>'
    panel=card(f'''{head("Porte "+gate, chip("Humaine","neutral"))}
<div style="background: {BG}; border-radius: 8px; padding: 12px; font-size: 13px; display: flex; flex-direction: column; gap: 4px"><span style="color: {MUTED}">Artefact soumis à signature</span><span style="font-weight: 600">{artefact} · {version}</span><code style="font-size: 12px; color: {MUTED}">sha256 {short}</code></div>
<ul style="list-style: none; margin: 0; padding: 0">{"".join(rows)}</ul>
{p(note,12)}{acts}''')
    nxt = btn("Confirmer la signature", next_href) if next_href else btn("Confirmer la signature",None,True,"confirmSign")
    sign=dialog("dlgSign", f"Signer {gate} en tant que {me or role}", f'''<div>{kv([("Artefact",artefact),("Version",version),("Rôle exercé",me or role),("Conséquence",consequence)])}</div>
<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 13px; color: {MUTED}">Hash complet signé</span><code style="font-size: 12px; background: {BG}; padding: 10px; border-radius: 8px; overflow-wrap: anywhere">sha256:{full}</code></div>
<label style="display: flex; gap: 10px; align-items: flex-start; font-size: 14px"><input type="checkbox" style="width: 18px; height: 18px; margin-top: 2px; accent-color: {G}">J\'ai relu l\'artefact qui correspond exactement à ce hash.</label>{reauth()}''', nxt)
    rev=dialog("dlgRevise","Demander une révision", f'''<div>{kv([("Retour à",revise_to),("Signatures qui tombent",drops)])}</div>{textarea("motif-rev","Motif (obligatoire)","Inscrit au journal et envoyé à l\'auteur de l\'artefact.",3,True)}''', btn("Demander la révision",None,True,"close"))
    rej=dialog("dlgReject","Rejeter le run", f'''<div role="alert" style="background: #f8e4df; color: {CORAL}; border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.5">Action terminale et irréversible : le run passe à Rejeté, la sandbox est détruite et le journal est clos et scellé.</div>{textarea("motif-rej","Motif (obligatoire)","",3,True)}{reauth()}''', btn("Rejeter définitivement",None,False,"close",danger=True))
    return panel + sign + rev + rej

LOGIC_GATE="""class Component extends DCLogic {
renderVals() {
const s = this.state ?? {};
const open = (d) => () => this.setState({ dlg: d });
return {
dlgSign: s.dlg === 'sign', dlgRevise: s.dlg === 'revise', dlgReject: s.dlg === 'reject', dlgAbort: s.dlg === 'abort', dlgOther: s.dlg === 'other',
signed: s.signed === true, notSigned: s.signed !== true,
openSign: open('sign'), openRevise: open('revise'), openReject: open('reject'), openAbort: open('abort'), openOther: open('other'),
close: () => this.setState({ dlg: null }),
confirmSign: () => this.setState({ dlg: null, signed: true })
};
}
}"""
LOGIC_NONE="""class Component extends DCLogic {
renderVals() {
return {};
}
}"""

def page(path, title, current, user, h1, crumb, body, actions, h, logic=LOGIC_NONE):
    nav=[]
    for f,label in NAV:
        cur=' aria-current="page"' if f==current else ''
        st="background: rgba(230,245,200,0.16); color: #ffffff; font-weight: 600" if f==current else "color: #d6e6df"
        nav.append(f'<a href="{f}.dc.html"{cur} style="{st}; text-decoration: none; padding: 10px 12px; border-radius: 8px; font-size: 14px; display: block">{label}</a>')
    s=f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700&amp;family=Inter:wght@400;500;600&amp;display=swap">
<style>
body{{margin:0;background:{BG}}}
a{{color:{G}}}a:hover{{color:#002a24}}
h1,h2,h3{{font-family:'Inter Tight',Inter,system-ui,sans-serif}}
:focus-visible{{outline:3px solid {BLUE};outline-offset:2px}}
</style>
</helmet>
<div style="min-height: 100vh; display: flex; flex-wrap: wrap; font-family: Inter, system-ui, sans-serif; color: {INK}; background: {BG}">
<nav aria-label="Navigation principale" style="flex: 1 1 220px; max-width: 100%; background: {G}; padding: 24px 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px">
<div style="font-family: 'Inter Tight', Inter, sans-serif; font-weight: 700; font-size: 20px; color: #ffffff; padding: 0 12px 20px">Brainz <span style="color: {LIME}">Forge</span></div>
{"".join(nav)}
<div style="margin-top: 24px; padding: 12px; border-radius: 8px; background: rgba(255,255,255,0.08); color: #d6e6df; font-size: 12px; line-height: 1.6">Connecté : <b style="color: #ffffff">{user}</b><br>Rôle : {USERS[user]}<br>Organisation : [VOTRE ORGANISATION]</div>
</nav>
<main style="flex: 999 1 560px; min-width: 0; padding: 28px 40px 48px; box-sizing: border-box; display: flex; flex-direction: column; gap: 24px">
<header style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 13px; color: {MUTED}">{crumb}</p>
<h1 style="margin: 0; font-size: 30px; line-height: 1.15">{h1}</h1>
</div>
<div style="display: flex; flex-wrap: wrap; gap: 10px">{actions}</div>
</header>
{body}
</main>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":{h}}}}}'>
{logic}
</script>
</body>
</html>
'''
    open(OUT+path,"w").write(s); return len(s)

def two(left, right, lw=640, rw=320):
    return f'<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start"><div style="flex: 3 1 {lw}px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{left}</div><div style="flex: 1 1 {rw}px; min-width: 0; display: flex; flex-direction: column; gap: 24px">{right}</div></div>'

def history(items):
    li="".join(f'<li style="padding: 8px 0; border-top: 1px solid {LINE}"><b>{a}</b> {b}</li>' for a,b in items)
    return card(f'{head("Historique", btn("Comparer les versions",None,False))}<ol style="list-style: none; margin: 0; padding: 0; font-size: 13px; line-height: 1.5">{li}</ol>')

ADMIN=[("AdminIA","Clé IA"),("AdminPlugins","Plugins"),("AdminPolitiques","Politiques"),("AdminRunners","Runners et déploiement"),("Equipe","Équipe et sécurité")]
def admin_tabs(cur):
    out=[]
    for f,l in ADMIN:
        st=f"background: {G}; color: #ffffff; border: 1px solid {G}" if f==cur else f"background: #ffffff; color: {G}; border: 1px solid {LINE}"
        a=' aria-current="page"' if f==cur else ''
        out.append(f'<a href="{f}.dc.html"{a} style="{st}; border-radius: 8px; padding: 10px 16px; font-size: 14px; font-weight: 600; text-decoration: none">{l}</a>')
    return f'<nav aria-label="Administration" style="display: flex; flex-wrap: wrap; gap: 8px">{"".join(out)}</nav>'

def fourEyes(what, by, approver, state="attente"):
    return f'<div role="status" style="background: #e3edf8; color: {BLUE}; border-radius: 8px; padding: 12px; font-size: 13px; line-height: 1.5"><b>Quatre yeux.</b> {what} : proposé par {by}, à approuver par {approver}. La même personne ne peut pas faire les deux.</div>'
