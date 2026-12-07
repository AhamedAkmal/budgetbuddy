import * as N from 'expo-notifications';
import {Due} from './store';
N.setNotificationHandler({handleNotification:async()=>({shouldShowAlert:true,shouldPlaySound:true,shouldSetBadge:false})});
export const ask=()=>N.requestPermissionsAsync();
export async function schedule(d:Due):Promise<string[]>{
  const ids:string[]=[];const due=new Date(d.date+'T09:00:00');
  for(const off of [2,0]){
    const t=new Date(due.getTime()-off*864e5);
    if(t>new Date()) ids.push(await N.scheduleNotificationAsync({
      content:{title:'Payment due',body:`${d.title} (${d.kind}) - Rs ${d.amount} ${off?'in 2 days':'today'}`},
      trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:t}}));
  }
  return ids;
}
export const cancel=(ids:string[]=[])=>Promise.all(ids.map(i=>N.cancelScheduledNotificationAsync(i)));
