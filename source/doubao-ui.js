/* Fixed operation notices; no additional controls or panels. */
(()=>{
 async function notify(action){
  if(action==='open:cut')return {delivery:'ignored'};
  try{
   return await bridge('/api/doubao/actions',{action,requestId:crypto.randomUUID().replaceAll('-','')});
  }catch(e){console.warn('豆包通知未发送：'+e.message);return {delivery:'error'};}
 }
 $('stations').addEventListener('click',e=>{const station=e.target.closest('button[data-role]');if(station)void notify('open:'+station.dataset.role);});
 window.StudioDoubao={notify};
})();
