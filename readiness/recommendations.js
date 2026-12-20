// Static references only. No external API and no changes to evidence or scores.
const recommendations=(()=>{
  function possible(item,finding,stale) {
    if (!finding || stale || item.severity==="blocker" || !["warning","fail","not_detected"].includes(finding.status)) return [];
    if (!["Public response"].includes(finding.source)) return [];
    return optionalRules.filter(r=>item.recommendations?.includes(r.id) && r.findings.includes(item.id))
      .sort((a,b)=>a.priority-b.priority);
  }
  function advice(item,finding,stale) {
    if (!state.promotions) return "";
    const rules=possible(item,finding,stale);
    if (!rules.length) return "";
    const choice=state.fields["suggestion-"+item.id];
    const click=(value,label)=>'<button type="button" onclick="recommendations.choose(&quot;'+item.id+'&quot;,&quot;'+value+'&quot;)">'+esc(label)+'</button>';
    if (["alternative","dismiss","na"].includes(choice)) return click("","Restore optional suggestions");
    const selected=rules.find(rule=>rule.id===choice);
    const offer=selected?.offer;
    const age=offer?Date.now()-Date.parse(offer.verifiedOn):Infinity;
    const suggestion=offer && age>=0 && age<90*86400000?
      '<p>'+esc(offer.relationship)+' · '+esc(offer.disclosure)+'</p><a rel="sponsored noopener noreferrer" target="_blank" href="'+esc(offer.url)+'">Optional resource ↗</a>':
      '<p>No verified offer for this need. The free guide above remains available.</p>';
    return '<details><summary>Optional resources</summary><p>Confirm which need applies before showing an optional tool.</p>'+
      rules.map(r=>click(r.id,r.trigger)).join(" ")+(selected?suggestion:"")+
      '<footer>'+click("alternative","Already using something else")+click("na","Not applicable")+click("dismiss","Dismiss")+click("off","Disable promotions")+'</footer></details>';
  }
  function choose(id,value) {
    if(value==="off") state.promotions=false;
    else if(value) state.fields["suggestion-"+id]=value;
    else delete state.fields["suggestion-"+id];
    persist();
    releaseEvidence.update();
    const row=document.getElementById("evidence-"+id);
    if(row) {
      row.open=true;
      const options=row.querySelector("details");
      if(options) options.open=true;
      row.querySelector("summary").focus();
    }
  }
  return {possible,advice,choose};
})();
