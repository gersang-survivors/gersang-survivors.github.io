import json,sys
sys.path.insert(0,'.'); from merc_design import D
d=json.load(open(sys.argv[1])); M=d['mercs']; SK=d['skills']
for nat in ['朝鮮','日本','中國','台灣','印度',None]:
    rows=[]
    for k,v in M.items():
        if v.get('nat')!=nat: continue
        fr=v.get('from',[]); src=''
        if fr:
            f=fr[0]
            src=f"（轉職←{M.get(f['id'],{}).get('zh',f['id'])}）" if f['k']=='轉職' else f"（{f['k']}←{'＋'.join(M.get(x['id'],{}).get('zh',x['id']) for x in fr if x['k']==f['k'])}）"
        sk='、'.join((SK.get(s,{}).get('zh') or '').split('(')[0] for s in v.get('sk') or []) or '—'
        role,des=D[k]; rows.append(f"| {v['zh']}{src} | {role} | {sk} | {des} |")
    open(f"/tmp/md_{nat or '無國籍'}.md",'w').write("| 傭兵 | 定位 | 原作技能 | 遊戲特色 |\n| --- | --- | --- | --- |\n"+"\n".join(rows))
