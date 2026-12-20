// Optional owner-only inventory. Treat repository text as inert, untrusted data.
// Never spawn a subprocess, load repository modules or follow symbolic links.
const fs=require("node:fs");
const path=require("node:path");
const frameworks=[
  ["PHPUnit",/"phpunit\/phpunit"\s*:/i,/(^|\/)phpunit\.xml(\.dist)?$/i,/Test\.php$/i,/\bphpunit\b|artisan test/i],
  ["Pest",/"pestphp\/pest"\s*:/i,/(^|\/)Pest\.php$/i,/Test\.php$/i,/\bpest\b/i],
  ["Jest",/"jest"\s*:/,/(^|\/)jest\.config\./,/\.(test|spec)\.[cm]?[jt]sx?$/i,/\bjest\b/],
  ["Vitest",/"vitest"\s*:/,/(^|\/)vitest\.config\./,/\.(test|spec)\.[cm]?[jt]sx?$/i,/\bvitest\b/],
  ["Playwright",/["'](?:@playwright\/test|playwright(?:-core)?)["']\s*:/,/playwright\.config\./,/(\.spec\.|\/e2e\/|^e2e\/)/,/\bplaywright test\b/],
  ["pytest",/\bpytest\b/,/pytest\.ini$/,/(test_.*|.*_test)\.py$/,/\bpytest\b/],
  ["Cargo",/\[package\]/,/(^|\/)Cargo\.toml$/,/(^|\/)tests\/.*\.rs$/,/\bcargo test\b/],
  ["XCTest",/\bXCTest\b/,/\.xctestplan$/,/(Tests?\/.*|Tests)\.swift$/,/\bxcodebuild\b.*\btest\b/],
  ["Android",/\bjunit|androidx\.test\b/,/build\.gradle(\.kts)?$/,/(androidTest|test)\/.*\.(kt|java)$/,/\bgradlew?\b.*\b(?:test|connectedCheck|connectedAndroidTest)\b/],
];
function inventory(directory,options={}) {
  if(options.owner!==true) throw Error("Explicit owner scope required.");
  const root=fs.realpathSync(directory);
  if(!fs.statSync(root).isDirectory() || root===path.parse(root).root) throw Error("Choose one project.");
  const files=new Set(),manifests=[],workflows=[],docs=[];
  let entries=0,bytes=0,skipped=0;
  function walk(dir,depth) {
    if(depth>20) throw Error("Depth limit exceeded");
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      if(++entries>25000) throw Error("Too many files");
      const file=path.join(dir,entry.name),rel=path.relative(root,file).split(path.sep).join("/");
      if(entry.isSymbolicLink()) {skipped++;continue;}
      if(entry.isDirectory()) {
        if([".git","node_modules","vendor","target","build","out","dist","coverage",".venv","Pods"].includes(entry.name)) continue;
        walk(file,depth+1);
        continue;
      }
      if(!entry.isFile()) continue;
      files.add(rel);
      const manifest=/^(package\.json|composer\.json|Cargo\.toml|pyproject\.toml|requirements.*\.txt|build\.gradle(\.kts)?|Package\.swift)$/.test(entry.name);
      const workflow=/^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|Jenkinsfile)$/.test(rel);
      const guidance=options.ai===true && /^(AGENTS\.md|SKILL\.md|CONTRIBUTING\.md|README\.md)$/.test(entry.name);
      if(!manifest && !workflow && !guidance) continue;
      const stat=fs.lstatSync(file);
      if(!stat.isFile() || stat.nlink!==1 || stat.size>512*1024) {skipped++;continue;}
      bytes+=stat.size;
      if(bytes>8*1024*1024) throw Error("Inventory size exceeded");
      const body=fs.readFileSync(file,"utf8");
      if(manifest) {
        if(entry.name==="composer.json" || entry.name==="package.json") {
          try {
            const metadata=JSON.parse(body);
            const deps=entry.name==="composer.json"?["require","require-dev"]:["dependencies","devDependencies","optionalDependencies","peerDependencies"];
            const packages={};
            for(const section of deps) for(const key of Object.keys(metadata[section] || {})) packages[key]=true;
            manifests.push(JSON.stringify(packages));
          } catch {skipped++;}
        } else manifests.push(body);
      }
      if(workflow) workflows.push(body.split("\n").filter(l=>!l.trim().startsWith("#")).join("\n"));
      if(guidance) docs.push({rel,body,mtime:stat.mtimeMs});
    }
  }
  walk(root,0);
  const hits=(xs,re)=>xs.filter(x=>re.test(x)).length;
  const paths=[...files];
  const tests=frameworks.map(([name,dep,config,test,ci])=>({
    name,dependencyHints:hits(manifests,dep),configurationFiles:hits(paths,config),testCandidates:hits(paths,test),
    workflowHints:hits(workflows,ci)
  }));
  const result={format:"checklist-source-inventory",version:1,skipped,tests,
    parityRootConfiguration:files.has("parity.yaml"),
    deploymentWorkflowHints:hits(workflows,/\bdeploy(?:ment)?\b|shippercli/i),
    limitations:"Candidates only. Verify each match locally. No run, coverage, quality or successful deployment can be inferred."};
  if(options.ai===true) {
    const groups={root:[],scoped:[],skills:[],conventions:[]};
    for(const {rel,body,mtime} of docs) {
      const kind=rel==="AGENTS.md"?"root":rel.endsWith("/AGENTS.md")?"scoped":rel.endsWith("SKILL.md")?"skills":"conventions";
      let unresolved=0;
      for(const [,value] of body.matchAll(/\]\(([^()\n]{1,1024})\)/g)) {
        const name=value.split("#")[0].trim();
        if(!name || /^(https?:|mailto:)/i.test(name)) continue;
        if(!files.has(path.posix.normalize(path.posix.join(path.posix.dirname(rel),name)))) unresolved++;
      }
      groups[kind].push({setup:/\b(install|setup|getting started|prerequisites)\b/i.test(body),
        verification:/\b(test|tests|verify|verification|lint)\b/i.test(body),
        contribution:/\b(commit|contribut\w+|pull request|review)\b/i.test(body),unresolved,
        reviewAge:Date.now()-mtime>180*86400000});
    }
    result.guidance=groups;
  }
  return result;
}
if(require.main===module) {
  try {
    const [directory,flag,ai]=process.argv.slice(2);
    const report=inventory(directory,{owner:flag==="--owner-confirmed",ai:ai==="--ai-guidance"});
    process.stdout.write(JSON.stringify(report,null,2)+"\n");
  } catch {console.error("Choose an authorized, static local snapshot within size limits and confirm scope.");process.exitCode=1;}
}
module.exports={inventory};
