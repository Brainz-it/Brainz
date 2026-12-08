import json,sys
full=json.load(open('../wf/canvas.full.json')); p='../wf/project/canvas.json'; j=json.load(open(p))
for k in sys.argv[1:]:
    j['boards'][k]=full['boards'][k]
    if k not in j['order']: j['order'].append(k)
json.dump(j,open(p,'w'),ensure_ascii=False,indent=1)
