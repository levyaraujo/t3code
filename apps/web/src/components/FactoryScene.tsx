import {useState,type ReactNode} from "react";
import {Boxes,Check,ClipboardList,Hammer,Monitor,Pencil,Search,Server,Smartphone,Trash2,ArrowUp,Droplet,Warehouse,ListTodo} from "lucide-react";

export const stations = [
  ["backlog","Issues",294,187,ClipboardList],["plan","Plan",470,289,Pencil],
  ["build","Build",646,187,Hammer],["review","Review",822,289,Search],
  ["qa","CI",998,187,Check],["release","Deploy",1175,289,ArrowUp],
  ["clean","Clean",1351,187,Trash2],
] as const;
export type Stage = typeof stations[number][0];
export type Piece = {key:string;title:string;stage:Stage;color:string;pending:boolean;queued:boolean;running:boolean;project:string};
type Gauge = {label:string;value:number|null};
const repeat = (n:number,render:(i:number)=>ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{render(i)}</g>);

function Block({x=0,y=0,w=20,h=20,c="#929292",d=w*.56}:{x?:number;y?:number;w?:number;h?:number;c?:string;d?:number}){
  return <g transform={`translate(${x} ${y})`} fill={c}>
    <path d={`M${-w} 0l${w} ${d} ${w} ${-d}v${-h}l${-w} ${-d} ${-w} ${d}Z`}/>
    <path fill="#000" opacity=".21" d={`M${-w} 0l${w} ${d}v${-h}l${-w} ${-d}Z`}/>
    <path fill="#000" opacity=".42" d={`M0 ${d}l${w} ${-d}v${-h}l${-w} ${d}Z`}/>
    <path stroke="#fff" strokeOpacity=".13" fill="none" d={`M${-w} ${-h}l${w} ${d} ${w} ${-d}`}/>
  </g>
}
function Platform({w=114}:{w?:number}){
  return <g className="fx-base"><path fill="#000" opacity=".52" d={`M${-w} 16l${w} ${w*.56} ${w} ${-w*.56} ${-w} ${-w*.56}Z`}/>
    <Block w={w} h={10} y={10} c="#282829"/>
    <path stroke="#424243" strokeWidth="1" fill="var(--land)" d={`M${-w} 0l${w} ${w*.56} ${w} ${-w*.56} ${-w} ${-w*.56}Z`}/>
  </g>
}
function Stack({n=7}:{n?:number}){
  return <>{repeat(n,i=><Block y={-i*4} w={18} h={3.5} c={i===n-1?"#cecece":"#aaa"}/>)}</>
}
function Machine({id}:{id:string}){
  switch(id){
    case "backlog":return <>{repeat(9,i=><g transform={`translate(${(i%3-Math.floor(i/3))*27} ${(i%3+Math.floor(i/3)-2)*15-8})`}><Stack n={[12,12,10,11,11,9,10,8,6][i]!}/></g>)}<g transform="translate(80 -3)"><Stack n={3}/></g></>;
    case "plan":return <g transform="translate(0 -28)"><Block w={45} h={21} c="#767676"/><Block w={42} y={-20} h={4} c="#aaa"/><Block w={36} y={-24} h={2} c="#383838"/><path d="M-29 -26l29 -16 29 16 -29 16Z M-17 -26l17 -9 17 9 -17 9Z" fill="none" stroke="#bbb" strokeWidth="2"/><path d="M-22 -10v9l10 6v-9Z" fill="#282828"/></g>;
    case "build":return <g transform="translate(0 -27)">
      {[0,1].map(i=><g key={i} transform={`translate(${i*13} ${i*8-38})`}><rect x="-5" y="-39" width="10" height="40" fill="#666"/>{repeat(5,j=><ellipse cy={-j*9} rx="5" ry="3" fill="#323232" stroke="#898989"/>)}</g>)}
      <Block w={43} h={28} c="#737373"/>
      {repeat(3,i=><g transform={`translate(${i*14-14} ${9-i*8})`}><path d="M-29 -19v-20L28 -7v8Z" stroke="#8a8a8a" fill="#555"/><path d="M-28 -36l55 31" stroke="#343434" strokeWidth="5" strokeDasharray="9 2"/></g>)}
      <path d="M-31 7v-16l16 9v16M12 18V4l17 -10V8" fill="#333"/></g>;
    case "review":return <g transform="translate(0 -22)"><Block w={36} h={8}/><Block x={16} y={-8} w={19} h={45} c="#737373"/><Block x={-3} y={-40} w={34} h={14} c="#797979"/><Block x={-14} y={4} w={14} h={10} c="#5c5c5c"/>{repeat(4,i=><Block x={-22+i*4} y={-4+i*2} w={3} h={6}/>)}</g>;
    case "qa":return <g transform="translate(0 -30)"><Block w={41} h={49} c="#848484"/>{repeat(4,i=><ellipse cx={(i%2-Math.floor(i/2))*20} cy={-60+(i%2+Math.floor(i/2))*11} rx="8" ry="4.5" stroke="#555" strokeWidth="3" fill="#242424"/>)}
      {repeat(6,i=><path d={`M-38 ${-42+i*7}l34 19M5 ${-23+i*7}l30 -17`} stroke="#333" strokeWidth="4" strokeDasharray="14 2"/>)}{repeat(5,i=><path d={`M-36 ${-41+i*7}l5 3`} stroke="#ccc"/>)}</g>;
    case "release":return <g transform="translate(-5 -36)"><Block x={-6} w={30} h={35} c="#aaa"/><Block x={20} y={14} w={22} h={25} c="#888"/><path d="M4 -16l17 10v11L4 -5Z" fill="#333"/>{repeat(3,i=><ellipse cx={-24+i*18} cy={1+i*10} rx="5" ry="8" fill="#242424" stroke="#777" strokeWidth="2"/>)}<path d="M25 18l15 -8" stroke="#ddd" strokeDasharray="4 6" strokeWidth="3"/></g>;
    case "clean":return <g transform="translate(0 -32)"><Block w={39} h={29} c="#aaa"/><Block w={33} h={1} y={-29} c="#444"/>{repeat(3,i=><Block x={-13+i*13} y={-35+i*6} w={10} h={4} c="#888"/>)}</g>;
    case "stock":return <><Block w={39} h={32}/><path d="M-41 -33l18 -23 47 25 -18 25Z" fill="#888"/><path d="M-23 -56l22 4 46 25 -21 -4Z" fill="#aaa"/><Block x={-30} w={12} h={18}/><Block x={-12} y={13} w={13} h={14}/></>;
    case "queue":return <g transform="translate(0 -19)">{repeat(5,i=><Block y={-i*6} w={18} h={4} c="#666"/>)}<ellipse cy="-30" rx="11" ry="6" stroke="#888" strokeWidth="3" fill="#333"/></g>;
    case "devices":return <g transform="translate(-30 -129)"><rect width="60" height="134" rx="7" fill="#161616" stroke="#777"/><rect x="4" y="6" width="52" height="120" fill="#eee"/><rect x="8" y="21" width="44" height="6" rx="2" fill="#8564cb"/>{repeat(10,i=><rect x="9" y={32+i*5} width={i%3?39:25} height="2" fill="#bbb"/>)}<circle cx="44" cy="109" r="6" fill="#8564cb"/></g>;
    default:return null;
  }
}
function Package({piece,index}:{piece:Piece;index:number}){
  const x=[-31,-4,23,49,-5,22,48][index]!,y=[17,32,17,3,2,-12,-26][index]!;
  return <g transform={`translate(${x} ${y})`}><title>{piece.title}</title><Block w={18} h={16} c={piece.color}/>
    {piece.running && <path d="M-16 -7l5 -11m2 15 6 -11m2 15 6 -12m2 9 6 -13" stroke="#fff" opacity=".43" strokeWidth="4"/>}
    {piece.pending && <><path d="M0 -20v-28" stroke="#ed9443" strokeWidth="2"/><circle cy="-50" r="9" fill="#f38b32"/><text y="-46" fill="white" fontWeight="bold">!</text></>}</g>
}
function Depot({x,y,w,name,note,icon:Icon,children,open}:{x:number;y:number;w:number;name:string;note:string;icon:typeof Server;children:ReactNode;open:()=>void}){
  const r=Math.max(72,name.length*7.4+38);
  return <g transform={`translate(${x} ${y})`} className="fx-hit" role="button" tabIndex={0} aria-label={name+" "+note} onClick={open} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}}}>
    <Platform w={w}/>{children}
    <g transform={`translate(0 ${w*.56+13})`}><rect x={-r/2} y="-13" width={r} height={26} rx="13" fill="var(--chip)" stroke="var(--line)"/>
      <circle cx={-r/2+14} r="10" fill={name==="Deploy"||name==="Plan"?"#db7f30":["Build","Review","CI","Assistants","Queue"].includes(name)?"#5282a5":"#606060"}/>
      <Icon x={-r/2+8} y={-6} size={12} color="#fff"/><text x="10" y="5" fontWeight="600">{name}</text><text y="29" fontSize="12" fill="var(--dim)">{note}</text></g>
  </g>
}
function Meters({values,fuel=false}:{values:Gauge[];fuel?:boolean}){
  return <>{values.map(({label,value},i)=>{
    const h=value===null?0:Math.min(60,Math.max(0,value*.6));
    return <g key={i} transform={`translate(${(i-(values.length-1)/2)*78} -13)`}>
      {fuel?<><rect x="-16" y="-60" width="32" height="60" fill="#999" opacity=".36"/><ellipse cy="-60" rx="16" ry="9" fill="#aaa" opacity=".42"/><rect x="-16" y={-h} width="32" height={h} fill="#777"/><ellipse cy={-h} rx="16" ry="9" fill="#999"/></>:<><g opacity=".38"><Block w={20} h={60}/></g><Block w={20} h={h} c="#aaa"/></>}
      <text y="22" fontSize="12" fill="var(--dim)">{label.slice(0,11)}</text><text y="38" fontSize="12">{value===null?"—":Math.round(value)+"%"}</text></g>
  })}</>
}
export function FactoryScene({pieces,projects,group,meters,fuel,devices,open,zoom,queue,roles}:{
  pieces:Piece[];projects:{key:string;title:string}[];group:boolean;meters:Gauge[];fuel:Gauge[];devices:number;open:(id:string)=>void;zoom:number;queue:number;roles:string[];
}){
  const [offset,setOffset]=useState({x:0,y:0});
  const lanes=group?projects.map((p,i)=>({id:p.key,name:p.title.slice(0,19),x:290+(i%7)*175,y:187+i%2*102+Math.floor(i/7)*350,icon:Boxes,items:pieces.filter(t=>t.project===p.key)})):stations.map(([id,name,x,y,icon])=>({id,name,x,y,icon,items:pieces.filter(t=>t.stage===id)}));
  const extra=group?Math.floor(Math.max(0,projects.length-1)/7)*350:0;
  return <svg viewBox={`0 50 1600 ${820+extra}`} className="fx-scene" textAnchor="middle" fill="var(--ink)" fontSize="14" aria-label="Factory floor" role="group"
    onPointerDown={e=>{if(e.target===e.currentTarget)e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const k=Math.max(1600/e.currentTarget.clientWidth,(820+extra)/e.currentTarget.clientHeight);setOffset(v=>({x:v.x+e.movementX*k,y:v.y+e.movementY*k}))}}}>
    <g transform={`translate(${offset.x+800} ${offset.y+435}) scale(${zoom}) translate(-800 -435)`}>
      {!group&&stations.slice(0,-1).map(([id,,x,y],i)=>{
        const dy=stations[i+1]![3]-y;
        return <g key={id} transform={`translate(${x} ${y}) skewY(${dy>0?30:-30})`}><rect x="48" y="-12" width="80" height="24" fill="#4c4b4b"/>{repeat(13,j=><path d={`M${51+j*6} -12v24`} stroke="#333"/>)}<path d="M82 -5l15 5 -15 5Z" fill="#a4a4a4"/></g>
      })}
      {lanes.map(({id,name,x,y,icon,items})=><Depot key={id} x={x} y={y} w={114} name={name} note={items.length+(id==="backlog"?" assigned":items.length===1?" piece":" pieces")} icon={icon} open={()=>open(id)}>
        <Machine id={group?"stock":id}/>
        {items.some(p=>p.running)&&<circle cy={id==="build"||id==="qa"?-88:-57} r="6" fill="#80b9dc" stroke="#1b2831" strokeWidth="2"/>}
        {items.slice(0,id==="backlog"?0:7).reverse().map((p,i)=><Package piece={p} key={p.key} index={Math.min(items.length,7)-1-i}/>)}
        {items[0]?.pending&&<text x={x>1200?-95:72} y="-45" textAnchor={x>1200?"end":"start"} fontSize="12" fill="#f7ae62">{items[0].title.slice(0,13)+(items[0].title.length>13?"…":"")}</text>}
      </Depot>)}
      <g transform={`translate(0 ${extra})`}>
        <Depot x={283} y={496} w={184} name="Fuel" note={fuel.some(f=>f.value!==null)?"Quota left":"No quota data"} icon={Droplet} open={()=>open("fuel")}><Meters values={fuel.length?fuel:[{label:"Providers",value:null}]} fuel/></Depot>
        <Depot x={657} y={496} w={184} name="Machines" note={meters.some(m=>m.value!==null)?"Host usage":"No sample"} icon={Monitor} open={()=>open("machines")}><Meters values={meters}/></Depot>
        <Depot x={998} y={495} w={79} name="Queue" note={queue+" waiting"} icon={ListTodo} open={()=>open("queue")}><Machine id="queue"/>{pieces.filter(t=>t.queued).slice(0,4).map((p,i)=><Package piece={{...p,pending:false}} index={i} key={p.key}/>)}</Depot>
        <Depot x={1392} y={496} w={79} name="Devices" note={devices+" connected"} icon={Smartphone} open={()=>open("devices")}><Machine id="devices"/></Depot>
        <Depot x={823} y={628} w={79} name="Stock and tools" note={projects.length+" projects"} icon={Warehouse} open={()=>open("stock")}><Machine id="stock"/></Depot>
        <Depot x={1211} y={663} w={264} name="Assistants" note={roles.length+" desks"} icon={Boxes} open={()=>open("agents")}>
          {roles.map((name,i)=><g key={name} transform={`translate(${i%2*153-76} ${Math.floor(i/2)*116-63})`}>
          <Block w={27} h={13}/><Block y={-13} w={25} h={3} c="#a5a5a5"/><path d="M-10 -19l15 8 6 -3 -15 -8Z" fill="#222"/><path d="M-8 -48l26 15v22l-26 -15Z" fill={i<2?"#3159a0":"#141414"} stroke="#454545" strokeWidth="3"/>
          {repeat(3,j=><path d={`M-4 ${-40+j*4}l16 9`} stroke="#d6ddff" strokeDasharray="7 2"/>)}<text y="32" fontSize="13">{name}</text></g>)}</Depot>
      </g>
    </g>
  </svg>
}
