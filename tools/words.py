# Puts the words of tools/page.json (French, then seven languages) into lang/*.json:   python3 tools/words.py
import json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
page = json.load(open('tools/page.json', encoding='utf8'))
for n in ('en', 'es', 'zh', 'ja', 'ru', 'pl', 'tr'):
    f = f'lang/{n}.json'; j = json.load(open(f, encoding='utf8')); j['t'].update({k: v[n] for k, v in page.items() if n in v})
    json.dump(j, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
