import React,{useEffect,useRef,useState} from 'react';
import {Alert,AppState,SafeAreaView,ScrollView,StatusBar,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {State,empty,load,save,monthly,uid,Freq,Due,Income,Goal} from './src/store';
import {parse,readSms} from './src/sms';
import {ask,schedule,cancel} from './src/notify';

const FREQ:Freq[]=['monthly','biweekly','weekly','daily'];
const rs=(n:number)=>'Rs '+Math.round(n).toLocaleString('en-US');
const Btn=({t,on,alt}:any)=><TouchableOpacity onPress={on} style={[S.btn,alt&&S.alt]}><Text style={[S.bt,alt&&{color:'#0f766e'}]}>{t}</Text></TouchableOpacity>;
const In=(p:any)=><TextInput placeholderTextColor="#94a3b8" {...p} style={S.in}/>;
const Chips=({v,set}:{v:Freq;set:(f:Freq)=>void})=><View style={S.row}>{FREQ.map(f=><TouchableOpacity key={f} onPress={()=>set(f)} style={[S.chip,v===f&&S.chipOn]}><Text style={{color:v===f?'#fff':'#0f766e'}}>{f}</Text></TouchableOpacity>)}</View>;

function IncomeForm({onAdd}:{onAdd:(i:Income)=>void}){
  const [label,setL]=useState('');const [a,setA]=useState('');const [f,setF]=useState<Freq>('monthly');
  return <View style={S.card}><In placeholder="Source (e.g. freelance, rent)" value={label} onChangeText={setL}/><In placeholder="Amount" keyboardType="numeric" value={a} onChangeText={setA}/><Chips v={f} set={setF}/>
    <Btn t="Add income" on={()=>{if(!+a)return;onAdd({id:uid(),label:label||'Income',amount:+a,freq:f});setL('');setA('')}}/></View>;
}
function DueForm({onAdd,kinds}:{onAdd:(d:Due)=>void;kinds?:string[]}){
  const [t,setT]=useState('');const [a,setA]=useState('');const [d,setD]=useState('');const [k,setK]=useState('Debt');
  return <View style={S.card}><In placeholder="What to pay (class fee, loan...)" value={t} onChangeText={setT}/><In placeholder="Amount" keyboardType="numeric" value={a} onChangeText={setA}/>
    <In placeholder="Due date YYYY-MM-DD" value={d} onChangeText={setD}/>
    <View style={S.row}>{(kinds||['Debt','Fees','Credit card','Bill']).map(x=><TouchableOpacity key={x} onPress={()=>setK(x)} style={[S.chip,k===x&&S.chipOn]}><Text style={{color:k===x?'#fff':'#0f766e'}}>{x}</Text></TouchableOpacity>)}</View>
    <Btn t="Add payment + reminder" on={()=>{if(!+a||!/^\d{4}-\d{2}-\d{2}$/.test(d)){Alert.alert('Enter an amount and a date like 2026-12-31');return}onAdd({id:uid(),title:t||k,amount:+a,date:d,kind:k});setT('');setA('');setD('')}}/></View>;
}
function GoalForm({onAdd}:{onAdd:(g:Goal)=>void}){
  const [n,setN]=useState('');const [t,setT]=useState('');
  return <View style={S.card}><In placeholder="Saving for? (laptop, trip...)" value={n} onChangeText={setN}/><In placeholder="Target amount" keyboardType="numeric" value={t} onChangeText={setT}/>
    <Btn t="Add goal" on={()=>{if(!n||!+t)return;onAdd({id:uid(),name:n,target:+t,saved:0});setN('');setT('')}}/></View>;
}

export default function App(){
  const [s,setS]=useState<State|null>(null);const ref=useRef<State|null>(null);ref.current=s;
  const [step,setStep]=useState(0);const [tab,setTab]=useState('Home');
  const [slips,setSlips]=useState(['','','']);const [files,setFiles]=useState(0);
  const [pay,setPay]=useState('');const [pf,setPf]=useState<Freq>('monthly');
  useEffect(()=>{load().then(setS);ask()},[]);
  useEffect(()=>{if(s)save(s)},[s]);
  const up=(p:Partial<State>)=>setS(x=>({...x!,...p}));
  const sync=async()=>{
    const c=ref.current;if(!c||!c.onboarded)return;
    const list=await readSms(c.lastSms||Date.now()-30*864e5);const seen=new Set(c.txns.map(t=>t.smsId));
    const add=list.filter(m=>!seen.has(m._id)).map(m=>{const p=parse(m.body);return p?{id:uid(),smsId:m._id,date:m.date,...p}:null}).filter(Boolean) as any[];
    setS(x=>({...x!,txns:[...add,...x!.txns],lastSms:Date.now()}));
  };
  useEffect(()=>{const sub=AppState.addEventListener('change',st=>st==='active'&&sync());return()=>sub.remove()},[]);
  useEffect(()=>{if(s?.onboarded)sync()},[s?.onboarded]);
  if(!s)return null;
  const addDue=async(d:Due)=>{const notif=await schedule(d);up({dues:[...s.dues,{...d,notif}]})};
  const addInc=(i:Income)=>up({incomes:[...s.incomes,i]});
  const addGoal=(g:Goal)=>up({goals:[...s.goals,g]});

  if(!s.onboarded)return <SafeAreaView style={S.page}><StatusBar/><ScrollView contentContainerStyle={{padding:20}}>
    <Text style={S.h1}>Let's set up your budget</Text>
    {step===0&&<><Text style={S.h2}>Are you employed?</Text>
      <Btn t="Yes, I get salary slips" on={()=>{up({employed:true});setStep(1)}}/><Btn alt t="No / I'm paid daily or weekly" on={()=>{up({employed:false});setStep(1)}}/></>}
    {step===1&&(s.employed?<><Text style={S.h2}>Salary slips (1 to 3 months)</Text>
      <Btn alt t={files?`${files} slip file(s) attached`:'Attach slips (PDF/image)'} on={async()=>{const r=await DocumentPicker.getDocumentAsync({multiple:true,type:['application/pdf','image/*']});if(!r.canceled)setFiles(Math.min(3,r.assets.length))}}/>
      <Text style={S.sub}>Enter the net salary shown on each slip:</Text>
      {slips.map((v,i)=><In key={i} placeholder={`Month ${i+1} net salary`+(i?' (optional)':'')} keyboardType="numeric" value={v} onChangeText={t=>setSlips(slips.map((x,j)=>j===i?t:x))}/>)}
      <Btn t="Next" on={()=>{const n=slips.map(Number).filter(x=>x>0);if(!n.length){Alert.alert('Enter at least one slip amount');return}addInc({id:uid(),label:'Salary (avg)',amount:n.reduce((a,b)=>a+b,0)/n.length,freq:'monthly'});setStep(2)}}/></>
      :<><Text style={S.h2}>How much are you paid?</Text><In placeholder="Amount" keyboardType="numeric" value={pay} onChangeText={setPay}/><Chips v={pf} set={setPf}/>
      <Btn t="Next" on={()=>{if(!+pay)return;addInc({id:uid(),label:'Main income',amount:+pay,freq:pf});setStep(2)}}/></>)}
    {step===2&&<><Text style={S.h2}>Any other income?</Text>{s.incomes.slice(1).map(i=><Text key={i.id} style={S.sub}>• {i.label}: {rs(i.amount)} {i.freq}</Text>)}<IncomeForm onAdd={addInc}/><Btn t="Next" on={()=>setStep(3)}/></>}
    {step===3&&<><Text style={S.h2}>Do you have a credit card?</Text><Text style={S.sub}>Add the outstanding amount and its due date. Skip if none.</Text>
      <DueForm kinds={['Credit card']} onAdd={addDue}/><Btn alt t={s.dues.length?'Next':'No credit card, next'} on={()=>setStep(4)}/></>}
    {step===4&&<><Text style={S.h2}>What are you saving for?</Text>{s.goals.map(g=><Text key={g.id} style={S.sub}>• {g.name}: {rs(g.target)}</Text>)}<GoalForm onAdd={addGoal}/>
      <Text style={S.h2}>What do you need to pay?</Text><Text style={S.sub}>Debts, class fees, bills. You will get phone reminders.</Text>{s.dues.map(d=><Text key={d.id} style={S.sub}>• {d.title}: {rs(d.amount)} on {d.date}</Text>)}<DueForm onAdd={addDue}/>
      <Btn t="Finish" on={()=>up({onboarded:true})}/></>}
  </ScrollView></SafeAreaView>;

  const inc=s.incomes.reduce((a,i)=>a+monthly(i),0);const owed=s.dues.reduce((a,d)=>a+d.amount,0);
  const mo=new Date().getMonth();const mt=s.txns.filter(t=>new Date(t.date).getMonth()===mo);
  const got=mt.filter(t=>t.type==='in').reduce((a,t)=>a+t.amount,0);const spent=mt.filter(t=>t.type==='out').reduce((a,t)=>a+t.amount,0);
  const free=inc-owed;const dues=[...s.dues].sort((a,b)=>a.date.localeCompare(b.date));
  const paid=async(d:Due)=>{await cancel(d.notif);up({dues:s.dues.filter(x=>x.id!==d.id),txns:[{id:uid(),amount:d.amount,type:'out',desc:`${d.title} (paid)`,date:Date.now()},...s.txns]})};
  return <SafeAreaView style={S.page}><StatusBar/><ScrollView contentContainerStyle={{padding:16}}>
    {tab==='Home'&&<><Text style={S.h1}>This month</Text>
      <View style={S.card}><Text style={S.sub}>Expected monthly income</Text><Text style={S.big}>{rs(inc)}</Text><Text style={S.sub}>Upcoming payments {rs(owed)}</Text><Text style={[S.big,{color:free<0?'#dc2626':'#0f766e'}]}>{rs(free)} <Text style={S.sub}>left to spend/save</Text></Text></View>
      <View style={S.card}><Text style={S.sub}>Tracked this month</Text><Text>Income {rs(got)}   Spent {rs(spent)}</Text></View>
      <Btn alt t="Sync bank SMS now" on={sync}/>
      <Text style={S.h2}>Goals</Text>{s.goals.map(g=><View key={g.id} style={S.card}><Text style={S.bt2}>{g.name}</Text><View style={S.bar}><View style={[S.fill,{width:`${Math.min(100,g.saved/g.target*100)}%`}]}/></View><Text style={S.sub}>{rs(g.saved)} / {rs(g.target)}</Text>
        <Btn alt t="+ Add savings" on={()=>up({goals:s.goals.map(x=>x.id===g.id?{...x,saved:x.saved+Math.max(0,Math.min(free,5000))}:x)})}/></View>)}</>}
    {tab==='Payments'&&<><Text style={S.h1}>Payments & deadlines</Text>{dues.map(d=><View key={d.id} style={S.card}><Text style={S.bt2}>{d.title} · {rs(d.amount)}</Text><Text style={S.sub}>{d.kind} · due {d.date}</Text><Btn alt t="Mark paid" on={()=>paid(d)}/></View>)}<DueForm onAdd={addDue}/></>}
    {tab==='Goals'&&<><Text style={S.h1}>Savings goals</Text>{s.goals.map(g=><Text key={g.id} style={S.sub}>• {g.name}: {rs(g.saved)} / {rs(g.target)}</Text>)}<GoalForm onAdd={addGoal}/><Text style={S.h1}>Income</Text>{s.incomes.map(i=><Text key={i.id} style={S.sub}>• {i.label}: {rs(i.amount)} {i.freq}</Text>)}<IncomeForm onAdd={addInc}/></>}
    {tab==='History'&&<><Text style={S.h1}>Transactions</Text>{s.txns.slice(0,100).map(t=><View key={t.id} style={S.card}><Text style={{color:t.type==='in'?'#0f766e':'#dc2626',fontWeight:'700'}}>{t.type==='in'?'+':'-'}{rs(t.amount)}</Text><Text style={S.sub}>{t.desc}</Text></View>)}</>}
  </ScrollView>
  <View style={S.tabs}>{['Home','Payments','Goals','History'].map(t=><TouchableOpacity key={t} onPress={()=>setTab(t)} style={{flex:1,padding:14}}><Text style={{textAlign:'center',color:tab===t?'#0f766e':'#64748b',fontWeight:'700'}}>{t}</Text></TouchableOpacity>)}</View></SafeAreaView>;
}
const S=StyleSheet.create({page:{flex:1,backgroundColor:'#f1f5f9'},h1:{fontSize:24,fontWeight:'800',color:'#0f172a',marginVertical:10},h2:{fontSize:18,fontWeight:'700',color:'#0f172a',marginTop:16,marginBottom:6},sub:{color:'#475569',marginVertical:3},big:{fontSize:26,fontWeight:'800',color:'#0f172a'},bt2:{fontWeight:'700',fontSize:16},
card:{backgroundColor:'#fff',borderRadius:14,padding:14,marginVertical:6},in:{borderWidth:1,borderColor:'#cbd5e1',borderRadius:10,padding:10,marginVertical:5,backgroundColor:'#fff',color:'#0f172a'},
btn:{backgroundColor:'#0f766e',padding:13,borderRadius:10,marginVertical:6},alt:{backgroundColor:'#ccfbf1'},bt:{color:'#fff',textAlign:'center',fontWeight:'700'},row:{flexDirection:'row',flexWrap:'wrap',marginVertical:4},
chip:{borderWidth:1,borderColor:'#0f766e',borderRadius:20,paddingHorizontal:12,paddingVertical:6,marginRight:6,marginVertical:3},chipOn:{backgroundColor:'#0f766e'},bar:{height:8,backgroundColor:'#e2e8f0',borderRadius:4,marginVertical:6},fill:{height:8,backgroundColor:'#0f766e',borderRadius:4},tabs:{flexDirection:'row',backgroundColor:'#fff',borderTopWidth:1,borderColor:'#e2e8f0'}});
