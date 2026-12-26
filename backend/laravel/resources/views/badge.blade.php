<svg xmlns="http://www.w3.org/2000/svg" width="330" height="24" role="img" aria-label="Website scan: {{ $percent }}% ({{ $passed }}/{{ $total }}), {{ $coverage }}% coverage{{ $historical ? ', historical' : '' }}">
<title>Checklist · {{ $date }} · {{ $excluded }} excluded · Manual review required</title>
<rect width="330" height="24" rx="5" fill="#192747"/>
<path d="M111 0H325Q330 0 330 5V19Q330 24 325 24H111Z" fill="{{ $historical ? '#625137' : '#0648d6' }}"/>
<g fill="white" text-anchor="middle" font-family="Verdana,Arial,sans-serif" font-size="11">
<text x="55" y="16">{{ $historical ? 'Past scan' : 'Website scan' }}</text>
<text x="163" y="16">{{ $percent }}% · {{ $passed }}/{{ $total }}</text>
<path d="M216 0H325Q330 0 330 5V19Q330 24 325 24H216Z" fill="#174e62"/>
<text x="273" y="16">{{ $coverage }}% coverage</text>
</g></svg>
