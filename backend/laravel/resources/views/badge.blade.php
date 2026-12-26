<svg xmlns="http://www.w3.org/2000/svg" width="216" height="24" role="img" aria-label="Website scan: {{ $percent }}% ({{ $passed }}/{{ $total }}){{ $historical ? ', historical' : '' }}">
<title>Checklist · {{ $date }} · {{ $excluded }} excluded · Manual review required</title>
<rect width="216" height="24" rx="5" fill="#192747"/>
<path d="M111 0H211Q216 0 216 5V19Q216 24 211 24H111Z" fill="{{ $historical ? '#625137' : '#0648d6' }}"/>
<g fill="white" text-anchor="middle" font-family="Verdana,Arial,sans-serif" font-size="11">
<text x="55" y="16">{{ $historical ? 'Past scan' : 'Website scan' }}</text>
<text x="163" y="16">{{ $percent }}% · {{ $passed }}/{{ $total }}</text>
</g></svg>
