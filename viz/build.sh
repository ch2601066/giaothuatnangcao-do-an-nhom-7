#!/bin/sh
# Ghép trang trực quan hóa, nhúng kết quả thực nghiệm
cd "$(dirname "$0")"
R=../results/results.json
{ cat head.html; cat body.html; printf '<script>window.RESULTS = '; if [ -f $R ]; then python3 -c "import json,sys; d=json.load(open('$R')); [t.pop('bf_times_ms',None) or t.pop('ivf_times_ms',None) for t in d['tests']]; print(json.dumps(d,ensure_ascii=False))"; else printf 'null'; fi; printf ';\nwindow.EXAMPLES = '; if [ -f ../results/examples.json ]; then cat ../results/examples.json; else printf 'null'; fi; printf ';</script>\n<script>\n'; cat app.js; printf '</script>\n'; } > vector-search.html
echo "built viz/vector-search.html"
