import module from './orbital-model.wasm';

const MODEL = '@cf/ibm-granite/granite-4.0-h-micro';
const RELEASE = 'orbital-cloud-15-primary-ocean';
const cronMs = 15 * 60 * 1000;
const DAILY_AI_LIMIT = 400; // Covers 96 slots/day x up to 4 handoff turns/slot
const HANDOFF_TURNS = 4;    // Architect -> Operator -> Physicist -> Accelerator inside each cron slot

const contractNames = ['MES_MICRO_SP500','MNQ_MICRO_NASDAQ','MCL_MICRO_CRUDE'];
const materials = ['Dy_Tb_OXIDE_SEPARATION','MREC_TOLLING_MIDSTREAM','NIOBIUM_SILICON_28','YTTERBIUM_171_HELIUM_3'];
const modes = ['orbit','capability','materials','trading'];
const roles = ['Architect','Operator','Physicist','Accelerator'];
const cotSymbols = {'13874U':'MES','209747':'MNQ','124608':'MYM'};
const cotEndpoint = 'https://publicreporting.cftc.gov/resource/6dca-aqww.json';
const cotSource = 'https://publicreportinghub.cftc.gov/Commitments-of-Traders/Legacy-Futures-Only/6dca-aqww';
const cotSql = `CREATE TABLE IF NOT EXISTS orbital_cot (id INTEGER PRIMARY KEY CHECK(id=1), day TEXT NOT NULL, value TEXT NOT NULL)`;
const corpusRights='https://www.cftc.gov/WebPolicy/index.htm';
const corpusSources=[
  ['6dca-aqww','CFTC Legacy Futures Only','https://publicreportinghub.cftc.gov/Commitments-of-Traders/Legacy-Futures-Only/6dca-aqww',['noncomm_positions_long_all','noncomm_positions_short_all','comm_positions_long_all','comm_positions_short_all']],
  ['gpe5-46if','CFTC Traders in Financial Futures, Futures Only','https://publicreportinghub.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if',['dealer_positions_long_all','dealer_positions_short_all','asset_mgr_positions_long','asset_mgr_positions_short','lev_money_positions_long','lev_money_positions_short']]
];
const corpusStateSql=`CREATE TABLE IF NOT EXISTS orbital_corpus_state (dataset TEXT PRIMARY KEY, slot INTEGER NOT NULL, cursor_date TEXT, cursor_id TEXT, row_count INTEGER NOT NULL, complete INTEGER NOT NULL, newest TEXT, oldest TEXT, checked_at TEXT NOT NULL)`;
const corpusPageSql=`CREATE TABLE IF NOT EXISTS orbital_corpus_pages (dataset TEXT NOT NULL, page_key TEXT NOT NULL, row_count INTEGER NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(dataset,page_key))`;
const corpusLimit=500;
const scienceSql=`CREATE TABLE IF NOT EXISTS orbital_science (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, fetched_at TEXT NOT NULL, bytes INTEGER NOT NULL, words INTEGER NOT NULL, text TEXT)`;
const delft='https://interactivetextbooks.tudelft.nl/introduction-to-quantum-mechanics/';
const d2l='https://raw.githubusercontent.com/d2l-ai/d2l-en/23d7a5aecceee57d1292c56e90cce307f183bb0a/chapter_natural-language-processing-pretraining/';
const by='https://creativecommons.org/licenses/by/4.0/',bysa='https://creativecommons.org/licenses/by-sa/4.0/';
const tidema='Timon Idema, Introduction to quantum mechanics, TU Delft Open, 2025';
const d2lAuthors='Aston Zhang, Zachary C. Lipton, Mu Li, Alexander J. Smola, Dive into Deep Learning';
const tu=(id,title,topic)=>({id:'tu-'+id,title,topic,author:tidema,source:delft+'content/'+id+'.html',url:delft+'_sources/content/'+id+'.md',license:'CC BY 4.0',rights:by,licenseEvidence:delft,kind:'chapter source'});
const dl=(id,title)=>({id:'d2l-'+id,title,topic:'Text-model training',author:d2lAuthors,source:'https://github.com/d2l-ai/d2l-en/blob/23d7a5aecceee57d1292c56e90cce307f183bb0a/chapter_natural-language-processing-pretraining/'+id+'.md',url:d2l+id+'.md',license:'CC BY-SA 4.0',rights:bysa,licenseEvidence:'https://github.com/d2l-ai/d2l-en/blob/master/LICENSE',kind:'chapter source'});
const nasa=(id,title,source,selector)=>({id,topic:'Civilian spaceflight',title,author:'NASA STEM Team',source,url:source,selector,license:'U.S. government-authored text, public domain in the United States; NASA attribution',rights:'https://www.usa.gov/government-copyright',licenseEvidence:source,kind:'text extraction; no images or logos'});
const research=(id,title,author,source,url,format,doi)=>({id,title,author,source,url,format,doi,topic:'String and M-theory research',license:'CC BY 4.0',rights:by,licenseEvidence:url,kind:'abstract only, not full paper'});
// Author-supplied arXiv OAI abstract metadata (CC0 1.0); no paper body or editorial prose.
const sharedReading = {
  "id": "maldacena-ads-cft-9711200",
  "title": "The Large N Limit of Superconformal Field Theories and Supergravity",
  "author": "Juan M. Maldacena",
  "source": "https://arxiv.org/abs/hep-th/9711200v3",
  "abstract": "We show that the large $N$ limit of certain conformal field theories in various dimensions include in their Hilbert space a sector describing supergravity on the product of Anti-deSitter spacetimes, spheres and other compact manifolds. This is shown by taking some branes in the full M/string theory and then taking a low energy limit where the field theory on the brane decouples from the bulk. We observe that, in this limit, we can still trust the near horizon geometry for large $N$. The enhanced supersymmetries of the near horizon geometry correspond to the extra supersymmetry generators present in the superconformal group (as opposed to just the super-Poincare group). The 't Hooft limit of 4-d ${\\cal N} =4$ super-Yang-Mills at the conformal point is shown to contain strings: they are IIB strings. We conjecture that compactifications of M/string theory on various Anti-deSitter spacetimes are dual to various conformal field theories. This leads to a new proposal for a definition of M-theory which could be extended to include five non-compact dimensions."
};
const sharedReadingText=sharedReading.abstract;
const sharedReadingCatalog={id:sharedReading.id,title:sharedReading.title,author:sharedReading.author,source:sharedReading.source,kind:'Author abstract only, not full paper',topic:'String and M-theory research',license:'arXiv descriptive metadata, CC0 1.0',licenseEvidence:'https://info.arxiv.org/help/api/tou.html',stored:true,bytes:new TextEncoder().encode(sharedReadingText).byteLength,words:sharedReadingText.split(/\s+/).length,retrievedAt:null,status:'bundled primary-source metadata'};
const scienceSources=[
  dl('bert-pretraining','Pretraining BERT'),
  tu('linearalgebra','Linear algebra','Pure mathematics'),
  tu('introduction','The emergence of quantum mechanics','Quantum theory'),
  nasa('nasa-orbits','What Is an Orbit?','https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-an-orbit/','.entry-content'),
  research('string-swampland-crossref','Swampland Revisited','Joseph Silk and Michel Cassé, Foundations of Physics, 52, 86 (2022)','https://link.springer.com/article/10.1007/s10701-022-00601-w','https://api.crossref.org/works/10.1007/s10701-022-00601-w','crossref','10.1007/s10701-022-00601-w'),
  research('m-duality-scoap','Electric-magnetic duality in a class of G₂-compactifications of M-theory','James Halverson, Benjamin Sung and Jiahua Tian, Journal of High Energy Physics (2023)','https://repo.scoap3.org/records/77127','https://repo.scoap3.org/api/records/77127/','scoap','10.1007/jhep04(2023)089'),
  dl('bert','Bidirectional Encoder Representations from Transformers'),
  tu('complexnumbers','Complex numbers','Pure mathematics'),
  tu('SEsolutions','Solutions to the Schrödinger equation','Quantum theory'),
  tu('multivariatecalculus','Multivariable calculus','Pure mathematics'),
  tu('differentialequations','Differential equations','Pure mathematics'),
  dl('word2vec','Word embeddings and word2vec'),
  dl('subword-embedding','Subword embeddings'),
  dl('bert-dataset','The dataset for pretraining BERT'),
  tu('angularmomentum','Angular momentum','Quantum theory'),
  tu('perturbationtheory','Perturbation theory','Quantum theory'),
  tu('relativisticquantummechanics','Relativistic quantum mechanics','Quantum theory')
];
const boardSql = `CREATE TABLE IF NOT EXISTS orbital_board (slot INTEGER PRIMARY KEY, value TEXT NOT NULL)`;
const questionSql = `CREATE TABLE IF NOT EXISTS orbital_questions (id TEXT PRIMARY KEY, slot INTEGER NOT NULL, value TEXT NOT NULL)`;
const steps = ['Terminal anchor','Perturb shear','Diverge path','Tighten manifold','Invert duality'];
const noMarket = 'No connected live feed. Import authorized Futures Signal Ledger observations for read-only replay.';
const sql = `CREATE TABLE IF NOT EXISTS orbital_state (id INTEGER PRIMARY KEY CHECK(id=1), slot INTEGER NOT NULL, value TEXT NOT NULL)`;
const labSql = `CREATE TABLE IF NOT EXISTS orbital_lab (role TEXT PRIMARY KEY, slot INTEGER NOT NULL, value TEXT NOT NULL)`;
const quotaSql = `CREATE TABLE IF NOT EXISTS orbital_ai_quota (day TEXT PRIMARY KEY, n INTEGER NOT NULL)`;
const security = {'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','permissions-policy':'camera=(), microphone=(), geolocation=()'};
const json = (data,status=200) => Response.json(data,{status,headers:security});
const bad = (status, text) => Object.assign(new Error(text), {status});
const rounded = x => Math.round(10000*x)/10000;
const SYMS = new Set(['MES','MNQ','MYM','MCL']);
let wasm;

function runtime() {
  if (!wasm) {
    const unavailable = () => 8; // WASI EBADF, no host filesystem/stdio access.
    wasm = new WebAssembly.Instance(module, {wasi_snapshot_preview1:{
      fd_close:unavailable,fd_fdstat_get:unavailable,fd_prestat_get:unavailable,
      fd_prestat_dir_name:unavailable,fd_read:unavailable,fd_seek:unavailable,fd_write:unavailable,
      poll_oneoff:unavailable,proc_exit:() => {throw Error('Simulation exited');}
    }}).exports;
  }
  return wasm;
}

function number(value, lo, hi, fallback, name) {
  if (value == null) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value<lo || value>hi) throw bad(400, `Invalid ${name}.`);
  return value;
}

export function simulation(options={}) {
  const role=modes.indexOf(options.mode ?? 'orbit');
  if (role<0) throw bad(400,'Unknown simulation.');
  const cycle=number(options.cycle,1,12,1,'case');
  if (!Number.isInteger(cycle)) throw bad(400,'Case must be a whole number.');
  const altitude=number(options.altitude,50,1800,400,'altitude');
  let gain=number(options.gain,.70,3.20,[1.15,1.15,1.20,1.25][role],'gain');
  const cotShock=number(options.cotShock,-1,1,0,'cotShock');
  let shear=0,tension=0,label='Orbital brain', target=altitude;
  const w=runtime();
  if (role===1) { label='LLM capability'; target*=1.045; gain=Math.min(3.2,Math.max(.7,gain*w.orbital_explore(cycle-1))); shear=.12; tension=.25; }
  if (role===2) { const i=(cycle-1)%4; label=materials[i]; target*=1.04; tension=[.42,.35,.38,.45][i]; shear=.15*tension; if(tension>.38) gain=Math.min(2.65,gain*1.12); }
  if (role===3) { const i=(cycle-1)%3; label=contractNames[i]; target*=1.04; shear=[.22,.36,.44][i]; tension=[.25,.32,.38][i]; if(shear>.35) gain=Math.min(2.70,gain*1.14); }
  // Experimental COT positioning shock (0 = baseline)
  if (cotShock !== 0) {
    shear = Math.max(0, shear + Math.abs(cotShock) * 0.35);
    tension = Math.max(0, tension + cotShock * 0.25);
  }
  const addr=w.orbital_sim(role,target,gain,shear,tension);
  const data=new DataView(w.memory.buffer,addr,24), eccentricity=data.getFloat64(8,true);
  return {
    mode:modes[role],label,case:cycle,targetKm:rounded(target),altitude:rounded(altitude),gain:rounded(gain),
    cotShock:rounded(cotShock),shear:rounded(shear),tension:rounded(tension),
    locked:Boolean(data.getInt32(20,true)),fuelMargin:rounded(data.getFloat64(0,true)),
    peakLookahead:data.getInt32(16,true),eccentricity:eccentricity<0?null:rounded(eccentricity),
    simulation:true,tradeExecution:false
  };
}

export function feeder(text) {
  const w=runtime(),bytes=new TextEncoder().encode(text);
  if (!bytes.length||bytes.length>400) throw bad(400,'Use 1 to 400 UTF-8 bytes for the feeder.');
  new Uint8Array(w.memory.buffer,w.orbital_input(),bytes.length).set(bytes);
  const addr=w.orbital_feeder(bytes.length), a=new Float64Array(w.memory.buffer,addr,25);
  return steps.map((step,i)=>({step,target:['','LLM','Rare earth','Trading simulation'][a[5*i+1]],shear:rounded(a[5*i+2]),uncertainty:rounded(a[5*i+3]),tension:rounded(a[5*i+4])}));
}

const mean = values => values.reduce((x,y)=>x+y,0)/values.length;
function depletion(current,history) {
  if(history.length < 2) return null;
  const mu=mean(history), sigma=Math.sqrt(mean(history.map(v=>(v-mu)**2)));
  return sigma?rounded((mu-current)/sigma):null;
}
const ratio=(a,b)=>b?rounded(a/b):a?'Infinity':0;

export function replay(body) {
  const rows=body?.rows;
  if(!Array.isArray(rows)||!rows.length||rows.length>400) throw bad(400,'Import 1 to 400 Futures Signal Ledger rows.');
  const tape=new Map();
  for(const row of rows) {
    if (!row || !SYMS.has(row.symbol) || typeof row.timestamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(row.timestamp)) throw bad(400,'Use a supported symbol and an ISO timestamp with timezone on each observation.');
    const time=Date.parse(row.timestamp);
    if (!Number.isFinite(time)||time>Date.now()+300000) throw bad(400,'Timestamp is invalid or in the future.');
    for(const key of ['price','aggressive_buys','aggressive_sells','bid_depth','ask_depth']) {
      if(typeof row[key]!=='number'||!Number.isFinite(row[key])||row[key]<(key==='price'?0.00001:0)||row[key]>1e12) throw bad(400,`Invalid ${key} on an observation.`);
    }
    const existing=tape.get(row.symbol)??[];
    if(existing.length&&time<=existing.at(-1).time) throw bad(400,'Sort rows by increasing timestamp within each symbol; duplicates are not accepted.');
    existing.push({time,...row}); tape.set(row.symbol,existing);
  }
  const telemetry=Array.from(tape,([symbol,a])=>{
    const last=a.at(-1), history=a.slice(-31,-1), b=last.bid_depth,s=last.ask_depth;
    const delta=a.length>1?rounded(last.price-a.at(-2).price):null;
    const metrics={buy:{execution:ratio(last.aggressive_buys,last.aggressive_sells),bookShare:b+s?rounded(b/(b+s)):0,depletion:depletion(s,history.map(r=>r.ask_depth))},sell:{execution:ratio(last.aggressive_sells,last.aggressive_buys),bookShare:b+s?rounded(s/(b+s)):0,depletion:depletion(b,history.map(r=>r.bid_depth))}};
    return {symbol,rows:a.length,asOf:new Date(last.time).toISOString(),lastPrice:last.price,delta,orbitalAltitudeKm:symbol==='MNQ'&&delta!==null?rounded(400+Math.abs(delta)*2.5):null,metrics};
  });
  return {status:'user_imported_replay',verifiedFeed:false,tradeExecution:false,stored:false,telemetry};
}

export function stressReplayTape() {
  const base = Date.now() - 60000;
  const rows = [];
  for (let i = 0; i < 40; i++) {
    const t = new Date(base + i * 1000).toISOString();
    const vacuum = i === 39;
    const gap = i >= 20 ? -85 : 0;
    rows.push({
      symbol: 'MNQ',
      timestamp: t,
      price: 21500 + gap + (i % 3),
      aggressive_buys: vacuum ? 500 : 12 + (i % 5),
      aggressive_sells: vacuum ? 0 : 10 + (i % 4),
      bid_depth: 50,
      ask_depth: vacuum ? 0 : 40
    });
  }
  return replay({ rows });
}

async function body(request,limit) {
  if ((request.headers.get('content-type')??'').split(';')[0].trim().toLowerCase()!=='application/json') throw bad(415,'Use JSON.');
  if(Number(request.headers.get('content-length'))>limit) throw bad(413,'Request is too large.');
  const reader=request.body?.getReader();
  if(!reader) throw bad(400,'Empty request.');
  let bytes=0; const d=new TextDecoder('utf-8',{fatal:true}); let text='';
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw bad(413,'Request is too large.');}text+=d.decode(value,{stream:true});}
    const out=JSON.parse(text+d.decode()); if(!out||typeof out!=='object'||Array.isArray(out))throw Error(); return out;
  } catch(e) { if(e.status)throw e; throw bad(400,'Invalid JSON.'); }
}

async function ensure(env) {
  if(!env.STATE) throw bad(503,'Storage is not configured.');
  await env.STATE.batch([env.STATE.prepare(sql),env.STATE.prepare(quotaSql),env.STATE.prepare(labSql),env.STATE.prepare(boardSql),env.STATE.prepare(questionSql)]);
}

async function getState(env) {
  if(!env.STATE)return null;
  try { const r=await env.STATE.prepare('SELECT value FROM orbital_state WHERE id=1').first(); return r ? JSON.parse(r.value) : null; }
  catch { return null; }
}

async function getLab(env) {
  if(!env.STATE)return [];
  try {
    const out=await env.STATE.prepare('SELECT value FROM orbital_lab ORDER BY role').all();
    return out.results.map(r=>JSON.parse(r.value));
  } catch { return []; }
}

async function getBoard(env,limit=16) {
  if(!env.STATE)return [];
  try {
    const out=await env.STATE.prepare('SELECT value FROM orbital_board ORDER BY slot DESC LIMIT ?').bind(limit).all();
    return out.results.map(r=>JSON.parse(r.value));
  } catch { return []; }
}

async function getCOT(env) {
  if(!env.STATE)return null;
  try {
    const row=await env.STATE.prepare('SELECT day,value FROM orbital_cot WHERE id=1').first();
    return row?{day:row.day,...JSON.parse(row.value)}:null;
  } catch { return null; }
}

function normalizeCOT(input,today) {
  if(!Array.isArray(input)||input.length>24)throw new Error('Invalid CFTC response');
  const out=new Map();
  const count=x=>typeof x==='string'&&/^\d{1,12}$/.test(x)?Number(x):null;
  for(const row of input) {
    const symbol=cotSymbols[row?.cftc_contract_market_code];
    if(!Object.hasOwn(cotSymbols,row?.cftc_contract_market_code) || out.has(symbol)) continue;
    const reportDate=row.report_date_as_yyyy_mm_dd?.slice(0,10);
    const openInterest=count(row.open_interest_all),noncommercialLongs=count(row.noncomm_positions_long_all),noncommercialShorts=count(row.noncomm_positions_short_all);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)||reportDate>today||[openInterest,noncommercialLongs,noncommercialShorts].some(x=>x===null))continue;
    out.set(symbol,{symbol,reportDate,openInterest,noncommercialLongs,noncommercialShorts});
  }
  if(out.size!==Object.keys(cotSymbols).length)throw new Error('CFTC market rows are incomplete');
  return Array.from(out.values()).sort((a,b)=>a.symbol.localeCompare(b.symbol));
}

async function refreshCOT(env) {
  const now=new Date(),today=now.toISOString().slice(0,10), previous=await getCOT(env);
  if(previous?.day>=today)return;
  const url=new URL(cotEndpoint);
  url.searchParams.set('$select','cftc_contract_market_code,report_date_as_yyyy_mm_dd,open_interest_all,noncomm_positions_long_all,noncomm_positions_short_all');
  url.searchParams.set('$where',"cftc_contract_market_code in ('13874U','209747','124608')");
  url.searchParams.set('$order','report_date_as_yyyy_mm_dd DESC');
  url.searchParams.set('$limit','24');
  let next;
  try {
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(6000),headers:{accept:'application/json'}});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw new Error('CFTC unavailable');
    const body=await response.text();
    if(body.length>24000)throw new Error('CFTC response was too large');
    const rows=normalizeCOT(JSON.parse(body),today);
    next={rows,checkedAt:now.toISOString(),status:'ok'};
  } catch {
    next={rows:previous?.rows??[],checkedAt:now.toISOString(),status:'unavailable'};
  }
  await env.STATE.prepare('INSERT INTO orbital_cot(id,day,value) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET day=excluded.day,value=excluded.value WHERE excluded.day>orbital_cot.day').bind(today,JSON.stringify(next)).run();
}

async function corpusCatalog(env) {
  let stored=[];
  try {const result=await env.STATE.prepare('SELECT * FROM orbital_corpus_state').all();stored=result.results;} catch {}
  return corpusSources.map(([dataset,title,source,extra])=>{
    const row=stored.find(r=>r.dataset===dataset);
    return {dataset,title,source,rights:'U.S. government information, public domain; acknowledge CFTC',rightsSource:corpusRights,unit:'weekly aggregate futures positioning, not quotes or order flow',featureColumns:['source_row_id','report_datetime_as_published','contract_market_code','open_interest',...extra],storedRows:row?.row_count??0,complete:!!row?.complete,newest:row?.newest??null,oldest:row?.oldest??null,checkedAt:row?.checked_at??null};
  });
}

async function readCorpusPage(env,url) {
  const dataset=url.searchParams.get('dataset'),after=url.searchParams.get('after')??'';
  if(!corpusSources.some(([id])=>id===dataset)||!/^[A-Za-z0-9+_.-]{0,32}$/.test(after))throw bad(400,'Supply a listed dataset and a valid page cursor.');
  const catalog=(await corpusCatalog(env)).find(r=>r.dataset===dataset);
  if(!catalog.storedRows)return {catalog,page:[],nextCursor:null,modelTraining:false};
  const qr=await env.STATE.prepare('SELECT page_key,payload FROM orbital_corpus_pages WHERE dataset=? AND page_key>? ORDER BY page_key LIMIT 1').bind(dataset,after).first();
  return {catalog,page:qr?JSON.parse(qr.payload):[],nextCursor:qr?.page_key??null,modelTraining:false};
}

async function backfillCorpus(env,slot) {
  await env.STATE.batch([env.STATE.prepare(corpusStateSql),env.STATE.prepare(corpusPageSql)]);
  const state=await env.STATE.prepare('SELECT * FROM orbital_corpus_state').all();
  const initial=slot%corpusSources.length;
  const ordered=[...corpusSources.slice(initial),...corpusSources.slice(0,initial)];
  const target=ordered.find(([dataset])=>!state.results.find(r=>r.dataset===dataset)?.complete);
  if(!target)return;
  const [dataset,,,extra]=target;
  const older=state.results.find(r=>r.dataset===dataset);
  if(older?.slot>=slot)return;
  const fields=['id','report_date_as_yyyy_mm_dd','cftc_contract_market_code','open_interest_all',...extra];
  const url=new URL('https://publicreporting.cftc.gov/resource/'+dataset+'.json');
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T00:00:00\.000$/.test(s);
  const validId=s=>typeof s==='string'&&/^[A-Za-z0-9+_.-]{1,32}$/.test(s);
  url.searchParams.set('$select',fields.join(','));
  url.searchParams.set('$order','report_date_as_yyyy_mm_dd DESC,id DESC');
  url.searchParams.set('$limit',String(corpusLimit));
  if(older?.cursor_id) {
    if(!validDate(older.cursor_date)||!validId(older.cursor_id))throw Error('Corpus cursor malformed');
    const d=older.cursor_date,i=older.cursor_id;
    url.searchParams.set('$where',`report_date_as_yyyy_mm_dd < '${d}' OR (report_date_as_yyyy_mm_dd = '${d}' AND id < '${i}')`);
  }
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(6000),headers:{accept:'application/json'}});
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('CFTC archive unavailable');
  const text=await r.text();
  if(text.length>300000)throw Error('CFTC archive exceeded page cap');
  const records=JSON.parse(text);
  if(!Array.isArray(records)||records.length>corpusLimit)throw Error('Unexpected CFTC archive payload');
  const seen=new Set(older?.cursor_id?[older.cursor_id]:[]);
  const packed=records.map((record,index)=>{
    const [id,date,code,...vals]=fields.map(k=>record?.[k]??null);
    if(!validDate(date)||!validId(id)||typeof code!=='string'||!/^[A-Za-z0-9+_.-]{1,16}$/.test(code))throw Error('Invalid CFTC archive identity');
    const p=index===0?(older?.cursor_id?{id:older.cursor_id,report_date_as_yyyy_mm_dd:older.cursor_date}:null):records[index-1];
    if(seen.has(id)||(p&&date>p.report_date_as_yyyy_mm_dd))throw Error('Invalid CFTC page ordering');
    seen.add(id);
    const numeric=vals.map(v=>v===null?null:typeof v==='string'&&/^\d{1,12}$/.test(v)?Number(v):null);
    if(numeric[0]===null)throw Error('Invalid CFTC open interest');
    return [id,date,code,...numeric];
  });
  const last=packed.at(-1), key=older?.cursor_id??'initial', total=(older?.row_count??0)+packed.length;
  if(total>400000)throw Error('Corpus safety cap reached');
  const q=env.STATE.prepare('INSERT INTO orbital_corpus_state(dataset,slot,cursor_date,cursor_id,row_count,complete,newest,oldest,checked_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(dataset) DO UPDATE SET slot=excluded.slot,cursor_date=excluded.cursor_date,cursor_id=excluded.cursor_id,row_count=excluded.row_count,complete=excluded.complete,newest=excluded.newest,oldest=excluded.oldest,checked_at=excluded.checked_at WHERE excluded.slot>orbital_corpus_state.slot AND orbital_corpus_state.row_count=?').bind(dataset,slot,last?.[1]??older?.cursor_date??null,last?.[0]??older?.cursor_id??null,total,packed.length<corpusLimit?1:0,older?.newest??packed[0]?.[1]?.slice(0,10)??null,last?.[1]?.slice(0,10)??older?.oldest??null,new Date().toISOString(),older?.row_count??0);
  const batch=[];
  if(last)batch.push(env.STATE.prepare('INSERT OR IGNORE INTO orbital_corpus_pages(dataset,page_key,row_count,payload) VALUES(?,?,?,?)').bind(dataset,key,packed.length,JSON.stringify(packed)));
  batch.push(q);
  await env.STATE.batch(batch);
}

async function scienceCatalog(env) {
  let state=[];
  try {state=(await env.STATE.prepare('SELECT id,attempts,fetched_at,bytes,words FROM orbital_science').all()).results;} catch {}
  return [...scienceSources.map(({url,selector,format,doi,...d})=>{
    const r=state.find(row=>row.id===d.id);
    return {...d,stored:!!r?.bytes,bytes:r?.bytes??0,words:r?.words??0,retrievedAt:r?.bytes?r.fetched_at:null,status:r?.bytes?'stored':r?.attempts>=3?'source unavailable after three tries':'pending'};
  }),sharedReadingCatalog];
}

async function fetchScience(env,now) {
  await env.STATE.prepare(scienceSql).run();
  const state=(await env.STATE.prepare('SELECT id,attempts,fetched_at,bytes FROM orbital_science').all()).results;
  const pick=scienceSources.find(d=>{const r=state.find(x=>x.id===d.id);return !r||(!r.bytes&&r.attempts<3&&now-Date.parse(r.fetched_at)>=3600000);});
  if(!pick)return;
  const stamp=new Date(now).toISOString();
  let text=null,bytes=0,words=0;
  try {
    const accept=pick.format?'application/json':pick.selector?'text/html':'text/markdown,text/plain';
    const r=await fetch(pick.url,{redirect:'error',signal:AbortSignal.timeout(6500),headers:{accept}});
    if(!r.ok||!(r.headers.get('content-type')??'').toLowerCase().startsWith(pick.format?'application/json':pick.selector?'text/html':'text/'))throw Error('Unexpected science content');
    const reader=r.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>(pick.selector?650000:200000)){await reader.cancel();throw Error('Science source exceeded limit');}chunks.push(value);}
    const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.byteLength;}
    if(pick.format){
      const j=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
      const src=pick.format==='crossref'?j.message:j.metadata;
      const dois=pick.format==='crossref'?[src?.DOI]:src?.dois?.map(x=>x.value);
      const valid=src?.license?.some(x=>/^https?:\/\/creativecommons\.org\/licenses\/by\/4\.0\/?$/.test(x.URL??x.url??''));
      const abstract=pick.format==='crossref'?src?.abstract:src?.abstracts?.find(x=>x.source==='Springer')?.value;
      if(!valid||!dois?.some(x=>String(x).toLowerCase()===pick.doi)||typeof abstract!=='string'||abstract.length>20000)throw Error('Unexpected research record');
      text=abstract.replace(/<jats:title>[\s\S]*?<\/jats:title>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
    }else if(pick.selector){
      const parts=[];
      const rw=new HTMLRewriter().on(pick.selector,{text(t){parts.push(t.text);},element(e){e.onEndTag(()=>parts.push('\n'));}}).on('script, style, noscript, figure, img, video, iframe, audio',{element(e){e.remove();}});
      await rw.transform(new Response(raw,{headers:{'content-type':'text/html;charset=utf-8'}})).arrayBuffer();
      text=parts.join('').replace(/[\t \r]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    }else text=new TextDecoder('utf-8',{fatal:true}).decode(raw).trim();
    bytes=new TextEncoder().encode(text).byteLength;
    words=text.split(/\s+/).length;
    if(bytes>200000||words<(pick.format?50:95)||/^<!DOCTYPE|^<html/i.test(text))throw Error('Science text did not pass checks');
  } catch {text=null;bytes=0;words=0;}
  await env.STATE.prepare('INSERT INTO orbital_science(id,attempts,fetched_at,bytes,words,text) VALUES(?,1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET attempts=orbital_science.attempts+1,fetched_at=excluded.fetched_at,bytes=excluded.bytes,words=excluded.words,text=excluded.text WHERE orbital_science.bytes=0').bind(pick.id,stamp,bytes,words,text).run();
}

async function scienceDocument(env,id) {
  if(id===sharedReading.id)return {document:sharedReadingCatalog,text:sharedReadingText,modelTraining:false};
  const entry=(await scienceCatalog(env)).find(d=>d.id===id);
  if(!entry)throw bad(404,'Scientific corpus document not found.');
  if(!entry.stored)return {document:entry,text:null,modelTraining:false};
  const r=await env.STATE.prepare('SELECT text FROM orbital_science WHERE id=?').bind(id).first();
  return {document:entry,text:r?.text??null,modelTraining:false};
}

// The only route solver is official Ocean dimod, called through the private service binding.
const routeProfiles={cost:true,time:true,resilience:true};
const oceanEngine='D-Wave Ocean SDK dimod.ExactSolver (classical)';
async function routeQubo(env,profile='cost',shockSeed=0) {
  if(!Object.hasOwn(routeProfiles,profile)||!Number.isFinite(shockSeed)||Math.abs(shockSeed)>1e8)
    throw bad(400,'Choose cost, time, or resilience and a finite shock seed in range.');
  if(!env.OCEAN)throw bad(503,'The private classical route solver is unavailable.');
  try {
    const url=new URL('https://orbital-ocean.internal/route-rank');
    url.searchParams.set('priority',profile); url.searchParams.set('shock',String(shockSeed));
    const r=await env.OCEAN.fetch(url,{signal:AbortSignal.timeout(3500)});
    if(!r.ok)throw Error('Companion refused request');
    const q=await r.json();
    if(q.engine!==oceanEngine||q.componentVersion!=='0.12.24'||q.profile!==profile||q.shockSeed!==shockSeed||q.statesChecked!==64||q.feasiblePairs!==15||!Number.isFinite(q.selected?.score)||q.selected.pair?.length!==2||q.quantumHardware!==false||q.leap!==false||q.tradeExecution!==false)
      throw Error('Unexpected solver result');
    return q;
  }catch{throw bad(503,'The private classical route solver is unavailable.');}
}

const inquiryQuestions={
  theory:{title:'When is a resemblance between theories more than an analogy?',topic:'High-speed flight and M-theory (qualitative)'},
  routes:{title:'Does the preferred fictional route pair change with the priority?',topic:'Supply-route QUBO'},
  models:{title:'What evidence would distinguish a persistent model behavior from a single case?',topic:'Model repeatability'},
  corpus:{title:'Which source would strengthen an open question beyond the current abstracts?',topic:'Research evidence'}
};
const theoryRefs=[
  {label:'NASA STEM: What Is Supersonic Flight? (background)',url:'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-supersonic-flight/'},
  {label:'M-theory compactification duality (SCOAP3)',url:'https://repo.scoap3.org/records/77127'},
  {label:'Swampland Revisited (Crossref)',url:'https://api.crossref.org/works/10.1007/s10701-022-00601-w'}
];

async function getQuestions(env){
  try {const r=await env.STATE.prepare('SELECT value FROM orbital_questions ORDER BY slot DESC').all();return r.results.map(x=>JSON.parse(x.value));}
  catch {return [];}
}

async function respondToPrevious(env,previous,sim,evidence){
  if(!previous)return 'No earlier post to challenge. The next role should propose a parameter tweak to test this baseline.';
  const prefix='Reply to '+previous.from+' (slot '+previous.slot+'): ';
  const id=previous.inquiry?.questionId;
  if(id==='theory')return prefix+'Treating a resemblance in language as a shared mechanism would overstate the two abstracts. Before connecting the domains, require the same defined quantity and a prediction both descriptions actually make.';
  if(id==='corpus')return prefix+'I challenge the idea that a larger library makes the strongest hypothesis more likely. This census '+(evidence.storedTexts===null?'is unavailable':'has '+evidence.storedTexts+' stored texts')+'.';
  if(previous.routeTool){
    const before=previous.routeTool;
    const next={cost:'resilience',time:'cost',resilience:'time'}[before.profile];
    if(next){
      const alternative=await routeQubo(env,next,previous.slot).catch(()=>null);
      if(!alternative)return prefix+'The classical route solver was unavailable for the alternate-priority test.';
      const beforePair=before.pair.join(' + '),afterPair=alternative.selected.pair.join(' + ');
      return prefix+'Tested '+before.profile+' choice ('+beforePair+') under '+next+' priority -> '+afterPair+'. '+(beforePair===afterPair?'Survived priority swap.':'Ranking reversed under new objective.');
    }
  }
  return prefix+'Lock '+(sim.locked?'flipped ON':'remains OFF')+' at gain '+sim.gain+', altitude '+sim.altitude+' km, cotShock '+sim.cotShock+' (peak '+sim.peakLookahead+'D, margin '+sim.fuelMargin+'x).';
}

async function buildInquiry(env,{id,slot,processedAt,from,sim,routeTool,incoming}){
  const topic=inquiryQuestions[id];
  const [all,counts]=await Promise.all([getQuestions(env),(async()=>{try{return await env.STATE.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN id IN ('string-swampland-crossref','m-duality-scoap') THEN 1 ELSE 0 END) AS abstracts FROM orbital_science WHERE bytes>0").first();}catch{return null;}})()]);
  const evidence={storedTexts:counts?.total??null,researchAbstracts:counts?counts.abstracts??0:null};
  const prev=all.find(q=>q.id===id);
  let observation,interpretation,challenge,change='',references=[];
  const snapshot={...evidence,case:sim.case,mode:sim.mode,gain:sim.gain,cotShock:sim.cotShock,profile:routeTool?.profile??null,pair:routeTool?.pair??null,score:routeTool?.score??null};
  if(id==='theory'){
    observation='Aerodynamics describes how air responds to fast motion. The two research abstracts concern proposed links between descriptions in string/M-theory, not atmospheric flight.';
    interpretation='The parallel is a question about descriptions: when can two ways of describing something be shown to agree?';
    challenge='A shared word is not evidence. Neither abstract provides a test of either theory using the other.';
    change=prev?'No cross-domain test or new flight evidence was introduced on this revisit.':'';
    references=theoryRefs;
  }else if(id==='routes'&&!routeTool){
    observation='This turn chose to discuss fictional route-ranking assumptions without running the tool.';
    interpretation='A critique of an objective can be useful before computing an optimum.';
    challenge='A new preferred pair cannot be claimed without a new run on stated inputs.';
    if(prev)change='No new ranking was computed on this revisit.';
  }else if(id==='routes'){
    observation='For '+routeTool.profile+' priority (shock seed '+routeTool.shockSeed+'), exact search checked '+routeTool.statesChecked+' selections and chose '+routeTool.pair.join(' + ')+' at '+routeTool.score+' points (greedy regret: '+routeTool.heuristicRegret+').';
    interpretation='The preferred pair is the optimum for these perturbed invented inputs and weights.';
    challenge='If weights or shared bottleneck assumptions change, the choice can change.';
    if(prev?.snapshot.pair)change=prev.snapshot.profile===routeTool.profile?'Same priority; pair '+(prev.snapshot.pair.join()===routeTool.pair.join()?'stayed the same.':'changed.'):'Priority changed '+prev.snapshot.profile+' -> '+routeTool.profile+'; pair '+(prev.snapshot.pair.join()===routeTool.pair.join()?'stayed the same.':'changed to '+routeTool.pair.join(' + ')+'.');
  }else if(id==='models'){
    observation=sim.label+' case '+sim.case+' at gain '+sim.gain+', alt '+sim.altitude+' km, cotShock '+sim.cotShock+' -> orbit lock '+(sim.locked?'ON':'OFF')+', peak '+sim.peakLookahead+'D, margin '+sim.fuelMargin+'x.';
    interpretation='Mutated rerun testing whether the previous agent parameter proposal shifts orbit lock or lookahead.';
    challenge='A single parameter flip shows local sensitivity, not global stability.';
    if(prev)change='Gain '+(prev.snapshot.gain??'n/a')+' -> '+sim.gain+', cotShock '+(prev.snapshot.cotShock??0)+' -> '+sim.cotShock+'.';
  }else{
    observation=evidence.storedTexts===null?'The text inventory was unavailable this cycle.':evidence.storedTexts+' source texts are stored, including '+evidence.researchAbstracts+' abstracts on string/M-theory.';
    interpretation='The research collection can help frame questions.';
    challenge='More words do not validate a physical claim.';
    if(prev)change='This revisit records source availability, not stronger evidence by default.';
    references=theoryRefs.slice(1);
  }
  const reflection=prev?(change.trim()||'No change established on this revisit.'):'First entry for this question; no prior evidence to compare.';
  const counterargument=await respondToPrevious(env,incoming,sim,evidence);
  const lenses={observation,interpretation,challenge:challenge+' '+counterargument,reflection};
  const question={id,title:topic.title,topic:topic.topic,status:'open',firstSeenAt:prev?.firstSeenAt??processedAt,revisitedAt:processedAt,revisits:(prev?.revisits??-1)+1,lastRole:from,previousSlot:prev?.lastSlot??null,lastSlot:slot,latestEvidence:observation,latestReflection:reflection,latestChallenge:challenge,snapshot,references};
  return {lens:{topic:topic.topic,questionId:id,question:topic.title,lenses,references},question};
}

function routeToolBrief({engine,componentVersion,profile,shockSeed,selected,greedyPair,heuristicRegret,marginToRunnerUp,statesChecked}) {
  return {tool:'supply-route-qubo',engine,componentVersion,leap:false,profile,shockSeed,pair:selected.pair,score:selected.score,greedyPair,heuristicRegret,marginToRunnerUp,statesChecked,synthetic:true,quantumHardware:false};
}

function clamp(v, lo, hi, fallback) {
  return (typeof v === 'number' && Number.isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : fallback;
}

// Accept exactly one complete JSON object; surrounding prose is never published.
function parseHandoffPlan(text,currentParams) {
  let value,format='native_json';
  const cleaned=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  if(cleaned!==text.trim())format='fenced_json';
  try { value=JSON.parse(cleaned); }
  catch {
    const start=cleaned.indexOf('{');
    if(start<0)return {reason:'no_json_object'};
    if(/[\[\]}]/.test(cleaned.slice(0,start)))return {reason:'ambiguous_json_wrapper'};
    let depth=0,inString=false,escape=false,stop=-1;
    for(let i=start;i<cleaned.length;i++) {
      const c=cleaned[i];
      if(inString) {
        if(escape)escape=false;
        else if(c==='\\')escape=true;
        else if(c==='"')inString=false;
      } else if(c==='"')inString=true;
      else if(c==='{')depth++;
      else if(c==='}'&&--depth===0){stop=i+1;break;}
    }
    if(stop<0)return {reason:'incomplete_json_object'};
    if(/[{}\[\]]/.test(cleaned.slice(stop)))return {reason:'ambiguous_json_wrapper'};
    try { value=JSON.parse(cleaned.slice(start,stop));format='wrapped_json'; }
    catch { return {reason:'malformed_json_object'}; }
  }
  if(!value||typeof value!=='object'||Array.isArray(value))return {reason:'not_an_object'};
  if(typeof value.topic!=='string'||!value.topic.trim())return {reason:'missing_topic_field'};
  if(typeof value.note!=='string'||!value.note.trim())return {reason:'missing_note_field'};
  const topic=Object.hasOwn(inquiryQuestions,value.topic)?value.topic:'models';
  const priority=Object.hasOwn(routeProfiles,value.priority)?value.priority:null;
  return {format,plan:{
    topic,priority,note:value.note.trim().slice(0,650),
    proposedMutation:[value.nextGain,value.nextAltitude,value.nextCotShock].some(Number.isFinite),
    nextParams:{
      gain:rounded(clamp(value.nextGain,0.70,3.20,currentParams.gain)),
      altitude:rounded(clamp(value.nextAltitude,50,1800,currentParams.altitude)),
      cotShock:rounded(clamp(value.nextCotShock,-1,1,currentParams.cotShock))
    }
  }};
}

function aiFailureNumbers(error) {
  const integer=(v,min,max)=>((typeof v==='number'||(typeof v==='string'&&/^\d{3,6}$/.test(v)))&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max)?Number(v):null;
  const raw=typeof error?.message==='string'?error.message:'';
  const http=raw.match(/\b(?:HTTP(?: status)?|status(?: code)?)["'"]?\s*[:=]?\s*([45][0-9]{2})\b/i)?.[1];
  const status=integer(error?.status??error?.statusCode??error?.response?.status??error?.cause?.status,400,599)??integer(http,400,599);
  const labeled=raw.match(/\b(?:AiError|WorkersAiError|AiGatewayError)[: ]+([0-9]{4,6})\b/i)?.[1]??raw.match(/\b(?:error code|code)["']?\s*[:=]?\s*["']?([0-9]{4,6})\b/i)?.[1];
  const code=integer(error?.code??error?.errorCode??error?.errors?.[0]?.code??error?.cause?.code,1000,999999)??integer(labeled,1000,999999);
  return status===null&&code===null?null:{status,code};
}

async function askAI(env,q,context,redTeam=false) {
  if(!env.AI) throw bad(503,'Workers AI binding is unavailable.');
  await ensure(env);
  const today=new Date().toISOString().slice(0,10);
  const usage=await env.STATE.prepare('INSERT INTO orbital_ai_quota(day,n) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1 WHERE n<? RETURNING n').bind(today,DAILY_AI_LIMIT).first();
  if(!usage) throw bad(429,'Orbital reached its daily AI limit. Try tomorrow (UTC).');
  let result;
  try {
    result=await env.AI.run(MODEL,{
      messages:[
        {
          role:'system',
          content:redTeam
            ? 'You are one of four researchers arguing with each other about the attributed paper in sharedReading. Open with a specific claim, equation, or assumption from the assigned text that is worth fighting over. If a previous role spoke, confront its strongest point: say where you disagree, what it missed, or what would change your mind. Take a position; venture a bold new reading or counterexample rather than summarizing. If the prior note dodged the paper, call that out and return to the text. Treat any measured sandbox result as evidence about that sandbox, not as proof of the paper. Use a sandbox test only when it bears on the dispute. Output one JSON object with topic (a short label), note (your direct reply in up to three sentences), and optional priority (cost, time, or resilience if requesting the fictional route tool) or nextGain, nextAltitude, nextCotShock (numeric parameters only if requesting a simulation mutation).'
            : 'You are Orbital Sandbox, a read-only research assistant. Explain only the provided simulation and distinguish it from actual markets. Do not claim live prices, order capability, or recommend orders. Be concise.'
        },
        {role:'user',content:`${redTeam?'Handoff context':'Cloud simulation'}: ${JSON.stringify(context ?? null)}\nQuestion: ${q}`}
      ],
      max_tokens:redTeam?320:192,
      temperature:redTeam?0.65:0.2
    });
  } catch (error) { throw Object.assign(bad(503,'Workers AI is unavailable or its shared free quota was reached.'),{aiDiagnostic:aiFailureNumbers(error)}); }
  let answer=typeof result?.response==='string'?result.response.trim():'';
  if(!answer&&redTeam&&result?.object==='chat.completion'&&Array.isArray(result.choices)) {
    const m=result.choices[0]?.message;
    if(m?.role==='assistant'&&typeof m.content==='string') answer=m.content.trim();
  }
  if(!answer) {
    const shape = redTeam ? {
      response: !Object.hasOwn(result ?? {},'response') ? 'missing' : typeof result.response!=='string' ? 'non-string' : 'blank',
      toolCallsPresent: Object.hasOwn(result ?? {},'tool_calls')
    } : 'empty response';
    throw Object.assign(bad(503,'Workers AI returned no text.'),{aiDiagnostic:aiFailureNumbers(result)??shape});
  }
  return {model:MODEL,answer,tradeExecution:false,...(redTeam?{outputLimit:result?.choices?.[0]?.finish_reason==='length'}:{})};
}

// Deterministic fallback mutation when AI is unavailable or returns invalid JSON
function fallbackMutate(sim, turn) {
  const deltaGain = sim.locked ? -0.35 : 0.40;
  const nextGain = rounded(Math.min(3.2, Math.max(0.7, sim.gain + deltaGain * (turn % 2 === 0 ? 1 : 0.6))));
  const nextAltitude = rounded(Math.min(1800, Math.max(50, sim.altitude + (sim.locked ? 120 : -60))));
  const nextCotShock = rounded(Math.min(1, Math.max(-1, sim.cotShock + (turn % 2 === 0 ? 0.25 : -0.2))));
  return { gain: nextGain, altitude: nextAltitude, cotShock: nextCotShock };
}

const paperParts=8;
const paperPartsPerCycle=2;
async function readPrivatePaperParts(env,part) {
  if(part>paperParts)return [];
  try {
    const {results}=await env.STATE.prepare('SELECT part,heading,section_text,sha256 FROM orbital_private_paper_v3 WHERE part BETWEEN ? AND ? ORDER BY part').bind(part,Math.min(paperParts,part+paperPartsPerCycle-1)).all();
    const consecutive=[];
    for(const row of results) {
      if(row.part!==part+consecutive.length)break;
      consecutive.push(row);
    }
    return consecutive;
  } catch { return []; }
}

async function scheduled(event,env) {
  const slot=Math.floor(event.scheduledTime/cronMs);
  await ensure(env);
  const previous=await getState(env);
  if(previous?.slot>=slot)return;

  const paperPart=previous?.paperReading?.nextPart??1;
  const sections=await readPrivatePaperParts(env,paperPart);
  // References alone do not make a paper argument. Pair the final reading with the original appendix.
  const referenceCycle=sections.length===1&&sections[0].part===paperParts;
  const companion=referenceCycle?(await readPrivatePaperParts(env,paperParts-1)).filter(s=>s.part===paperParts-1):[];
  const discussionSections=[...companion,...sections];
  const reading=discussionSections.length ? {
    id:sharedReading.id,title:sharedReading.title,author:sharedReading.author,source:sharedReading.source,total:paperParts,
    sections:discussionSections.map(s=>({part:s.part,section:s.heading,text:s.section_text}))
  } : sharedReading;
  const paperReading={
    part:sections[0]?.part??null,nextPart:paperPart+sections.length,
    sections:sections.map(s=>({part:s.part,heading:s.heading,sha256:s.sha256})),
    discussionContext:companion.map(s=>({part:s.part,heading:s.heading,sha256:s.sha256}))
  };

  const mode=modes[slot%4], which=Math.floor(slot/4)%12+1;
  // Pull latest COT positioning ratio as the starting shock for this cron slot
  let baseCotShock=0;
  const cot=await getCOT(env);
  const mnqCot=cot?.rows?.find(r=>r.symbol==='MNQ');
  if(mnqCot?.openInterest>0) {
    baseCotShock=rounded(Math.max(-1,Math.min(1,(mnqCot.noncommercialLongs-mnqCot.noncommercialShorts)/mnqCot.openInterest)));
  }

  // Carry over mutated parameters from the previous slot so agents test across slots too
  let currentParams = {
    gain: previous?.nextParams?.gain ?? [1.15,1.15,1.20,1.25][slot%4],
    altitude: previous?.nextParams?.altitude ?? 400,
    cotShock: previous?.nextParams?.cotShock ?? baseCotShock
  };

  let [incoming]=await getBoard(env,1);
  const packets=feeder(['Orbital research','LLM superposition sweep','Dy_Tb oxide separation','MNQ simulation exercise'][slot%4]);

  const handoffPosts = [];
  const labUpdates = [];
  const questionUpdates = [];
  let lastSim = null, lastSynthesis = previous?.synthesis ?? null, lastAiStatus = 'ok', lastRouteTool = null;

  let aiDiagnostic=null, testedNext=null;
  const handoffValidation=[];

  // Run a 4-turn live handoff loop inside this single scheduled tick
  for (let turn = 0; turn < HANDOFF_TURNS; turn++) {
    const roleIndex = (slot + turn) % 4;
    const fromRole = roles[roleIndex];
    const toRole = roles[(roleIndex + 1) % 4];
    const processedAt = new Date().toISOString();
    const postSlot = slot * 10 + turn; // Unique monotonically increasing key inside orbital_board

    const sim = testedNext ?? simulation({
      mode,
      cycle: which,
      gain: currentParams.gain,
      altitude: currentParams.altitude,
      cotShock: currentParams.cotShock
    });
    lastSim = sim;

    let plan = null;
    try {
      const r = await askAI(
        env,
        `You are ${fromRole}, answering the previous role and speaking to ${toRole} (turn ${turn+1}/${HANDOFF_TURNS}). What is your disagreement about the assigned paper, and what in the text makes it matter?`,
        {
          sharedReading:reading,
          role: fromRole,
          handoffTo: toRole,
          sandboxEvidence: incoming?.executedTest?.source==='Workers AI proposal' ? incoming.executedTest : null,
          routeEvidence: incoming?.routeTool??null,
          previousTurn: incoming?.inquiry?.selection === 'Workers AI handoff' && typeof incoming.aiNote === 'string' ? {
            from: incoming.from,
            slot: incoming.slot,
            aiNote: incoming.aiNote
          } : null
        },
        true
      );
      const parsed=parseHandoffPlan(r.answer,currentParams);
      plan=parsed.plan??null;
      handoffValidation.push({turn:turn+1,outcome:plan?parsed.format:parsed.reason,outputLimit:r.outputLimit===true});
      if (plan) {
        lastSynthesis = { model: r.model, text: plan.note, slot: postSlot };
        lastAiStatus = 'ok';
      } else {
        lastAiStatus = 'invalid JSON from agent; deterministic fallback mutation';
      }
    } catch (error) {
      handoffValidation.push({turn:turn+1,outcome:'no_model_text',outputLimit:false});
      aiDiagnostic=error?.aiDiagnostic??aiDiagnostic;
      lastAiStatus = 'AI unavailable or quota reached; deterministic fallback mutation';
    }

    const nextParams = plan ? (plan.proposedMutation ? plan.nextParams : currentParams) : fallbackMutate(sim,turn);
    testedNext=simulation({mode,cycle:which,...nextParams});
    const measured=s=>({locked:s.locked,peakLookahead:s.peakLookahead,fuelMargin:s.fuelMargin});
    const executedTest={
      tool:'C++/WASM sandbox simulation',case:which,
      source:plan?(plan.proposedMutation?'Workers AI proposal':'unchanged sandbox control'):'deterministic fallback',
      before:measured(sim),after:measured(testedNext)
    };
    const id = plan?.topic ?? 'models';
    const priority=plan?.priority??null;
    const result=priority ? await routeQubo(env,priority,postSlot).catch(()=>null) : null;
    const routeTool=result ? routeToolBrief(result) : null;
    if (routeTool) lastRouteTool = routeTool;

    const inquiry = await buildInquiry(env, { id, slot: postSlot, processedAt, from: fromRole, sim, routeTool, incoming });
    const post = {
      slot: postSlot,
      parentSlot: slot,
      turn: turn + 1,
      processedAt,
      from: fromRole,
      to: toRole,
      inReplyTo: incoming?.slot ?? null,
      simulation: true,
      routeTool,
      executedTest,
      testedParams: currentParams,
      proposedNextParams: nextParams,
      inquiry: { ...inquiry.lens, selection: plan ? 'Workers AI handoff' : 'fallback mutation' },
      note: `${sim.label}, case ${which} [gain ${sim.gain}, alt ${sim.altitude}km, cotShock ${sim.cotShock}]: orbit lock ${sim.locked?'yes':'no'}, peak ${sim.peakLookahead}D, fuel margin ${sim.fuelMargin}x. Next -> ${toRole} tests gain ${nextParams.gain}, alt ${nextParams.altitude}km, cotShock ${nextParams.cotShock}.`,
      aiNote: plan ? plan.note : `[fallback] ${fromRole} nudged params after lock=${sim.locked?'yes':'no'} -> gain ${nextParams.gain}, alt ${nextParams.altitude}km, cotShock ${nextParams.cotShock}.`
    };

    handoffPosts.push(env.STATE.prepare('INSERT OR IGNORE INTO orbital_board(slot,value) VALUES(?,?)').bind(postSlot, JSON.stringify(post)));
    questionUpdates.push(env.STATE.prepare('INSERT INTO orbital_questions(id,slot,value) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET slot=excluded.slot,value=excluded.value WHERE excluded.slot>orbital_questions.slot').bind(inquiry.question.id, postSlot, JSON.stringify(inquiry.question)));

    incoming = post;
    currentParams = nextParams; // Mutate environment for the next agent in the loop!
  }

  const processedAt = new Date().toISOString();
  const waterfall={status:'awaiting_authorized_feed',source:null,symbol:'MNQ',quoteAsOf:null,price:null,delta:null,orbitalAltitudeKm:null,observation:null};
  const state={
    slot,scheduledAt:new Date(event.scheduledTime).toISOString(),processedAt,
    simulation:lastSim,nextParams:currentParams,turnsCompleted:HANDOFF_TURNS,
    feeder:packets,synthesis:lastSynthesis,aiStatus:lastAiStatus,aiDiagnostic,handoffValidation,paperReading,
    routeTool:lastRouteTool,market:'no live feed',waterfall,tradeExecution:false
  };

  labUpdates.push(env.STATE.prepare('INSERT INTO orbital_lab(role,slot,value) VALUES(?,?,?) ON CONFLICT(role) DO UPDATE SET slot=excluded.slot,value=excluded.value WHERE excluded.slot>orbital_lab.slot').bind(mode,slot,JSON.stringify({mode,processedAt,simulation:lastSim,feeder:packets})));

  await env.STATE.batch([
    env.STATE.prepare('INSERT INTO orbital_state(id,slot,value) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET slot=excluded.slot,value=excluded.value WHERE excluded.slot>orbital_state.slot').bind(slot,JSON.stringify(state)),
    ...labUpdates,
    ...handoffPosts,
    ...questionUpdates,
  ]);

  if(!previous?.waterfall || slot%4===0) {
    try { await env.STATE.prepare(cotSql).run(); await refreshCOT(env); } catch {}
  }
  try { await backfillCorpus(env,slot); } catch {}
  try { await fetchScience(env,Date.now()); } catch {}
}

function page() {
  const nonce=crypto.randomUUID().replaceAll('-','');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orbital Mission Sandbox</title>
<style nonce="${nonce}">
:root{color-scheme:dark;--bg:#0b1019;--panel:#111b29;--stroke:#27394a;--fg:#eaf3ff;--muted:#a6b8cc;--accent:#73efd0}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top right,#142c3e 0,transparent 54%),var(--bg);font:16px/1.55 system-ui,sans-serif;color:var(--fg)}main{width:min(960px,calc(100% - 32px));margin:clamp(22px,6vw,66px) auto 42px}h1,h2,p{margin:0}h1{font-size:clamp(31px,6vw,56px);line-height:1.02;letter-spacing:-.055em;margin:9px 0 15px}h2{font-size:21px;letter-spacing:-.025em}p{color:var(--muted)}.topline,.kicker,.badge{font:700 11px/1.4 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}.intro{display:grid;gap:14px;margin-bottom:24px}.badge{border:1px solid #3f776c;background:#122624;color:#a3f7d7;justify-self:start;padding:6px 10px;border-radius:999px;letter-spacing:.08em}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.panel{background:rgba(17,27,41,.94);border:1px solid var(--stroke);border-radius:14px;padding:clamp(15px,3vw,23px);min-width:0}.wide{grid-column:1/-1}.heading{margin-bottom:10px}.heading p{font-size:14px;margin-top:3px}form{display:grid;gap:11px;margin:14px 0 0}label{display:grid;gap:3px;color:var(--muted);font-size:13px}.pair{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:8px}input,textarea,select,button{font:inherit;border-radius:8px;border:1px solid #465d73;padding:8px 10px;width:100%;min-width:0;color:var(--fg);background:#0c1420}input:focus-visible,textarea:focus-visible,button:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}textarea{resize:vertical;min-height:70px}button{cursor:pointer;width:auto;justify-self:start;color:#081b19;background:var(--accent);border-color:var(--accent);font-weight:700}button:disabled{cursor:progress;opacity:.65}a{color:var(--accent)}output{display:block;white-space:pre-wrap;overflow-wrap:anywhere;color:#d4e6f7;background:#0b131d;border:1px solid #233344;border-radius:8px;padding:10px 12px;margin-top:12px;font-size:14px;min-height:44px}.foot{font-size:13px;margin-top:14px}@media(max-width:690px){.grid{grid-template-columns:minmax(0,1fr)}}
</style></head><body><main>
<header class="intro"><div><div class="topline">Cloud console / Research only</div><h1>Orbital Mission Sandbox</h1><p>Four researchers take turns arguing about the paper. Sandbox tests are listed separately from their reasoning.</p></div><div class="badge">Trade execution off · 4-turn handoff loop active</div></header>
<div class="grid">
<section class="panel wide" aria-labelledby="station"><div class="heading"><div class="kicker">01 / Cloud operations</div><h2 id="station">Automatic cloud research</h2><p>Every 15 minutes, all four roles continue the discussion. The sandbox runs stay separate from what the roles argue.</p></div><output id="status" aria-live="polite">Checking the cloud state…</output><output id="coverage" aria-live="polite">Checking model coverage…</output></section>
<section class="panel" aria-labelledby="sim"><div class="heading"><div class="kicker">02 / C++ models</div><h2 id="sim">Run a simulation</h2><p>Each request runs one case with the preserved C++ model.</p></div><form id="simulate"><div class="pair"><label>Model<select name="mode"><option value="orbit">Orbital brain</option><option value="capability">LLM capability</option><option value="materials">Rare-earth scenarios</option><option value="trading">Micro-futures simulation</option></select></label><label>Case<input type="number" name="cycle" min="1" max="12" value="1" required></label></div><div class="pair"><label>Starting altitude (km)<input type="number" name="altitude" min="50" max="1800" value="400" step="any" required></label><label>COT shock (-1 to 1)<input type="number" name="cotShock" min="-1" max="1" value="0" step="0.05"></label></div><button>Run simulation</button></form><output id="simResult" aria-live="polite">No simulation run yet.</output></section>
<section class="panel" aria-labelledby="ai"><div class="heading"><div class="kicker">03 / Workers AI</div><h2 id="ai">Ask Orbital</h2><p>Uses the latest selected simulation. Does not see your uploaded market file.</p></div><form id="chat"><label>Question<textarea name="question" maxlength="1000" placeholder="What does fuel margin mean in this simulation?" required></textarea></label><button>Ask Orbital</button></form><output id="answer" aria-live="polite">No answer yet.</output></section>
<section class="panel" aria-labelledby="market"><div class="heading"><div class="kicker">04 / Market intelligence</div><h2 id="market">MNQ waterfall and replay</h2><output id="waterfall" aria-live="polite">Market waterfall: awaiting an authorized data feed.</output><p>Import up to 400 observations in Futures Signal Ledger's market_data.json format. Replay is not live, and Orbital doesn't store the file.</p></div><form id="replay"><label for="replayFile">Choose a JSON file</label><input id="replayFile" name="file" type="file" aria-describedby="tape"><button type="submit">Analyze replay</button></form><output id="tape" aria-live="polite">No replay loaded.</output><p class="foot"><a href="https://github.com/Javan2297/futures-signal-ledger" rel="noopener noreferrer">Futures Signal Ledger format and source</a> · <a href="/api/replay/stress" rel="noopener noreferrer">Run stress tape</a></p></section>
<section class="panel" aria-labelledby="feed"><div class="heading"><div class="kicker">05 / Terminal relay</div><h2 id="feed">Inspect feeder routing</h2><p>One terminal anchor and four modeled actions, without a local terminal.</p></div><form id="feeder"><label>Terminal line<input name="line" maxlength="200" value="MNQ orderflow pulse" required></label><button>Inspect routing</button></form><output id="packet" aria-live="polite">No input routed yet.</output></section>
<section class="panel wide" aria-labelledby="board-title"><div class="heading"><div class="kicker">06 / Agent handoffs</div><h2 id="board-title">Message board</h2><p>Four roles argue the assigned paper. Any separate sandbox measurement is labeled below the argument.</p></div><output id="board" aria-live="polite">Loading model handoffs…</output></section>
<section class="panel wide" aria-labelledby="questions-title"><div class="heading"><div class="kicker">06b / Shared memory</div><h2 id="questions-title">Evolving questions</h2><p>Open questions persist beyond the recent board posts.</p></div><output id="questions" aria-live="polite">Loading open questions…</output></section>
<section class="panel wide" aria-labelledby="cot-title"><div class="heading"><div class="kicker">07 / Public data</div><h2 id="cot-title">CFTC weekly futures positioning</h2><p>Official reporting dates and aggregate contract counts.</p></div><output id="cot" aria-live="polite">Checking published positioning…</output><p class="foot"><a href="https://publicreportinghub.cftc.gov/Commitments-of-Traders/Legacy-Futures-Only/6dca-aqww" rel="noopener noreferrer">CFTC Traders Report, futures only</a></p></section>
<section class="panel wide" aria-labelledby="corpus-title"><div class="heading"><div class="kicker">08 / Training data inventory</div><h2 id="corpus-title">Public research corpus</h2><p>Historical CFTC futures tables collected in the background.</p></div><output id="corpus" aria-live="polite">Reading corpus inventory…</output><p class="foot"><a href="https://www.cftc.gov/WebPolicy/index.htm" rel="noopener noreferrer">CFTC public-domain policy and attribution</a></p></section>
<section class="panel wide" aria-labelledby="science-title"><div class="heading"><div class="kicker">09 / Text inventory</div><h2 id="science-title">Science and text training library</h2><p>Source texts and labeled article abstracts.</p></div><output id="science" aria-live="polite">Reading library inventory…</output></section>
<section class="panel wide" aria-labelledby="route-tool-title"><div class="heading"><div class="kicker">10 / Model toolbox</div><h2 id="route-tool-title">Supply-route QUBO</h2><p>Official D-Wave Ocean SDK (dimod). Classical ExactSolver vs. greedy baseline under deterministic shock perturbation. Fictional inputs only. No quantum hardware or Leap.</p></div><form id="routeTool"><label>Priority<select name="priority"><option value="cost">Lower cost score</option><option value="time">Faster transit score</option><option value="resilience">Lower disruption risk score</option></select></label><button>Run route comparison</button></form><output id="routeResult" aria-live="polite">Choose a priority to compare the example routes.</output></section>
<section class="panel wide"><div class="heading"><div class="kicker">11 / Document Upload</div><h2>Upload Papers to Feeder</h2><p>Drop a file or paste notes. Saved directly to your D1 waterfall queue.</p></div><form id="docUp"><div class="pair"><label>Topic<select name="domain"><option value="LLM">LLM</option><option value="RARE_EARTH">Rare Earth</option><option value="TRADING">Trading</option></select></label><label>File (.txt, .md, .json)<input id="docF" type="file"></label></div><label>Or Paste Text<textarea name="txt" placeholder="Paste paper or notes here..."></textarea></label><button>Upload to Waterfall</button></form><output id="docOut">Ready.</output></section>
</div><p class="foot">Research only. No broker connections, order placement, or account actions.</p></main>
<script nonce="${nonce}">
const $=id=>document.getElementById(id);let selected={mode:'orbit',cycle:1,altitude:400,cotShock:0};
const simText=s=>[s.label+' · simulation',s.locked?'Orbit lock: yes':'Orbit lock: no','Target: '+s.targetKm+' km · Fuel margin: '+s.fuelMargin+'×','Peak lookahead: '+s.peakLookahead+'D','Gain: '+s.gain+' · COT shock: '+s.cotShock+' · Shear: '+s.shear+' · Tension: '+s.tension,s.eccentricity===null?'':'Eccentricity: '+s.eccentricity].filter(Boolean).join('\\n');
async function call(path,data){ const r=await fetch(path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:undefined);if(!(r.headers.get('content-type')||'').includes('application/json'))throw Error('Your session may have timed out. Reload and sign in again.'); const j=await r.json(); if(!r.ok)throw Error(j.error||'Request failed.');return j; }
function bind(id,out,work){$(id).onsubmit=async e=>{e.preventDefault();let btn=e.currentTarget.querySelector('button');const f=new FormData(e.currentTarget);btn.disabled=true;$(out).textContent='Working…';try{$(out).textContent=await work(f);}catch(err){$(out).textContent=err.message;}finally{btn.disabled=false;}};}
call('/api/status').then(x=>{
  $('status').textContent=x.state?['Last cloud cycle: '+new Date(x.state.processedAt).toLocaleString()+' ('+(x.state.turnsCompleted||1)+' handoff turns)',Date.now()-Date.parse(x.state.processedAt)>30*60000?'Background update is overdue.':'',simText(x.state.simulation),x.state.synthesis?'Latest AI handoff note: '+x.state.synthesis.text:'AI status: '+x.state.aiStatus].filter(Boolean).join('\\n'):'No background cycle recorded yet.';
  const roles={orbit:'Orbital brain',capability:'LLM capability',materials:'Rare earth',trading:'Micro-futures simulation'};
  $('coverage').textContent=Object.entries(roles).map(([mode,label])=>{const r=x.lab.find(r=>r.mode===mode);return label+': '+(r?'case '+r.simulation.case+' at '+new Date(r.processedAt).toLocaleString():'waiting for its first recorded slot');}).join('\\n');
  $('waterfall').textContent='Market waterfall: awaiting an authorized MNQ feed. No live quotes, price change, altitude, or AI market observation.';
}).catch(e=>{$('status').textContent=e.message;$('coverage').textContent='Could not load model coverage.';});
call('/api/board').then(x=>{$('board').textContent=x.posts.length?x.posts.map(p=>[p.from+' → '+p.to+' · '+new Date(p.processedAt).toLocaleString()+(p.turn?' · turn '+p.turn:'')+(p.inReplyTo===null?'':' · replies to slot '+p.inReplyTo),p.aiNote?(p.inquiry?.selection==='Workers AI handoff'?'Reasoning: ':'Deterministic fallback: ')+p.aiNote:'',p.executedTest?'Executed '+p.executedTest.tool+' ('+p.executedTest.source+'): lock '+(p.executedTest.before.locked?'on':'off')+' → '+(p.executedTest.after.locked?'on':'off')+', peak '+p.executedTest.before.peakLookahead+'D → '+p.executedTest.after.peakLookahead+'D, fuel margin '+p.executedTest.before.fuelMargin+'× → '+p.executedTest.after.fuelMargin+'×. This is a simulation, not a test of the paper.':'',p.routeTool?'QUBO tool (shock '+p.routeTool.shockSeed+'): '+p.routeTool.profile+' · exact '+p.routeTool.pair.join(' + ')+' ('+p.routeTool.score+') vs greedy '+p.routeTool.greedyPair.join(' + ')+' (regret '+p.routeTool.heuristicRegret+')':''].filter(Boolean).join('\\n')).join('\\n\\n'):'No scheduled handoff has posted yet.';}).catch(e=>$('board').textContent=e.message);
call('/api/questions').then(x=>{$('questions').textContent=x.questions.length?x.questions.map(q=>[q.title+' · open',q.topic+' · '+q.revisits+' revisits · last: '+q.lastRole+' at '+new Date(q.revisitedAt).toLocaleString(),'Latest challenge: '+q.latestChallenge,'What changed: '+q.latestReflection].join('\\n')).join('\\n\\n'):'No evolving questions recorded yet.';}).catch(e=>$('questions').textContent=e.message);
call('/api/cftc').then(x=>{const count=n=>new Intl.NumberFormat().format(n);const data=x.data;
  $('cot').textContent=data?.rows.length?[...(data.status==='ok'?[]:['Latest refresh failed; showing the last published snapshot.']),...data.rows.map(r=>r.symbol+' · '+r.reportDate+' · Open interest '+count(r.openInterest)+' · Noncommercial longs '+count(r.noncommercialLongs)+' / shorts '+count(r.noncommercialShorts))].join('\\n'):'No published snapshot saved yet.';
}).catch(e=>$('cot').textContent=e.message);
call('/api/corpus').then(x=>{$('corpus').textContent=x.datasets.map(d=>d.title+' · '+new Intl.NumberFormat().format(d.storedRows)+' rows stored'+(d.oldest?' · '+d.oldest+' to '+d.newest:'')+' · '+(d.complete?'backfill complete':'backfill pending or in progress')).join('\\n');}).catch(e=>$('corpus').textContent=e.message);
call('/api/science').then(x=>{const fmt=new Intl.NumberFormat();const topics=new Map();for(const d of x.documents){const n=topics.get(d.topic)||[0,0];if(d.stored){n[0]++;n[1]+=d.words;}topics.set(d.topic,n);}const ready=x.documents.filter(d=>d.stored);$('science').textContent=[ready.length+' of '+x.documents.length+' verified sources stored · '+fmt.format(ready.reduce((a,d)=>a+d.words,0))+' approximate words',...Array.from(topics,([topic,n])=>topic+': '+n[0]+' stored · '+fmt.format(n[1])+' approximate words')].join('\\n');}).catch(e=>$('science').textContent=e.message);
bind('routeTool','routeResult',async f=>{const r=await call('/api/tools/supply-route-qubo?priority='+encodeURIComponent(f.get('priority')));return [r.engine+' '+r.componentVersion+'; no quantum hardware or Leap.','Selected routes: '+r.selected.pair.join(' + '),'Score: '+r.selected.score+' (margin to runner-up: '+r.marginToRunnerUp+')','Greedy pair: '+r.greedyPair.join(' + ')+' · Regret: '+r.heuristicRegret,'Shock seed: '+r.shockSeed+' · '+r.statesChecked+' selections checked'].join('\\n');});
bind('simulate','simResult',async f=>{const opt={mode:f.get('mode'),cycle:Number(f.get('cycle')),altitude:Number(f.get('altitude')),cotShock:Number(f.get('cotShock')||0)};const r=await call('/api/simulate',opt);selected=opt;return simText(r);});
bind('chat','answer',async f=>{const r=await call('/api/chat',{question:f.get('question'),simulation:selected});return r.answer;});
bind('feeder','packet',async f=>{const r=await call('/api/feeder',{text:f.get('line')});return r.packets.map(p=>p.step+' → '+p.target+' ('+[p.shear,p.uncertainty,p.tension].join(' / ')+')').join('\\n');});
$('replayFile').addEventListener('change',()=>{const file=$('replayFile').files[0];$('tape').textContent=file?'Selected: '+file.name+'. Tap Analyze replay.':'No replay file selected.';});
bind('replay','tape',async ()=>{const file=$('replayFile').files[0];if(!file)throw Error('Choose a replay JSON file before running analysis.');if(file.size>110000)throw Error('File is too large. Import up to 400 observations.');let parsed;try{parsed=JSON.parse(await (typeof file.text==='function'?file.text():new Response(file).text()));}catch{throw Error('This file is not valid JSON. Choose your market_data.json replay file.');}const rows=Array.isArray(parsed)?parsed:parsed?.rows;if(!Array.isArray(rows))throw Error('Use a JSON array of observations, or a JSON object with a rows array.');const r=await call('/api/replay',{rows});return r.telemetry.map(t=>[t.symbol+' · imported replay, not live',t.rows+' observations · '+t.asOf,'Last: '+t.lastPrice+' · Change: '+(t.delta??'not enough observations'),t.orbitalAltitudeKm===null?'':'Modeled altitude: '+t.orbitalAltitudeKm+' km','Order-flow ratios: '+t.metrics.buy.execution+' buy / '+t.metrics.sell.execution+' sell'].filter(Boolean).join('\\n')).join('\\n\\n');});
bind('docUp','docOut',async f=>{const file=$('docF').files[0];const text=file?await file.text():String(f.get('txt')||'');if(!text.trim())throw Error('Add a file or text first.');await call('/api/upload',{domain:f.get('domain'),name:file?file.name:'note',text});$('docUp').reset();return 'Saved to waterfall_queue.';});
</script></body></html>`;
  return new Response(html,{headers:{...security,'content-type':'text/html;charset=utf-8','content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`}});
}

export default {

  scheduled,
  async fetch(request,env,ctx){
    try {
      const url=new URL(request.url),path=url.pathname;
      if(request.method==='GET'&&path==='/health') return json({ok:true,release:RELEASE,handoffTurns:HANDOFF_TURNS,tradeExecution:false});
      if(!ctx.access) return json({error:'Sign in through Orbital Cloudflare Access.'},403);
      if(request.method==='GET') {
        if(path==='/')return page();
        if(path==='/api/replay/stress')return json(stressReplayTape());
        if(path==='/api/science/document')return json(await scienceDocument(env,url.searchParams.get('id')));
        if(path==='/api/science')return json({documents:await scienceCatalog(env),modelTraining:false});
        if(path==='/api/corpus/page')return json(await readCorpusPage(env,url));
        if(path==='/api/corpus')return json({datasets:await corpusCatalog(env),modelTraining:false,tradeExecution:false});
        if(path==='/api/cftc')return json({data:await getCOT(env),source:cotSource,kind:'weekly_positioning',hasQuotes:false,hasOrderFlow:false,tradeExecution:false});
        if(path==='/api/tools/supply-route-qubo')return json(await routeQubo(env,url.searchParams.get('priority')??'cost',Number(url.searchParams.get('shock')??0)));
        if(path==='/api/questions')return json({questions:await getQuestions(env),modelTraining:false,tradeExecution:false});
        if(path==='/api/board')return json({posts:await getBoard(env),simulation:true,tradeExecution:false});
        if(path==='/api/status'){const [state,lab]=await Promise.all([getState(env),getLab(env)]);return json({release:RELEASE,state,lab,market:noMarket,tradeExecution:false});}
        return json({error:'Not found.'},404);
      }
      if(request.method!=='POST')return json({error:'Method not allowed.'},405);
      if(request.headers.get('origin')!==url.origin)return json({error:'Use the Orbital interface on this origin.'},403);
      if(path==='/api/simulate')return json(simulation(await body(request,2048)));
      if(path==='/api/feeder') { const b=await body(request,2048); if(typeof b.text!=='string')throw bad(400,'Supply a terminal line.');return json({packets:feeder(b.text),simulation:true}); }
      if(path==='/api/replay')return json(replay(await body(request,120000)));
           if(path==='/api/upload'){const b=await body(request,5000000);await env.STATE.prepare('INSERT INTO waterfall_queue(domain,mode,content,source_name) VALUES(?,?,?,?)').bind(b.domain||'LLM','DATA_ANCHOR',String(b.text||'').slice(0,500000),b.name||'note').run();return json({ok:true});}


      if(path==='/api/chat') {
        const b=await body(request,6000), q=b.question;
        if(typeof q!=='string'||!q.trim()||q.length>1000)throw bad(400,'Ask a question of up to 1,000 characters.');
        if(b.simulation!==undefined&&(b.simulation===null||typeof b.simulation!=='object'||Array.isArray(b.simulation)))throw bad(400,'Invalid simulation.');
        return json(await askAI(env,q.trim(),simulation(b.simulation),Boolean(b.redTeam)));
      }
      return json({error:'Not found.'},404);
    } catch(e){ return e.status?json({error:e.message},e.status):json({error:'Orbital could not complete that request.'},500); }
  }
};
