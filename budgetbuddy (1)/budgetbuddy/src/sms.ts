// Swappable SMS module: replace readSms() if you later target Google Play.
import {PermissionsAndroid} from 'react-native';
const SmsAndroid=require('react-native-get-sms-android');
export type Sms={_id:string;body:string;date:number};
export async function readSms(since:number):Promise<Sms[]>{
  const ok=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS);
  if(ok!==PermissionsAndroid.RESULTS.GRANTED) return [];
  return new Promise(res=>SmsAndroid.list(JSON.stringify({box:'inbox',minDate:since,maxCount:500}),()=>res([]),(_:number,l:string)=>res(JSON.parse(l))));
}
const AMT=/(?:rs\.?|lkr|inr)\s*([\d,]+(?:\.\d{1,2})?)/i;
const CREDIT=/credited|received|deposit(?:ed)?|salary|refund/i;
const DEBIT=/debited|purchase|withdraw(?:al|n)?|paid|spent|charged|payment of|pos\b/i;
export function parse(body:string):{amount:number;type:'in'|'out';desc:string}|null{
  if(/\botp\b|one.?time|password/i.test(body)) return null;
  const m=body.match(AMT); if(!m) return null;
  const amount=parseFloat(m[1].replace(/,/g,'')); if(!amount) return null;
  const type=CREDIT.test(body)?'in':DEBIT.test(body)?'out':null; if(!type) return null;
  return {amount,type,desc:body.replace(/\s+/g,' ').slice(0,60)};
}
