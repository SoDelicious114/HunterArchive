'use strict';
// 字段路径只能来自本地白名单。颜色是 HSV，未显示的第四通道原样保留。
function schema(c){
 const h=c._CharacterEdit_Hunter;
 if(!h||c._CharacterEdit_Hunter_ver!==20240826053007n||h.FaceDetails?.length!==38||h.BodyDetails?.length!==1||h._Paint?.length!==3)return [];
 const list=[];
 const add=(tab,name,path,min=0,max=1,step=0.01,kind='range',idx=-1)=>{
  const p=path.split('.'),k=p.pop(),obj=p.reduce((a,v)=>a[v],h),x=obj[k];
  const val=kind==='color'?[0,4,8].map(i=>x.readFloatLE(i)):idx>=0?x[idx]:x;
  list.push({tab,name,min,max,step,kind,i:list.length,val,obj,k,idx});
 };
 const style=(tab,name,path,min,max,idx)=>add(tab,name,path,min,max,1,'style',idx);
 const color=(tab,name,path)=>add(tab,name,path,0,100,1,'color');
 style('发型','发型','HairStyle',0,45);style('发型','眉形','EyebrowStyle',0,24);
 color('发型','发色','_Hair.MainColor');color('发型','渐变色','_Hair.SubColor');color('发型','眉色','_Eyebrow.Color');
 for(const [k,label] of [['LengthA','头发长度 A'],['LengthB','头发长度 B'],['Contrast','渐变对比度'],['Shift','渐变位置']])add('发型',label,'_Hair.'+k);
 for(const [p,n,max] of [['Beard','下巴胡须',17],['Moustache','唇上胡须',12]]){
  style('发型',n,p+'Style',0,max);color('发型',n+'主色','_'+p+'.MainColor');color('发型',n+'渐变','_'+p+'.SubColor')
 }
 for(const [p,n] of [['Left','左眼'],['Right','右眼']]){
  color('双眼',n+'虹膜','_'+p+'Eye.IrisColor');color('双眼',n+'眼白','_'+p+'Eye.ScleraColor');add('双眼',n+'虹膜大小','_'+p+'Eye.IrisSize')
 }
 color('双眼','睫毛颜色','_Eyes.EyeLashColor');add('双眼','睫毛长度','_Eyes.EyeLashLength');add('双眼','睫毛浓密度','_Eyes.EyeLashThickness');
 for(const [p,n] of [['Eye','眼睛'],['Nose','鼻子'],['Mouth','嘴巴'],['Contour','轮廓']]){
  const a='_'+p+'Detail.';style('五官',n+' · 左侧样式',a+'LeftStyle',1,9);style('五官',n+' · 右侧样式',a+'RightStyle',1,9);
  add('五官',n+' · 混合权重',a+'Weight',0,100,1);add('五官',n+' · 混合总量',a+'Sum',0,100,1)
 }
 const names='眼睛高度 眼窝深度 双眼距离 上眼皮高度 上眼皮角度 下眼皮高度 下眼皮角度 外眼角高度 内眼角高度 双眼皮宽度 双眼皮角度 眼睛角度 眼睛大小 鼻子位置 鼻子高度 鼻翼宽度 鼻尖角度 鼻梁高度 鼻翼角度 嘴巴大小 嘴巴位置 嘴唇凸度 嘴角高度 嘴唇厚度 脸部整体轮廓 脸部整体长度 下颌宽度 下颌角度 颧骨宽度 脸颊饱满度 下巴长度 下巴翘度 眉毛宽度 眉毛高度 眉头高度 眉间宽度 眉骨高度 眉梢高度'.split(' ');
 names.forEach((name,i)=>add('脸部细调',name,'FaceDetails',-1,1,0.01,'range',i));
 style('肤质与体形','面部纹理','FacialTextureStyle',0,5);style('肤质与体形','皱纹类型','WrinkleTextureStyle',0,3);
 for(const [k,n] of [['ColorU','肤色横轴'],['ColorV','肤色纵轴'],['BlendRate','肤质混合'],['Wrinkle','皱纹深度'],['MuscleDefinition','肌肉线条']])add('肤质与体形',n,'_Skin.'+k);
 add('肤质与体形','肌肉量','BodyDetails',-1,1,0.01,'range',0);
 for(let i=0;i<3;i++){
  const p='_Paint.'+i+'.',tab='彩绘 '+(i+1);
  style(tab,'图案','PaintStyle',0,46,i);color(tab,'彩绘颜色',p+'Color');
  for(const [k,n,min,max] of [['ScaleX','横向缩放',0.1,10],['ScaleY','纵向缩放',0.1,10],['OffsetX','水平位置',-1,1],['OffsetY','垂直位置',-1,1],['Rotation','旋转',-1,1],['Rough','粗糙度'],['Metallic','金属感'],['Emissive','发光度'],['Normal','凹凸强度']])add(tab,n,p+k,min,max)
 }
 return list
}
const profile=c=>schema(c).map(({obj,k,idx,...v})=>v);
function apply(fields,i,v,{work,loc,scalar,array}){
 const f=fields[i],check=b=>{if(!b)throw Error('外貌数据超出范围或版本不兼容。')};check(f);
 const {kind,obj,k,idx,min,max}=f,info=loc.get(obj)[k],pos=info.start;
 if(kind==='color'){
  const buf=Buffer.from(obj[k]);check(buf.length===16&&info.t===16&&Array.isArray(v)&&v.length===3&&work.subarray(info.end-16,info.end).equals(buf));
  v.forEach((x,j)=>{check(Number.isFinite(x)&&x>=0&&x<=(j===0?359:100));buf.writeFloatLE(x,4*j)});
  buf.copy(work,info.end-16);obj[k]=buf;return
 }
 check(Number.isFinite(v)&&v>=min&&v<=max);
 if(kind==='style'){check(Number.isInteger(v)&&f.val<100);if(idx>=0)array(obj,k,idx,v);else scalar(obj,k,v);return}
 const x=Math.fround(v);
 if(idx>=0){
  const a=obj[k],start=pos+16+4*idx;
  check(info.t===0xffffffff&&work.readUInt32LE(pos)===11&&work.readUInt32LE(pos+4)===4&&info.end===pos+16+4*a.length&&work.readFloatLE(start)===a[idx]);
  work.writeFloatLE(x,start);a[idx]=x
 }else{
  check(info.t===11&&info.end===pos+8&&work.readFloatLE(pos+4)===obj[k]);work.writeFloatLE(x,pos+4);obj[k]=x
 }
}
module.exports={profile,schema,apply};

