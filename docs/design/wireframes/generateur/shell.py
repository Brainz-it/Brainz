# Generates the shared parts of each Brainz Forge wireframe artboard.
G="#00463c"; LIME="#e6f5c8"; INK="#14201d"; MUTED="#55635f"; LINE="#dfe4de"; BG="#f5f6f2"
CORAL="#b4432f"; BLUE="#245f9e"

NAV=[("Main","Tableau de bord"),("Nouveau","Nouveau projet"),("Execution","Runs"),("Revue","Revues en attente"),("Livraison","Journal d'audit"),("AdminIA","Administration")]

PHASES=["Contexte","Intention","Spec","Plan","Exécution","Vérification","Revue","Livré"]

def stepper(active, done_upto, brownfield=True):
    out=['<ol aria-label="Phases du run" style="list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px">']
    for i,p in enumerate(PHASES):
        if p=="Contexte" and not brownfield: continue
        if i<done_upto: st=f"background: {LIME}; color: {G}; border: 1px solid {LIME}"; mark="✓ "
        elif i==active: st=f"background: {G}; color: #ffffff; border: 1px solid {G}"; mark=""
        else: st=f"background: #ffffff; color: {MUTED}; border: 1px solid {LINE}"; mark=""
        mark = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 6.5l2.5 2.5L10 3.5"/></svg>' if i<done_upto else ""
        out.append(f'<li style="{st}; border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 6px">{mark}{p}</li>')
    out.append('</ol>')
    return "\n".join(out)

def page(title, current, body, h1, crumb):
    nav=[]
    for f,label in NAV:
        cur = ' aria-current="page"' if f==current else ''
        st = f"background: rgba(230,245,200,0.16); color: #ffffff; font-weight: 600" if f==current else "color: #d6e6df"
        nav.append(f'<a href="{f}.dc.html"{cur} style="{st}; text-decoration: none; padding: 10px 12px; border-radius: 8px; font-size: 14px; min-height: 24px; display: block">{label}</a>')
    navs="\n".join(nav)
    return f'''<!doctype html>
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
</style>
</helmet>
<div style="min-height: 100vh; display: flex; flex-wrap: wrap; font-family: Inter, system-ui, sans-serif; color: {INK}; background: {BG}">
<nav aria-label="Navigation principale" style="flex: 1 1 220px; max-width: 100%; background: {G}; padding: 24px 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px">
<div style="font-family: 'Inter Tight', Inter, sans-serif; font-weight: 700; font-size: 20px; color: #ffffff; padding: 0 12px 20px">Brainz <span style="color: {LIME}">Forge</span></div>
{navs}
<div style="margin-top: 24px; padding: 12px; border-radius: 8px; background: rgba(255,255,255,0.08); color: #d6e6df; font-size: 12px; line-height: 1.5">Organisation : [VOTRE ORGANISATION]<br>Rôles : Product owner, Tech lead</div>
</nav>
<main style="flex: 999 1 560px; min-width: 0; padding: 28px 40px 48px; box-sizing: border-box; display: flex; flex-direction: column; gap: 24px">
<header style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 13px; color: {MUTED}">{crumb}</p>
<h1 style="margin: 0; font-size: 30px; line-height: 1.15">{h1}</h1>
</div>
HEADER_ACTIONS
</header>
{body}
</main>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":PREVIEW_H}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''

def card(inner, pad=20, extra=""):
    return f'<section style="background: #ffffff; border: 1px solid {LINE}; border-radius: 12px; padding: {pad}px; display: flex; flex-direction: column; gap: 14px; box-sizing: border-box{extra}">{inner}</section>'

def btn(label, href=None, primary=True):
    st = f"background: {G}; color: #ffffff; border: 1px solid {G}" if primary else f"background: #ffffff; color: {G}; border: 1px solid {G}"
    base=f"{st}; border-radius: 8px; padding: 11px 18px; font-size: 14px; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; min-height: 22px; font-family: Inter, sans-serif; cursor: pointer"
    if href: return f'<a href="{href}" style="{base}">{label}</a>'
    return f'<button type="button" style="{base}">{label}</button>'

def chip(label, kind="ok"):
    m={"ok":(LIME,G),"wait":("#e3edf8",BLUE),"ko":("#f8e4df",CORAL),"neutral":("#eef0ec",MUTED)}[kind]
    return f'<span style="background: {m[0]}; color: {m[1]}; border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; white-space: nowrap">{label}</span>'

def build(path, title, current, h1, crumb, body, actions, h):
    s=page(title,current,body,h1,crumb).replace("HEADER_ACTIONS",f'<div style="display: flex; flex-wrap: wrap; gap: 10px">{actions}</div>').replace("PREVIEW_H",str(h))
    open(path,"w").write(s); return len(s)

def gate_panel(gate, artefact, sha, signers, next_href, note):
    rows=[]
    for role,who,state in signers:
        k={"signé":"ok","à signer":"wait","vous":"wait"}[state]
        lab={"signé":"Signé","à signer":"En attente","vous":"À vous"}[state]
        rows.append(f'<li style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid {LINE}; font-size: 14px"><span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600">{role}</span><span style="font-size: 12px; color: {MUTED}">{who}</span></span>{chip(lab,k)}</li>')
    return card(f'''<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><h2 style="margin: 0; font-size: 18px">Porte {gate}</h2>{chip("Humaine","neutral")}</div>
<div style="background: {BG}; border-radius: 8px; padding: 12px; font-size: 13px; display: flex; flex-direction: column; gap: 4px"><span style="color: {MUTED}">Artefact signé</span><span style="font-weight: 600">{artefact}</span><code style="font-size: 12px; color: {MUTED}">sha256 {sha}</code></div>
<ul style="list-style: none; margin: 0; padding: 0">{"".join(rows)}</ul>
<p style="margin: 0; font-size: 12px; color: {MUTED}; line-height: 1.5">{note}</p>
<div style="display: flex; flex-direction: column; gap: 6px"><label for="motif" style="font-size: 13px; font-weight: 600">Motif (obligatoire pour rejeter ou demander une révision)</label><textarea id="motif" rows="2" style="border: 1px solid #b9c3bd; border-radius: 8px; padding: 10px; font-size: 14px; font-family: Inter, sans-serif; resize: vertical"></textarea></div>
<div style="display: flex; flex-wrap: wrap; gap: 8px">{btn("Signer", next_href)}{btn("Demander une révision", None, False)}<button type="button" style="background: #ffffff; color: {CORAL}; border: 1px solid {CORAL}; border-radius: 8px; padding: 11px 18px; font-size: 14px; font-weight: 600; font-family: Inter, sans-serif; cursor: pointer">Rejeter</button></div>''')

ADMIN=[("AdminIA","Clé IA"),("AdminPlugins","Plugins"),("AdminPolitiques","Politiques"),("AdminRunners","Runners et déploiement")]
def admin_tabs(cur):
    out=[]
    for f,l in ADMIN:
        if f==cur: st=f"background: {G}; color: #ffffff; border: 1px solid {G}"
        else: st=f"background: #ffffff; color: {G}; border: 1px solid {LINE}"
        a=' aria-current="page"' if f==cur else ''
        out.append(f'<a href="{f}.dc.html"{a} style="{st}; border-radius: 8px; padding: 10px 16px; font-size: 14px; font-weight: 600; text-decoration: none">{l}</a>')
    return f'<nav aria-label="Administration" style="display: flex; flex-wrap: wrap; gap: 8px">{"".join(out)}</nav>'

def kv(rows):
    return "".join(f'<div style="display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-top: 1px solid {LINE}; font-size: 13px"><span style="color: {MUTED}">{k}</span><span style="font-weight: 600; text-align: right">{v}</span></div>' for k,v in rows)

def table(head, rows, minw=620):
    th="".join(f'<th style="padding: 6px 8px">{h}</th>' for h in head)
    tr="".join('<tr style="border-top: 1px solid '+LINE+'">'+"".join(f'<td style="padding: 10px 8px; vertical-align: top">{c}</td>' for c in r)+'</tr>' for r in rows)
    return f'<div style="overflow-x: auto"><table style="width: 100%; min-width: {minw}px; border-collapse: collapse; font-size: 13px"><thead><tr style="text-align: left; font-size: 12px; color: {MUTED}">{th}</tr></thead><tbody>{tr}</tbody></table></div>'
