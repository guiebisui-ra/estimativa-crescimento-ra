import { useState, useMemo, useCallback, useEffect } from "react";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer
} from "recharts";

const MONTHS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const DAYS_IN_MONTH = [31,28,31,30,31,30,31,31,30,31,30,31];
const QUADS = [
  { label:"Q1", months:[0,1,2,3], name:"Jan–Abr" },
  { label:"Q2", months:[4,5,6,7], name:"Mai–Ago" },
  { label:"Q3", months:[8,9,10,11], name:"Set–Dez" },
];
const SQ_COLORS = {"Resolução B2C":"#06b6d4","Experiência B2C":"#22d3ee","Consulta":"#34d399","Growth B2C":"#10b981","RPB2C":"#06b6d4","EC":"#22d3ee","Outro":"#94a3b8"};
const STATUS_MAP = {
  planejado:{label:"Planejado",color:"#64748b",bg:"rgba(100,116,139,0.15)"},
  em_andamento:{label:"Em andamento",color:"#fbbf24",bg:"rgba(251,191,36,0.12)"},
  entregue:{label:"Entregue",color:"#34d399",bg:"rgba(52,211,153,0.12)"},
};

const SHEET_ID = "1SGW20TanrAdGQTvQd83-cUVx--r0wzKiFcLMz6Wef_k";
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
const GIDS = { reclamacao: "0", pageview: "1033489463" };

const fmt=(n)=>{if(n==null||isNaN(n))return"—";if(Math.abs(n)>=1e6)return(n/1e6).toFixed(2)+"M";if(Math.abs(n)>=1e3)return(n/1e3).toFixed(1)+"K";return n.toFixed(0)};
const fmtFull=(n)=>{if(n==null||isNaN(n))return"—";return Math.round(n).toLocaleString("pt-BR")};
const pct=(n)=>{if(n==null||isNaN(n))return"—";return(n*100).toFixed(1)+"%"};

function parseBrNum(s){
  if(!s||s===""||s==="-")return null;
  let c=s.replace(/\s/g,"").replace(/"/g,"");
  if(c.includes("%")){c=c.replace("%","").replace(/\./g,"").replace(",",".");const v=parseFloat(c);return isNaN(v)?null:v/100;}
  c=c.replace(/\./g,"").replace(",",".");const v=parseFloat(c);return isNaN(v)?null:v;
}
function parseCSV(text){
  const lines=text.split(/\r?\n/).map(l=>{const r=[];let cur="",inQ=false;for(let i=0;i<l.length;i++){if(l[i]==='"')inQ=!inQ;else if(l[i]===','&&!inQ){r.push(cur);cur="";}else cur+=l[i];}r.push(cur);return r;});return lines;
}
function extractSheetData(lines){
  const d={bau:[],ambicioso:[],realizado:[],appShare:0.23,features:[],krLabel:""};
  const findRow=(label)=>lines.find(r=>r[0]&&r[0].toLowerCase().includes(label.toLowerCase()));
  const bauRow=findRow("BAU")||findRow("Bau");
  const ambRow=findRow("Ambicioso")||findRow("Incremental");
  const realRow=lines.find(r=>r[0]&&r[0].trim().toLowerCase()==="realizado");
  const appRow=findRow("Representatividade App");
  const krRow=lines.find(r=>r[0]&&r[0].includes("KR"));
  if(bauRow)d.bau=Array.from({length:12},(_,i)=>parseBrNum(bauRow[i+2])||0);
  if(ambRow)d.ambicioso=Array.from({length:12},(_,i)=>parseBrNum(ambRow[i+2])||0);
  if(realRow)d.realizado=Array.from({length:12},(_,i)=>parseBrNum(realRow[i+2]));
  if(appRow){const v=parseBrNum(appRow[2]);if(v!==null&&v>0&&v<1)d.appShare=v;}
  if(krRow)d.krLabel=krRow[0];
  const squadMap={"RPB2C":"Resolução B2C","EC":"Experiência B2C"};
  for(let i=0;i<lines.length;i++){
    const row=lines[i];if(!row[0]||!row[1]||row[1].trim()==="")continue;
    const name=row[0].trim();const squad=row[1].trim();
    if(name.toLowerCase().includes("ganho")||name.toLowerCase().includes("resultado")||name.toLowerCase().includes("representatividade")||name.toLowerCase().includes("objetivo")||name.toLowerCase().includes("realizado"))continue;
    const pcts=Array.from({length:12},(_,mi)=>{const raw=row[mi+2];if(!raw||raw.trim()===""||raw==="0")return 0;const v=parseBrNum(raw);return v!==null?v:0;});
    const hasPcts=pcts.some(p=>p>0)||pcts.every(p=>p===0);
    // skip rows that are clearly not features
    if(name.toLowerCase().includes("bau")||name.toLowerCase().includes("ambicioso")||name.toLowerCase().includes("incremental"))continue;
    let deployMonth=null;for(let m=0;m<12;m++){if(pcts[m]>0){deployMonth=m;break;}}
    const impactPct=pcts.find(p=>p>0)||0;
    let channel="all";
    if(name.toLowerCase().includes("app"))channel="app";
    else if(name.toLowerCase().includes("web")||name.toLowerCase().includes("jornada de reclamação")||name.toLowerCase().includes("home do site"))channel="web";
    const isNJ=name.toLowerCase().includes("nova jornada de reclamação");
    let status="planejado";
    if(deployMonth!==null&&deployMonth<=2)status="em_andamento";
    if(pcts.filter(p=>p>0).length>=6)status="em_andamento";
    d.features.push({id:"s"+i,name:name.replace(/\(.*\)/,"").trim(),squad:squadMap[squad]||squad,channel,impactPct,deployMonth,deployDay:isNJ?15:1,status,pctPerMonth:pcts});
  }
  return d;
}

const FALLBACK={
  reclamacao:{label:"Reclamações",bau:[1559306,1327978,1386119,1364301,1407461,1369340,1435088,1303266,1368340,1372182,1478393,1709512],ambicioso:[1637271,1447496,1598084,1600216,1740466,1694821,1790548,1626074,1707267,1712061,1844579,2132944],realizado:[1547086,1278923,692542,null,null,null,null,null,null,null,null,null],appShare:0.23,krLabels:["KR 1 (Amb) — Aumentar em +27,7% o volume de Reclamações no quadrimestre (atingindo 6.3m).","",""],
    features:[
      {id:"r1",name:"Nova Jornada de Reclamação",squad:"Resolução B2C",channel:"web",impactPct:0.0314,deployMonth:2,deployDay:15,status:"em_andamento",pctPerMonth:[0,0,0.0314,0.0314,0.0314,0.0314,0.0314,0.0314,0.0314,0.0314,0.0314,0.0314]},
      {id:"r2",name:"Conexão de jornadas APP",squad:"Experiência B2C",channel:"app",impactPct:0.03,deployMonth:3,deployDay:1,status:"planejado",pctPerMonth:[0,0,0,0.03,0.03,0.03,0.03,0.03,0.03,0.03,0.03,0.03]},
      {id:"r3",name:"Conexão de jornadas WEB",squad:"Experiência B2C",channel:"web",impactPct:0.05,deployMonth:2,deployDay:1,status:"em_andamento",pctPerMonth:[0,0,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05]},
      {id:"r4",name:"Push Notification Segmentado",squad:"Growth B2C",channel:"all",impactPct:0,deployMonth:null,deployDay:null,status:"planejado",pctPerMonth:[0,0,0,0,0,0,0,0,0,0,0,0]},
      {id:"r5",name:"Nova Home do Site",squad:"Growth B2C",channel:"web",impactPct:0.05,deployMonth:2,deployDay:1,status:"em_andamento",pctPerMonth:[0,0,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05,0.05]},
    ]},
  pageview:{label:"Page Views",bau:[60228397,52999690,54016054,48669670,48455107,44521878,48380670,45473587,42754750,35731228,38606327,47185510],ambicioso:[62048830,58423747,67463495,60786115,61728498,56717832,63482680,59668153,56100631,46884719,50657279,61914453],realizado:[null,null,null,null,null,null,null,null,null,null,null,null],appShare:0.23,krLabels:["KR 3 (Amb) — Aumentar em +9,4% o volume de Pageviews no quadrimestre (atingindo 248.7m).","",""],
    features:[
      {id:"p1",name:"Conexão de jornadas APP",squad:"Experiência B2C",channel:"app",impactPct:0.15,deployMonth:1,deployDay:1,status:"em_andamento",pctPerMonth:[0,0.15,0.15,0.15,0.15,0.15,0.15,0.15,0.15,0.15,0.15,0.15]},
      {id:"p2",name:"Conexão de jornadas WEB",squad:"Experiência B2C",channel:"web",impactPct:0.10,deployMonth:1,deployDay:1,status:"em_andamento",pctPerMonth:[0,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10]},
      {id:"p3",name:"Push Notification Segmentado",squad:"Growth B2C",channel:"all",impactPct:0,deployMonth:null,deployDay:null,status:"planejado",pctPerMonth:[0,0,0,0,0,0,0,0,0,0,0,0]},
      {id:"p4",name:"Nova Home do Site",squad:"Growth B2C",channel:"web",impactPct:0.10,deployMonth:1,deployDay:1,status:"em_andamento",pctPerMonth:[0,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10,0.10]},
    ]}
};

function computeProjected(metric){
  const{bau,appShare,features}=metric;const webShare=1-appShare;
  const perFeature=features.map(f=>{
    const gains=Array(12).fill(0);if(!f.impactPct||f.deployMonth==null)return gains;
    const pcts=f.pctPerMonth||Array(12).fill(0).map((_,i)=>i>=f.deployMonth?f.impactPct:0);
    for(let i=0;i<12;i++){if(pcts[i]<=0)continue;let sh=f.channel==="web"?webShare:f.channel==="app"?appShare:1;let r=1;if(i===f.deployMonth&&f.deployDay&&f.deployDay>1)r=(DAYS_IN_MONTH[i]-f.deployDay+1)/DAYS_IN_MONTH[i];gains[i]=bau[i]*sh*pcts[i]*r;}
    return gains;
  });
  const totalGains=Array(12).fill(0).map((_,i)=>perFeature.reduce((s,fg)=>s+fg[i],0));
  const projected=bau.map((b,i)=>b+totalGains[i]);
  return{perFeature,totalGains,projected};
}
function calcYTDProp(arr,rm,rd){let t=0;for(let i=0;i<=rm&&i<12;i++){const v=arr[i]||0;t+=i<rm?v:v*(rd/DAYS_IN_MONTH[i]);}return t;}
function accumulate(arr){let s=0;return arr.map(v=>{s+=(v||0);return s;});}

const TT=({active,payload,label})=>{
  if(!active||!payload?.length)return null;
  return(<div style={{background:"rgba(8,20,32,0.96)",border:"1px solid rgba(6,182,212,0.25)",borderRadius:10,padding:"14px 18px",boxShadow:"0 12px 40px rgba(0,0,0,0.5)"}}>
    <p style={{color:"#e2e8f0",fontWeight:700,marginBottom:8,fontSize:13}}>{label}</p>
    {payload.filter(p=>p.value!=null&&!isNaN(p.value)&&p.value!==0).map((p,i)=>(
      <div key={i} style={{display:"flex",justifyContent:"space-between",gap:24,margin:"4px 0"}}>
        <span style={{color:p.color,fontSize:12,display:"flex",alignItems:"center",gap:6}}><span style={{width:8,height:8,borderRadius:2,background:p.color,display:"inline-block"}}/>{p.name}</span>
        <span style={{color:"#f1f5f9",fontSize:12,fontWeight:600,fontFamily:"'JetBrains Mono',monospace"}}>{fmtFull(p.value)}</span>
      </div>
    ))}
  </div>);
};

function QuadAccordion({quad,metric,projected,totalGains,refMonth,refDay,idx,isOpen,onToggle}){
  const ms=quad.months;
  const bauQ=ms.reduce((s,m)=>s+metric.bau[m],0);const ambQ=ms.reduce((s,m)=>s+metric.ambicioso[m],0);
  const projQ=ms.reduce((s,m)=>s+projected[m],0);const gainQ=ms.reduce((s,m)=>s+totalGains[m],0);
  const gap=ambQ-bauQ;const gapPct=gap>0?gainQ/gap:0;
  const isCur=refMonth>=ms[0]&&refMonth<=ms[3];const isPast=refMonth>ms[3];
  const hasReal=ms.some(m=>metric.realizado[m]!==null);
  let bauYTD=0,ambYTD=0,realYTD=0;
  if(isCur||isPast){const end=isPast?ms[3]:refMonth;const day=isPast?DAYS_IN_MONTH[ms[3]]:refDay;for(let i=ms[0];i<=end&&i<12;i++){const f=i<end?1:day/DAYS_IN_MONTH[i];bauYTD+=(metric.bau[i]||0)*f;ambYTD+=(metric.ambicioso[i]||0)*f;realYTD+=(metric.realizado[i]||0)*f;}}
  const pB=bauYTD>0?realYTD/bauYTD:0;const pA=ambYTD>0?realYTD/ambYTD:0;
  const bdr=isCur?"rgba(6,182,212,0.35)":isPast?"rgba(52,211,153,0.2)":"rgba(100,116,139,0.12)";
  const kr=metric.krLabels?.[idx]||"";
  return(
    <div style={{border:`1px solid ${bdr}`,borderRadius:12,marginBottom:8,overflow:"hidden",background:isCur?"rgba(6,182,212,0.03)":"rgba(15,25,40,0.4)"}}>
      <div onClick={onToggle} style={{display:"flex",alignItems:"center",padding:"14px 20px",cursor:"pointer",gap:12,background:isOpen?"rgba(6,182,212,0.05)":"transparent"}}>
        <span style={{fontSize:10,color:"#475569",transform:isOpen?"rotate(90deg)":"rotate(0deg)",transition:"transform 0.25s",display:"inline-block"}}>▶</span>
        <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:0}}>
          <span style={{fontSize:16,fontWeight:700,color:isCur?"#06b6d4":isPast?"#34d399":"#64748b",minWidth:28}}>{quad.label}</span>
          <span style={{fontSize:12,color:"#475569"}}>{quad.name}</span>
          {isCur&&<span style={{fontSize:8,padding:"2px 8px",background:"rgba(6,182,212,0.15)",color:"#06b6d4",borderRadius:10,fontWeight:700,textTransform:"uppercase",letterSpacing:1}}>Atual</span>}
          {isPast&&<span style={{fontSize:8,padding:"2px 8px",background:"rgba(52,211,153,0.12)",color:"#34d399",borderRadius:10,fontWeight:700,textTransform:"uppercase",letterSpacing:1}}>Encerrado</span>}
        </div>
        {!isOpen&&<span style={{fontSize:10,color:"#475569",fontFamily:"'JetBrains Mono',monospace",whiteSpace:"nowrap"}}>BAU {fmt(bauQ)} · Meta {fmt(ambQ)} · Proj {fmt(projQ)}</span>}
        {!isOpen&&hasReal&&(isCur||isPast)&&<span style={{fontSize:10,fontWeight:700,fontFamily:"'JetBrains Mono',monospace",color:pA>=1?"#34d399":pA>=0.9?"#fbbf24":"#f87171",whiteSpace:"nowrap",marginLeft:8}}>{pct(pA)} vs Amb</span>}
      </div>
      {isOpen&&(
        <div style={{padding:"0 20px 20px",borderTop:"1px solid rgba(100,116,139,0.08)"}}>
          {kr&&<p style={{fontSize:11,color:"#64748b",lineHeight:1.5,marginTop:14,marginBottom:14}}>{kr}</p>}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:8,marginBottom:14}}>
            {[{l:"BAU",v:bauQ,c:"#475569"},{l:"Meta Ambiciosa",v:ambQ,c:"#06b6d4"},{l:"Projetado c/ Entregas",v:projQ,c:"#10b981"},{l:"Ganho Entregas",v:gainQ,c:"#34d399"}].map((c,i)=>(
              <div key={i} style={{background:"rgba(8,20,32,0.4)",borderRadius:8,padding:"10px 12px",borderTop:`2px solid ${c.c}`}}>
                <p style={{fontSize:8,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:4}}>{c.l}</p>
                <p style={{fontSize:17,fontWeight:700,color:c.c,fontFamily:"'JetBrains Mono',monospace"}}>{fmt(c.v)}</p>
              </div>
            ))}
          </div>
          <div style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
              <span style={{fontSize:10,color:"#64748b"}}>GAP para meta</span>
              <span style={{fontSize:10,color:gapPct>=1?"#34d399":"#fbbf24",fontWeight:600}}>{pct(gapPct)} fechado ({fmt(gainQ)} de {fmt(gap)})</span>
            </div>
            <div style={{background:"rgba(100,116,139,0.1)",borderRadius:4,height:6,overflow:"hidden"}}>
              <div style={{height:"100%",width:`${Math.min(gapPct*100,100)}%`,background:gapPct>=1?"#10b981":"linear-gradient(90deg,#06b6d4,#10b981)",borderRadius:4,transition:"width 0.6s ease"}}/>
            </div>
          </div>
          {(isCur||isPast)&&hasReal&&(
            <div style={{background:"rgba(6,182,212,0.04)",border:"1px solid rgba(6,182,212,0.1)",borderRadius:10,padding:14}}>
              <p style={{fontSize:10,color:"#06b6d4",textTransform:"uppercase",letterSpacing:1,fontWeight:600,marginBottom:10}}>YTD Proporcional {isCur?`(até ${refDay}/${MONTHS[refMonth]})`:"(final)"}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:12}}>
                {[{l:"BAU YTD",v:bauYTD,c:"#64748b"},{l:"Ambicioso YTD",v:ambYTD,c:"#06b6d4"},{l:"Realizado YTD",v:realYTD,c:"#34d399"}].map((x,i)=>(
                  <div key={i}><p style={{fontSize:9,color:"#475569",marginBottom:3}}>{x.l}</p><p style={{fontSize:15,fontWeight:700,color:x.c,fontFamily:"'JetBrains Mono',monospace"}}>{fmt(x.v)}</p></div>
                ))}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {[{l:"vs BAU",p:pB},{l:"vs Ambicioso",p:pA}].map((x,i)=>{const c=x.p>=1?"#34d399":x.p>=0.9?"#fbbf24":"#f87171";return(
                  <div key={i}><div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:10,color:"#94a3b8"}}>{x.l}</span><span style={{fontSize:11,fontWeight:700,color:c,fontFamily:"'JetBrains Mono',monospace"}}>{pct(x.p)}</span></div>
                  <div style={{background:"rgba(100,116,139,0.1)",borderRadius:4,height:8,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(x.p*100,120)}%`,background:c,borderRadius:4,transition:"width 0.5s ease"}}/></div></div>
                );})}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FeatureRow({f,bau,appShare}){
  const webShare=1-appShare;
  const pcts=f.pctPerMonth||Array(12).fill(0);
  let ag=0;pcts.forEach((p,i)=>{if(p>0){let sh=f.channel==="web"?webShare:f.channel==="app"?appShare:1;let r=1;if(i===f.deployMonth&&f.deployDay&&f.deployDay>1)r=(DAYS_IN_MONTH[i]-f.deployDay+1)/DAYS_IN_MONTH[i];ag+=bau[i]*sh*p*r;}});
  const st=STATUS_MAP[f.status]||STATUS_MAP.planejado;
  const sq=SQ_COLORS[f.squad]||SQ_COLORS.Outro;
  const chn=f.channel==="web"?"Web/Mobile":f.channel==="app"?"App":"Todos";
  return(
    <div style={{display:"flex",alignItems:"center",padding:"10px 14px",gap:8,background:"rgba(15,25,40,0.35)",border:"1px solid rgba(100,116,139,0.08)",borderRadius:8,marginBottom:5}}>
      <span style={{fontSize:8,padding:"2px 7px",borderRadius:4,background:sq,color:"#0a1628",fontWeight:700,letterSpacing:0.3,whiteSpace:"nowrap"}}>{f.squad}</span>
      <span style={{flex:1,fontSize:12,color:"#e2e8f0",fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</span>
      <span style={{fontSize:9,color:"#475569",whiteSpace:"nowrap"}}>{chn}</span>
      <span style={{fontSize:10,color:"#06b6d4",fontFamily:"'JetBrains Mono',monospace",whiteSpace:"nowrap"}}>{f.impactPct>0?pct(f.impactPct):"—"}</span>
      {f.deployMonth!=null&&<span style={{fontSize:10,color:"#94a3b8",fontFamily:"'JetBrains Mono',monospace",whiteSpace:"nowrap"}}>{f.deployDay||1}/{MONTHS[f.deployMonth]}</span>}
      <span style={{fontSize:10,color:ag>0?"#34d399":"#475569",fontFamily:"'JetBrains Mono',monospace",fontWeight:600,whiteSpace:"nowrap",minWidth:60,textAlign:"right"}}>+{fmt(ag)}</span>
      <span style={{fontSize:9,padding:"2px 8px",borderRadius:5,background:st.bg,color:st.color,fontWeight:600,whiteSpace:"nowrap"}}>{st.label}</span>
    </div>
  );
}

export default function App(){
  const[data,setData]=useState(FALLBACK);
  const[tab,setTab]=useState("reclamacao");
  const[refMonth,setRefMonth]=useState(2);
  const[refDay,setRefDay]=useState(17);
  const[openQuads,setOpenQuads]=useState({Q1:true,Q2:false,Q3:false});
  const[syncSt,setSyncSt]=useState("idle");
  const[lastSync,setLastSync]=useState(null);

  const fetchSheets=useCallback(async()=>{
    setSyncSt("loading");
    try{
      const results={};
      for(const[key,gid]of Object.entries(GIDS)){
        const url=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${gid}`;
        const res=await fetch(url);if(!res.ok)throw new Error(`HTTP ${res.status}`);
        const text=await res.text();results[key]=extractSheetData(parseCSV(text));
      }
      setData(prev=>({
        reclamacao:{...prev.reclamacao,...results.reclamacao,label:"Reclamações",krLabels:[results.reclamacao.krLabel||prev.reclamacao.krLabels[0],"",""]},
        pageview:{...prev.pageview,...results.pageview,label:"Page Views",krLabels:[results.pageview.krLabel||prev.pageview.krLabels[0],"",""]},
      }));
      setSyncSt("ok");setLastSync(new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}));
    }catch(e){console.log("Sheets fetch failed:",e.message);setSyncSt("fallback");}
  },[]);

  useEffect(()=>{fetchSheets();},[]);

  const metric=data[tab];
  const{totalGains,projected,perFeature}=useMemo(()=>computeProjected(metric),[metric]);
  const toggleQuad=useCallback(q=>setOpenQuads(p=>({...p,[q]:!p[q]})),[]);

  const accBau=accumulate(metric.bau);const accAmb=accumulate(metric.ambicioso);const accProj=accumulate(projected);
  const lastRI=metric.realizado.reduce((l,v,i)=>v!==null?i:l,-1);const accR=accumulate(metric.realizado);
  const chartData=MONTHS.map((m,i)=>({month:m,barBau:metric.bau[i],barAmb:metric.ambicioso[i],barProj:projected[i],accBau:accBau[i],accAmb:accAmb[i],accProj:accProj[i],accReal:i<=lastRI?accR[i]:null}));

  const hasRealG=metric.realizado.some(v=>v!==null);
  const bauYG=calcYTDProp(metric.bau,refMonth,refDay);const ambYG=calcYTDProp(metric.ambicioso,refMonth,refDay);const realYG=calcYTDProp(metric.realizado,refMonth,refDay);
  const pGB=bauYG>0?realYG/bauYG:0;const pGA=ambYG>0?realYG/ambYG:0;
  const totalGain=totalGains.reduce((a,b)=>a+b,0);

  const squadGains={};metric.features.forEach((f,fi)=>{if(!squadGains[f.squad])squadGains[f.squad]=0;squadGains[f.squad]+=perFeature[fi].reduce((a,b)=>a+b,0);});

  const syncDot=syncSt==="ok"?"#34d399":syncSt==="loading"?"#fbbf24":"#64748b";
  const syncLabel=syncSt==="loading"?"Sincronizando...":syncSt==="ok"?`Atualizado ${lastSync}`:"Dados locais (offline)";

  return(
    <div style={{fontFamily:"'DM Sans','Segoe UI',sans-serif",background:"linear-gradient(170deg,#040d14 0%,#081420 35%,#0a1628 100%)",minHeight:"100vh",color:"#e2e8f0"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,500;9..40,700&family=JetBrains+Mono:wght@400;600&display=swap');*{box-sizing:border-box;margin:0}::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(6,182,212,0.25);border-radius:3px}select{cursor:pointer}@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>

      {/* HEADER */}
      <div style={{background:"linear-gradient(135deg,rgba(6,182,212,0.06),rgba(16,185,129,0.04))",borderBottom:"1px solid rgba(6,182,212,0.12)",padding:"18px 28px"}}>
        <div style={{maxWidth:1320,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
          <div>
            <p style={{fontSize:10,color:"#06b6d4",textTransform:"uppercase",letterSpacing:2.5,fontWeight:700,marginBottom:2}}>Tribo Consumidor — Reclame AQUI</p>
            <h1 style={{fontSize:22,fontWeight:700,color:"#f1f5f9"}}>Estimativa de Crescimento <span style={{fontSize:13,color:"#475569",fontWeight:400}}>2026</span></h1>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
            {/* Sync */}
            <button onClick={fetchSheets} disabled={syncSt==="loading"} style={{display:"flex",alignItems:"center",gap:6,background:"rgba(8,20,32,0.7)",border:"1px solid rgba(100,116,139,0.15)",borderRadius:8,padding:"6px 12px",cursor:"pointer",color:"#94a3b8"}}>
              <span style={{width:8,height:8,borderRadius:4,background:syncDot,display:"inline-block",animation:syncSt==="loading"?"spin 1s linear infinite":"none"}}/>
              <span style={{fontSize:10}}>{syncLabel}</span>
            </button>
            {/* Edit in Sheets */}
            <a href={SHEET_URL} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",gap:6,background:"linear-gradient(135deg,#0f9d58,#0b8043)",border:"none",borderRadius:8,padding:"6px 14px",textDecoration:"none",color:"#fff",fontSize:11,fontWeight:600}}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Editar no Sheets
            </a>
            {/* Ref date */}
            <div style={{display:"flex",alignItems:"center",gap:5,background:"rgba(8,20,32,0.7)",border:"1px solid rgba(100,116,139,0.15)",borderRadius:8,padding:"5px 10px"}}>
              <span style={{fontSize:10,color:"#64748b"}}>Ref:</span>
              <input type="number" min={1} max={31} value={refDay} onChange={e=>setRefDay(Math.max(1,Math.min(31,parseInt(e.target.value)||1)))} style={{width:30,background:"transparent",border:"1px solid rgba(100,116,139,0.2)",color:"#06b6d4",borderRadius:4,padding:"2px 3px",fontSize:11,textAlign:"center",outline:"none",fontFamily:"'JetBrains Mono',monospace"}}/>
              <span style={{color:"#475569",fontSize:11}}>/</span>
              <select value={refMonth} onChange={e=>setRefMonth(parseInt(e.target.value))} style={{background:"transparent",border:"1px solid rgba(100,116,139,0.2)",color:"#06b6d4",borderRadius:4,padding:"2px 4px",fontSize:11,outline:"none",fontFamily:"'JetBrains Mono',monospace"}}>{MONTHS.map((m,i)=><option key={i} value={i} style={{background:"#0a1628"}}>{m}</option>)}</select>
            </div>
            {/* Tab */}
            <div style={{display:"flex",gap:3,background:"rgba(8,20,32,0.7)",borderRadius:10,padding:3,border:"1px solid rgba(100,116,139,0.12)"}}>
              {[{k:"reclamacao",l:"Reclamações"},{k:"pageview",l:"Page Views"}].map(t=>(
                <button key={t.k} onClick={()=>setTab(t.k)} style={{padding:"7px 18px",borderRadius:8,border:"none",fontSize:12,fontWeight:600,cursor:"pointer",background:tab===t.k?"linear-gradient(135deg,#06b6d4,#0891b2)":"transparent",color:tab===t.k?"#0a1628":"#64748b"}}>{t.l}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{padding:"20px 28px 48px",maxWidth:1320,margin:"0 auto"}}>

        {/* Global YTD */}
        {hasRealG&&(
          <div style={{background:"linear-gradient(135deg,rgba(6,182,212,0.06),rgba(16,185,129,0.04))",border:"1px solid rgba(6,182,212,0.18)",borderRadius:12,padding:18,marginBottom:16}}>
            <h3 style={{fontSize:13,fontWeight:600,color:"#cbd5e1",marginBottom:12}}>YTD Global Proporcional <span style={{fontSize:11,color:"#475569",fontWeight:400}}>— até {refDay}/{MONTHS[refMonth]}/2026</span></h3>
            <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:8}}>
              {[{l:"BAU YTD",v:bauYG,c:"#64748b"},{l:"Ambicioso YTD",v:ambYG,c:"#06b6d4"},{l:"Realizado YTD",v:realYG,c:"#34d399"},{l:"% vs BAU",v:null,p:pGB,c:pGB>=1?"#34d399":pGB>=0.9?"#fbbf24":"#f87171"},{l:"% vs Ambicioso",v:null,p:pGA,c:pGA>=1?"#34d399":pGA>=0.9?"#fbbf24":"#f87171"}].map((c,i)=>(
                <div key={i} style={{background:"rgba(8,20,32,0.5)",borderRadius:8,padding:12,borderTop:`2px solid ${c.c}`}}>
                  <p style={{fontSize:8,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:4}}>{c.l}</p>
                  <p style={{fontSize:18,fontWeight:700,color:c.c,fontFamily:"'JetBrains Mono',monospace"}}>{c.p!==undefined?pct(c.p):fmt(c.v)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* QUADS */}
        <div style={{marginBottom:20}}>
          {QUADS.map((q,qi)=><QuadAccordion key={qi} quad={q} metric={metric} projected={projected} totalGains={totalGains} refMonth={refMonth} refDay={refDay} idx={qi} isOpen={openQuads[q.label]} onToggle={()=>toggleQuad(q.label)}/>)}
        </div>

        {/* CHART */}
        <div style={{background:"rgba(15,25,40,0.45)",border:"1px solid rgba(100,116,139,0.08)",borderRadius:12,padding:20,marginBottom:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
            <h3 style={{fontSize:13,fontWeight:600,color:"#cbd5e1"}}>Evolução Mensal — {metric.label}</h3>
            <div style={{display:"flex",gap:14,fontSize:10,color:"#64748b"}}>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:14,height:10,borderRadius:2,background:"#334155",display:"inline-block"}}/>Barras = mensal</span>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:14,height:2,background:"#06b6d4",display:"inline-block"}}/>Linhas = acumulado</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={chartData} margin={{top:10,right:16,left:8,bottom:0}}>
              <defs>
                <linearGradient id="gBau" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#334155" stopOpacity={0.9}/><stop offset="100%" stopColor="#1e293b" stopOpacity={0.5}/></linearGradient>
                <linearGradient id="gAmb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06b6d4" stopOpacity={0.8}/><stop offset="100%" stopColor="#0e7490" stopOpacity={0.4}/></linearGradient>
                <linearGradient id="gProj" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.85}/><stop offset="100%" stopColor="#059669" stopOpacity={0.4}/></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.08)"/>
              <XAxis dataKey="month" tick={{fill:"#64748b",fontSize:11}} axisLine={{stroke:"rgba(100,116,139,0.15)"}}/>
              <YAxis yAxisId="bar" tick={{fill:"#475569",fontSize:10}} tickFormatter={fmt} axisLine={{stroke:"rgba(100,116,139,0.1)"}} orientation="left"/>
              <YAxis yAxisId="line" tick={{fill:"#475569",fontSize:10}} tickFormatter={fmt} axisLine={{stroke:"rgba(100,116,139,0.1)"}} orientation="right"/>
              <Tooltip content={<TT/>}/>
              <Legend wrapperStyle={{fontSize:10,paddingTop:8}}/>
              <Bar yAxisId="bar" dataKey="barBau" name="BAU" fill="url(#gBau)" radius={[3,3,0,0]} barSize={15}/>
              <Bar yAxisId="bar" dataKey="barAmb" name="Meta Ambiciosa" fill="url(#gAmb)" radius={[3,3,0,0]} barSize={15}/>
              <Bar yAxisId="bar" dataKey="barProj" name="Projetado" fill="url(#gProj)" radius={[3,3,0,0]} barSize={15}/>
              <Line yAxisId="line" type="monotone" dataKey="accBau" name="Acum. BAU" stroke="#64748b" strokeWidth={2} strokeDasharray="6 3" dot={false}/>
              <Line yAxisId="line" type="monotone" dataKey="accAmb" name="Acum. Meta" stroke="#06b6d4" strokeWidth={2} dot={false}/>
              <Line yAxisId="line" type="monotone" dataKey="accProj" name="Acum. Projetado" stroke="#10b981" strokeWidth={2.5} dot={{fill:"#10b981",r:3}}/>
              <Line yAxisId="line" type="monotone" dataKey="accReal" name="Acum. Realizado" stroke="#fbbf24" strokeWidth={2.5} dot={{fill:"#fbbf24",r:4,strokeWidth:2,stroke:"#0a1628"}} connectNulls={false}/>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Squads */}
        {Object.keys(squadGains).length>0&&(
          <div style={{background:"rgba(15,25,40,0.45)",border:"1px solid rgba(100,116,139,0.08)",borderRadius:12,padding:18,marginBottom:20}}>
            <h3 style={{fontSize:12,fontWeight:600,color:"#cbd5e1",marginBottom:12}}>Contribuição por Squad</h3>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10}}>
              {Object.entries(squadGains).sort((a,b)=>b[1]-a[1]).map(([sq,val])=>(
                <div key={sq} style={{background:"rgba(8,20,32,0.4)",borderRadius:8,padding:12,border:`1px solid ${(SQ_COLORS[sq]||"#06b6d4")}22`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                    <span style={{fontSize:11,color:"#e2e8f0",fontWeight:600}}>{sq}</span>
                    <span style={{fontSize:12,color:SQ_COLORS[sq]||"#06b6d4",fontFamily:"'JetBrains Mono',monospace",fontWeight:700}}>+{fmt(val)}</span>
                  </div>
                  <div style={{background:"rgba(100,116,139,0.1)",borderRadius:4,height:5,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${totalGain>0?val/totalGain*100:0}%`,background:SQ_COLORS[sq]||"#06b6d4",borderRadius:4}}/>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Features - read only */}
        <div style={{background:"rgba(15,25,40,0.45)",border:"1px solid rgba(100,116,139,0.08)",borderRadius:12,padding:18}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:8}}>
            <h3 style={{fontSize:13,fontWeight:600,color:"#cbd5e1"}}>Features & Entregas</h3>
            <a href={SHEET_URL} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",gap:5,background:"rgba(15,157,88,0.15)",border:"1px solid rgba(15,157,88,0.3)",borderRadius:8,padding:"5px 12px",textDecoration:"none",color:"#34d399",fontSize:10,fontWeight:600}}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Editar features no Sheets
            </a>
          </div>
          {/* Header row */}
          <div style={{display:"flex",alignItems:"center",padding:"6px 14px",gap:8,marginBottom:4}}>
            <span style={{width:70,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5}}>Squad</span>
            <span style={{flex:1,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5}}>Feature</span>
            <span style={{width:50,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,textAlign:"center"}}>Canal</span>
            <span style={{width:50,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,textAlign:"center"}}>Impacto</span>
            <span style={{width:50,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,textAlign:"center"}}>Deploy</span>
            <span style={{width:60,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,textAlign:"right"}}>Ganho</span>
            <span style={{width:70,fontSize:9,color:"#475569",textTransform:"uppercase",letterSpacing:0.5,textAlign:"center"}}>Status</span>
          </div>
          {metric.features.length===0?(
            <div style={{textAlign:"center",padding:"36px 20px"}}>
              <p style={{fontSize:13,color:"#475569"}}>Nenhuma feature cadastrada para {metric.label}</p>
              <a href={SHEET_URL} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:"#06b6d4",marginTop:6,display:"inline-block"}}>Adicionar no Google Sheets →</a>
            </div>
          ):metric.features.map(f=><FeatureRow key={f.id} f={f} bau={metric.bau} appShare={metric.appShare}/>)}
        </div>

        {/* Table */}
        <div style={{background:"rgba(15,25,40,0.45)",border:"1px solid rgba(100,116,139,0.08)",borderRadius:12,padding:18,marginTop:20,overflowX:"auto"}}>
          <h3 style={{fontSize:12,fontWeight:600,color:"#cbd5e1",marginBottom:12}}>Detalhamento Mensal</h3>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
            <thead><tr>
              <th style={{textAlign:"left",padding:"7px 6px",color:"#475569",borderBottom:"1px solid rgba(100,116,139,0.1)",fontSize:10}}>Linha</th>
              {MONTHS.map(m=><th key={m} style={{textAlign:"right",padding:"7px 3px",color:"#475569",borderBottom:"1px solid rgba(100,116,139,0.1)",fontSize:10}}>{m}</th>)}
              <th style={{textAlign:"right",padding:"7px 6px",color:"#06b6d4",borderBottom:"1px solid rgba(100,116,139,0.1)",fontSize:10,fontWeight:700}}>Total</th>
            </tr></thead>
            <tbody>
              {[{l:"BAU",d:metric.bau,c:"#475569"},{l:"Meta Ambiciosa",d:metric.ambicioso,c:"#06b6d4"},{l:"Ganho Entregas",d:totalGains,c:"#10b981"},{l:"Projetado",d:projected,c:"#34d399",bold:true},{l:"Realizado",d:metric.realizado,c:"#fbbf24"}].map((r,ri)=>(
                <tr key={ri} style={{background:r.bold?"rgba(16,185,129,0.04)":"transparent"}}>
                  <td style={{padding:"5px 6px",color:r.c,fontWeight:r.bold?700:400,borderBottom:"1px solid rgba(100,116,139,0.06)",whiteSpace:"nowrap",fontSize:11}}>{r.l}</td>
                  {r.d.map((v,i)=><td key={i} style={{textAlign:"right",padding:"5px 3px",fontFamily:"'JetBrains Mono',monospace",color:v===null?"#1e293b":r.c,fontWeight:r.bold?600:400,fontSize:10,borderBottom:"1px solid rgba(100,116,139,0.06)"}}>{fmt(v)}</td>)}
                  <td style={{textAlign:"right",padding:"5px 6px",fontFamily:"'JetBrains Mono',monospace",color:r.c,fontWeight:700,fontSize:10,borderBottom:"1px solid rgba(100,116,139,0.06)"}}>{fmt(r.d.reduce((a,b)=>(a||0)+(b||0),0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={{textAlign:"center",marginTop:24,padding:16}}>
          <p style={{fontSize:10,color:"#334155"}}>Fonte dos dados: <a href={SHEET_URL} target="_blank" rel="noopener noreferrer" style={{color:"#06b6d4",textDecoration:"none"}}>Google Sheets — Estimativa de Crescimento</a></p>
          <p style={{fontSize:9,color:"#1e293b",marginTop:4}}>Para alterar dados, features ou metas, edite diretamente na planilha e clique em "Atualizar".</p>
        </div>
      </div>
    </div>
  );
}
