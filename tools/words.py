# Keeps, of VR Lab's translations, the words the rack uses; page.json adds those of this page.
import json, sys, os, re
L = sys.argv[1]
src = ''.join(open(f, encoding='utf8').read() for f in os.listdir('.') if f.startswith('rack-') and f.endswith('.js'))
keys = {l.split(' ¦ ')[0].strip() for t in ('lang', 'lang2') for l in open(f'{L}/tools/{t}/21-rack.txt', encoding='utf8') if ' ¦ ' in l}
page = json.load(open('tools/page.json', encoding='utf8'))
for n in ('en', 'es', 'zh', 'ja', 'ru', 'pl', 'tr'):
    j = json.load(open(f'{L}/lang/{n}.json', encoding='utf8'))
    t = {k: v for k, v in j['t'].items() if k in keys or (len(k) > 1 and re.search(r"['\"`|]" + re.escape(k) + r"['\"`|]", src))}
    t.update({k: v[n] for k, v in page.items()})
    json.dump({'t': t, 'p': []}, open(f'lang/{n}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(n, len(t))
