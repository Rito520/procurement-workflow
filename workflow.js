const budgets={'运营部':5000000,'技术部':8000000,'行政部':3000000}
const roleFor={'待主管审批':'主管','待财务复核':'财务','已驳回':'申请人','待下单':'采购','待收货':'仓管','部分入库':'仓管'}
const actionFor={'待主管审批':'通过','待财务复核':'通过','已驳回':'重提','待下单':'下单','待收货':'入库','部分入库':'入库'}
const total=r=>r.price*r.qty
const sum=(rows,fn)=>rows.reduce((a,r)=>a+fn(r),0)
function summary(rows,dept){
 const orders=rows.filter(r=>r.dept===dept)
 const used=sum(orders.filter(r=>r.status!=='已驳回'),total)
 const placed=orders.filter(r=>r.po)
 const committed=sum(placed,total)
 const received=sum(placed,r=>r.price*r.received)
 return {used,available:budgets[dept]-used,committed,received,open:committed-received}
}
function need(ok,message){if(!ok)throw Error(message)}
function validate(rows,d){
 need(Object.hasOwn(budgets,d.dept),'部门无效')
 for(const k of ['item','vendor'])need(typeof d[k]==='string'&&d[k].trim().length>0&&d[k].length<=40,'请填写物品与供应商（最多 40 字）')
 need(Number.isSafeInteger(d.qty)&&d.qty>0&&d.qty<=10000,'数量须为 1–10000 的整数')
 need(Number.isSafeInteger(d.price)&&d.price>0&&Number.isSafeInteger(total(d)),'单价必须是正数，最多两位小数')
 need(total(d)<=summary(rows,d.dept).available,'部门可用预算不足，请修改单价或数量')
}
// Pure transitions. Rejected revisions release their reservation until resubmission.
function change(rows,actor,action,id,args={},time=new Date().toISOString()){
 const next=structuredClone(rows)
 let r=next.find(o=>o.id===id)
 const before=r?.status||'未提交'
 if(action==='提交'){
  need(actor==='申请人','仅申请人可提交')
  validate(next,args)
  r={id:'PR-'+String(next.length+1).padStart(3,'0'),dept:args.dept,item:args.item,qty:args.qty,price:args.price,vendor:args.vendor,received:0,po:'',status:'待主管审批',history:[]}
  next.push(r)
 }else{
  need(r&&roleFor[r.status]===actor,'当前角色或单据状态不允许此操作')
  need(action===actionFor[r.status]||action==='驳回'&&['主管','财务'].includes(actor),'该操作不可用')
  if(action==='驳回'){
   need(args.note?.trim(),'请填写驳回原因')
   r.status='已驳回'
  }else if(action==='重提'){
   const updated={...r,qty:args.qty,price:args.price,vendor:args.vendor}
   validate(next,updated)
   Object.assign(r,updated,{status:'待主管审批'})
  }else if(action==='通过'){
   r.status=actor==='主管'&&total(r)>=1000000?'待财务复核':'待下单'
  }else if(action==='下单'){
   r.po=r.id.replace('PR-','PO-')
   r.status='待收货'
  }else{
   need(Number.isSafeInteger(args.units)&&args.units>0&&args.units<=r.qty-r.received,'入库数量必须是正整数，且不能超过待收数量')
   r.received+=args.units
   r.status=r.received===r.qty?'已完成':'部分入库'
  }
 }
 r.history.push({time,actor,action,before,after:r.status,note:args.note||'',qty:r.qty,price:r.price,vendor:r.vendor,units:action==='入库'?args.units:0})
 return next
}
function inventory(rows){
 const m=new Map()
 for(const r of rows)if(r.received)m.set(r.item,(m.get(r.item)||0)+r.received)
 return Array.from(m)
}
function seed(){
 let rows=[],step=0
 function apply(role,a,id,data){rows=change(rows,role,a,id,data,new Date(Date.UTC(2026,11,1,2+step++*3)).toISOString())}
 function add(dept,item,qty,price,vendor,count){
  apply('申请人','提交',null,{dept,item,qty,price:price*100,vendor})
  const id=rows.at(-1).id
  for(let i=0;i<count;i++){
   const s=rows.at(-1).status
   apply(roleFor[s],actionFor[s],id,{units:qty})
  }
  return id
 }
 add('行政部','打印耗材',20,120,'青禾办公',3)
 add('技术部','显示器',10,1800,'星河设备',3)
 apply('仓管','入库','PR-002',{units:4})
 add('运营部','直播灯',8,560,'星河设备',1)
 add('行政部','会议桌',4,2500,'青禾办公',1)
 add('运营部','展架',15,240,'方圆展陈',0)
 apply('主管','驳回','PR-005',{note:'请核对展位数量，按实际需求调整。'})
 add('技术部','键盘',10,200,'星河设备',0)
 return rows
}
if(typeof module!=='undefined')module.exports={seed,summary,change,inventory,budgets,roleFor,total}
