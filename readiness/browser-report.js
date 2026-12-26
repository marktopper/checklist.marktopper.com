// An owner-run job supplies measurements only. No raw console output, URLs of
// subresources, instructions or markup are accepted as finding descriptions.
const browserReport = (() => {
  const criteria = {
    4:"unrecognized language tags",7:"unusable social images",9:"missing card fields",
    10:"invalid site icons",11:"schema validation errors",12:"placeholder markers",
    13:"inaccessible privacy links",14:"missing help destinations",19:"canonical mismatches",
    20:"locale or reciprocal-link mismatches",21:"manifest issues",22:"broken internal links",
    23:"unresolved fragments",24:"broken images",25:"invalid downloads",
    26:"duplicate title or description groups",27:"redirect mismatches",
    28:"references to the previous origin",29:"missing required pages",
    37:"new startup exceptions",38:"unsuccessful static requests",39:"failed API requests",
    40:"hydration warnings",41:"missing required elements",42:"failed refreshes",
    43:"unreachable post-consent actions",44:"overflowing viewports",45:"clipped controls",
    46:"obscured primary actions",47:"controls lost at double text size",
    48:"elements lost after rotation",49:"elements missing after theme change",
    50:"accessible name issues",51:"form label issues",52:"contrast violations",
    53:"heading issues",54:"landmark issues",55:"ARIA issues",
    56:"unreached keyboard targets",57:"failed dialog focus transitions",
    58:"targets needing a size or spacing review",59:"missing or filename-like alternatives",60:"table header issues",61:"missing caption tracks",72:"oversized images",73:"unreserved images",
    74:"uncompressed large text responses",75:"cache policy mismatches",
    76:"font budget or fallback issues",77:"providers exceeding the approved budget",
  };
  const metrics = {
    66:["Lab LCP","ms"],67:["Lab CLS","score"],68:["Lab TBT","ms"],
    69:["Lab FCP","ms"],70:["Transferred","bytes"],71:["Requests","requests"],
  };
  const validNumber=x=>Number.isFinite(x) && x>=0 && x<=1e12;
  const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e6;
  function verify(doc,project,now=Date.now()) {
    if (!doc || doc.format!=="checklist-browser" || doc.version!==1 || !project.platforms.includes("website") ||
        typeof doc.build!=="string" || !doc.build.trim() || doc.build!==project.fields.version || doc.build.length>100 ||
        typeof doc.target!=="string" || !doc.target.startsWith("https://") || /[?#]/.test(doc.target) ||
        new URL(doc.target).username || new URL(doc.target).password || new URL(doc.target).href!==new URL(project.websiteUrl).href ||
        !Number.isSafeInteger(doc.time) || doc.time<=0 || doc.time>now+60000 ||
        !Array.isArray(doc.rows) || !doc.rows.length || doc.rows.length>71)
      throw Error("Match the HTTPS address, version and observation time to this release.");
    const seen=new Set();
    return doc.rows.map(r=>{
      if(!r || !Number.isInteger(r.id) || !Object.hasOwn({...criteria,...metrics},r.id) || seen.has(r.id) ||
        !["browser","axe","lighthouse","journey","manifest"].includes(r.source))
        throw Error("Unknown or duplicate observation.");
      const sources=Object.hasOwn(metrics,r.id)?["lighthouse"]:
        r.id>=50 && r.id<=55 || r.id===58 ? ["axe","browser"]:
        [42,43,56,57].includes(r.id)? ["browser","journey"]:
        r.id<=29?["browser","manifest"]:["browser"];
      const profile=r.profile ?? "unspecified";
      const when=r.time ?? doc.time;
      if (!sources.includes(r.source) || !["mobile","tablet","desktop","unspecified","matrix"].includes(profile) ||
          !Number.isSafeInteger(when) || when<=0 || when>now+60000)
        throw Error("Incompatible source, device profile or observation time.");
      seen.add(r.id);
      const entry={key:"c"+String(r.id).padStart(3,"0"),profile,method:r.source,scope:"Owner-run · "+r.source+" · "+profile,source:"Owner report",
        build:doc.build,target:new URL(doc.target).href,time:when};
      if (Object.hasOwn(metrics,r.id)) {
        const [name,unit]=metrics[r.id];
        if (!Array.isArray(r.values) || r.values.length<1 || r.values.length>25 ||
            !r.values.every(validNumber) || !validNumber(r.limit) ||
            !["mobile","desktop","tablet"].includes(r.profile) ||
            (r.id<=69 && r.source!=="lighthouse")) throw Error("Invalid lab metric or budget.");
        const sorted=r.values.slice().sort((a,b)=>a-b);
        const mid=Math.floor(sorted.length/2);
        const value=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
        const insufficient=r.id<=69 && sorted.length<3;
        const context=insufficient?" At least three comparable lab runs are needed.":"";
        return {...entry,status:insufficient?"manual":value>r.limit?"fail":"pass",
          details:name+" · median "+Number(value.toFixed(4))+" "+unit+" · limit "+r.limit+" · "+sorted.length+" "+r.profile+" runs."+context+" Lab evidence only. Field INP is separate."};
      }
      if(![r.samples,r.issues,r.unknown].every(count) || r.issues+r.unknown>r.samples)
        throw Error("Each observation needs bounded, non-overlapping counts.");
      if (r.absent===true && r.samples===0 && r.source==="browser" && [23,59,60,61,73].includes(r.id))
        return {...entry,status:"not_applicable",details:"No matching elements in this screen’s main document. Review shadow roots separately."};
      const status=r.issues?([12,58,72].includes(r.id)?"warning":"fail"):
        !r.samples?"unavailable":r.unknown?"manual":"pass";
      return {...entry,status,details:r.issues+" "+criteria[r.id]+" in "+r.samples+" observations. "+
        r.unknown+" unresolved. Expected zero issues. Review the owner’s local report for affected items."};
    });
  }
  return {verify,criteria,metrics};
})();
if (typeof module!=="undefined") module.exports=browserReport;
