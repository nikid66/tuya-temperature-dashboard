const crypto = require('crypto');
const BASE = process.env.TUYA_BASE_URL || 'https://openapi.tuyaeu.com';
const ACCESS_ID = process.env.TUYA_ACCESS_ID;
const ACCESS_SECRET = process.env.TUYA_ACCESS_SECRET;
function sha256(s){return crypto.createHash('sha256').update(s).digest('hex');}
async function tuyaRequest(method, path, token, body){
  const t=Date.now().toString(); const nonce=crypto.randomUUID();
  const payload=body?JSON.stringify(body):'';
  const stringToSign=[method,sha256(payload),'',path].join('\n');
  const sign=crypto.createHmac('sha256',ACCESS_SECRET).update(ACCESS_ID+(token||'')+t+nonce+stringToSign).digest('hex').toUpperCase();
  const headers={client_id:ACCESS_ID,sign,t,nonce,sign_method:'HMAC-SHA256','Content-Type':'application/json'};
  if(token)headers.access_token=token;
  const res=await fetch(BASE+path,{method,headers,body:body?payload:undefined});
  return res.json();
}
const ALLOWED={temp_set:v=>Number.isInteger(v)&&v>=50&&v<=350,power_go:v=>typeof v==='boolean',pause:v=>typeof v==='boolean',switch_charge:v=>typeof v==='boolean'};
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'POST only'});
  const pin=process.env.DASHBOARD_PIN;
  if(pin&&req.headers['x-dashboard-pin']!==pin)return res.status(401).json({error:'PIN'});
  if(!ACCESS_ID||!ACCESS_SECRET)return res.status(500).json({error:'Липсват ключове'});
  let body=req.body;
  if(typeof body==='string'){try{body=JSON.parse(body);}catch(e){body={};}}
  const {deviceId,code,value}=body||{};
  if(!deviceId||!ALLOWED[code]||!ALLOWED[code](value))return res.status(400).json({error:'Невалидна команда'});
  try{
    const tokenRes=await tuyaRequest('GET','/v1.0/token?grant_type=1');
    if(!tokenRes.success)return res.status(502).json({error:tokenRes.msg||'token'});
    const r=await tuyaRequest('POST',`/v1.0/iot-03/devices/${deviceId}/commands`,tokenRes.result.access_token,{commands:[{code,value}]});
    if(!r.success)return res.status(502).json({error:r.msg||r.code});
    res.json({ok:true});
  }catch(e){res.status(500).json({error:e.message});}
};
