<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verified website scan · Checklist</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f1f5fc;color:#142141;font:16px/1.55 system-ui,sans-serif}
main{max-width:680px;margin:auto;padding:6vh 16px}a{color:#0648d6;font-weight:650}article{background:white;border:1px solid #d5deef;border-radius:20px;padding:clamp(16px,5vw,36px);margin:22px 0}
h1{font-size:clamp(24px,5vw,34px);line-height:1.15;letter-spacing:-.04em;margin:0}p{color:#475571}strong{overflow-wrap:anywhere}
b{color:#0648d6;font-size:52px;letter-spacing:-.05em;display:block}hr{border:0;border-top:1px solid #dae1ed;margin:24px 0}
</style></head><body><main>
<a href="/">✓✓ Checklist</a>
<article><h1>{{ $historical ? 'Historical website scan' : 'Verified website scan' }}</h1>
<p>Checked by Checklist on {{ $date }}</p>
<strong>{{ $url }}</strong>
<b>{{ $percent }}%</b>
<strong>{{ $passed }} of {{ $total }} scored checks passed</strong>
<p>{{ $total - $passed }} warnings or failures · {{ $excluded }} other results excluded</p>
<img src="/badges/{{ $id }}.svg" width="216" height="24" alt="Website scan badge">
<hr>
<p>Checklist calculated this score from the original response for one page. Passes divided by passes, warnings and failures give the percentage, rounded down. Manual and inconclusive results are excluded.</p>
<p>{{ $historical ? 'This result is more than 24 hours old. ' : '' }}The publisher chooses when to update this page. It verifies a scan result only. Site ownership, security and release approval still require independent review.</p>
<a href="/">Check your own website →</a></article></main></body></html>
